// Hook UserPromptExpansion. Menjalankan skrip saat pengguna sendiri mengetik perintah plugin.
// Skrip tidak dijalankan lewat baris !`...` di SKILL.md, karena baris itu ikut aturan izin:
// larangan membaca di luar repo menahannya, dan mode otomatis lalu menyuruh agent yang menjalankannya.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gitAtauNull, masukanHook } from "./lib.mjs";
import { adalahTemuan } from "./temuan.mjs";
import { catatRiwayat, mulaiTahap, prAktif } from "./kemajuan.mjs";

const FOLDER = path.dirname(fileURLToPath(import.meta.url));
// sinkron.mjs mengambil dokumen terbaru dari project inti. setujui tidak memakainya, karena dokumen yang baru berubah
// perlu dicocokkan dulu dengan kodenya.
// Setiap perintah dipasangkan dengan skrip yang harus berhasil sebelum tahapnya boleh dimulai.
const PERINTAH = {
  setujui: (arg) => [["setujui.mjs", ...arg]],
  sambungkan: ([fitur = ""]) => [["sambungkan.mjs", fitur]],
  kebutuhan: ([fitur = ""]) => [["cek-sumber.mjs", "kebutuhan", fitur]],
  analisis: ([fitur = ""]) => [["cek-sumber.mjs", "analisis", fitur]],
  pantau: () => [["pantau.mjs", "--buka"]],
  rencana: ([fitur = ""]) => [["cek-sumber.mjs", "rencana", fitur], ["cek-gerbang.mjs", "1", fitur]],
  // Temuan dikerjakan di branch perbaikannya sendiri, jadi gerbang fiturnya tidak diperiksa di sini.
  bangun: ([fitur = "", pr = ""], akar) => (untukTemuan(akar, fitur, pr) ? [] : [["sinkron.mjs", fitur], ["cek-gerbang.mjs", "2", fitur]]).concat([["cek-urutan.mjs", fitur, pr], ["pasang-hook.mjs"]]),
  uji: ([fitur = ""]) => [["sinkron.mjs", fitur], ["cek-gerbang.mjs", "2", fitur], ["cek-versi.mjs"]],
  lihat: ([fitur = ""]) => [["sinkron.mjs", fitur], ["lihat.mjs", fitur, "--buka"]],
  review: ([fitur = ""]) => [["sinkron.mjs", fitur], ["cek-gerbang.mjs", "2", fitur], ["siapkan-diff.mjs", fitur]],
};

function untukTemuan(akar, fitur, pr) {
  if (adalahTemuan(pr)) return true;
  return !pr && akar && /^[a-z0-9-]+$/.test(fitur) && adalahTemuan(prAktif(akar, fitur));
}

function keluar(isi) {
  console.log(JSON.stringify(isi));
  process.exit(0);
}

try {
  const { command_name: perintah = "", command_args: teks = "", cwd, session_id: sesi } = masukanHook();
  const nama = perintah.replace(/^ena-lab-dev-kit:/, "");
  if (Object.hasOwn(PERINTAH, nama)) {
    const arg = teks.trim().split(/\s+/).filter(Boolean).map((a) => a.replace(/^(["'])(.*)\1$/, "$2"));
    // Status di semua repo ikut diperbarui, juga bila perintahnya ditolak. Kegagalannya tidak menahan perintah.
    const fitur = nama === "setujui" ? arg.find((a) => !/^\d$/.test(a)) : arg[0];
    const perbaruiStatus = () => {
      const r = spawnSync(process.execPath, [path.join(FOLDER, "perbarui-status.mjs"), fitur ?? ""], { cwd, encoding: "utf8" });
      return r.status === 0 ? r.stdout.trim() : "";
    };
    const akar = gitAtauNull(["rev-parse", "--show-toplevel"], cwd);
    const dicatat = akar && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(fitur ?? "") && nama !== "lihat";
    // Dicatat sebelum Claude mulai, supaya tahapnya tetap diketahui bila sesinya mati di tengah jalan.
    const catat = (fungsi) => {
      try {
        return dicatat ? fungsi() : "";
      } catch {
        return ""; // Pencatatan tidak boleh menahan perintah.
      }
    };
    const kejadian = (akhir) => catatRiwayat(akar, { fitur, pr: prAktif(akar, fitur), teks: `${nama}${nama === "setujui" ? ` ${arg.find((a) => /^\d$/.test(a)) ?? ""}` : ""} ${akhir}` });
    const hasil = [];
    for (const [skrip, ...sisa] of PERINTAH[nama](arg, akar)) {
      const r = spawnSync(process.execPath, [path.join(FOLDER, skrip), ...sisa], { cwd, encoding: "utf8" });
      const keluaran = `${r.stdout ?? ""}${r.stderr ?? ""}`.trim();
      if (r.status !== 0) {
        catat(() => kejadian(`ditolak: ${keluaran.split("\n")[0].replace(/^(DITOLAK|GAGAL|BELUM DICATAT): /, "").slice(0, 200)}`));
        if (nama !== "pantau") perbaruiStatus();
        keluar({ decision: "block", reason: keluaran || `GAGAL: ${skrip} berhenti tanpa pesan.` });
      }
      hasil.push(keluaran);
    }
    hasil.push(catat(() => mulaiTahap(akar, sesi, nama, fitur)));
    catat(() => kejadian(["setujui", "sambungkan"].includes(nama) ? "berhasil" : "dimulai"));
    if (nama !== "pantau") hasil.push(perbaruiStatus());
    const ringkas = hasil.filter(Boolean).join("\n\n");
    keluar({
      ...(["setujui", "sambungkan"].includes(nama) ? { systemMessage: ringkas } : {}),
      hookSpecificOutput: {
        hookEventName: "UserPromptExpansion",
        additionalContext: `[HASIL SKRIP ena-lab-dev-kit:${nama}]\n${ringkas}`,
      },
    });
  }
} catch (e) {
  keluar({ decision: "block", reason: `GAGAL: ${e.message}` });
}
