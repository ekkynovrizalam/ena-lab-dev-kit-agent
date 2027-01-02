// Hook UserPromptExpansion. Menjalankan skrip saat pengguna sendiri mengetik perintah plugin.
// Skrip tidak dijalankan lewat baris !`...` di SKILL.md, karena baris itu ikut aturan izin:
// larangan membaca di luar repo menahannya, dan mode otomatis lalu menyuruh agent yang menjalankannya.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JUDUL_PERIKSA } from "./bahan-bersamaan.mjs";
import { FOLDER_FITUR, bacaProfil, gitAtauNull, masukanHook } from "./lib.mjs";
import { siapkanArea } from "./area-kerja.mjs";
import { catatKoordinator, kenalkanProyek } from "./proyek.mjs";
import { adalahTemuan } from "./temuan.mjs";
import { folderCatatanSendiri, folderFitur, kutip } from "./folder.mjs";
import { kurangFile } from "./folder-kerja.mjs";
import { perintahClaude } from "./pekerja.mjs";
import { TANPA_PR, bacaKemajuan, catatRiwayat, mulaiTahap, prAktif, sesiFiturLain, sesiLainDiFolder, tulisUtuh } from "./kemajuan.mjs";

// Perintah untuk terminal baru ditampilkan Claude setelah kodenya diperiksa, supaya tidak ditempel sebelum risikonya diketahui.
const TUNGGU_PERIKSA = "Folder kerja sudah disiapkan. Claude memeriksa kodenya dulu, lalu menampilkan perintah untuk terminal baru.";
const FOLDER = path.dirname(fileURLToPath(import.meta.url));
// sinkron.mjs mengambil dokumen terbaru dari project inti. setujui tidak memakainya, karena dokumen yang baru berubah
// perlu dicocokkan dulu dengan kodenya.
// Setiap perintah dipasangkan dengan skrip yang harus berhasil sebelum tahapnya boleh dimulai.
const PERINTAH = {
  setujui: (arg) => [["setujui.mjs", ...arg]],
  sambungkan: ([fitur = ""]) => [["sambungkan.mjs", fitur]],
  kebutuhan: ([fitur = ""]) => [["cek-sumber.mjs", "kebutuhan", fitur]],
  analisis: ([fitur = ""]) => [["cek-sumber.mjs", "analisis", fitur]],
  paralel: (arg) => [["paralel.mjs", ...arg]],
  koordinasi: (arg) => [["koordinasi.mjs", "mulai", ...arg]],
  jawab: (arg) => [["koordinasi.mjs", "jawab", ...arg]],
  // Dipakai worker. Isinya gabungan bangun, uji, dan review, jadi semua pemeriksaannya dijalankan di awal.
  kerjakan: ([fitur = "", pr = ""]) => (adalahTemuan(pr)
    ? [["koordinasi.mjs", "periksa", fitur, pr], ["cek-urutan.mjs", fitur, pr], ["pasang-hook.mjs"], ["cek-versi.mjs"]]
    : [["koordinasi.mjs", "periksa", fitur, pr], ["sinkron.mjs", fitur], ["cek-gerbang.mjs", "2", fitur], ["cek-urutan.mjs", fitur, pr], ["pasang-hook.mjs"], ["cek-versi.mjs"], ["hasil-pr.mjs", fitur]]),
  herdr: ([aksi]) => [["herdr.mjs", ...(aksi ? [aksi] : [])]],
  // Dipakai sesi pewawancara yang dibuka koordinator. Tahapnya ditentukan skrip dari dokumen yang sudah ada.
  wawancara: ([fitur = "", tahap]) => [["wawancara.mjs", "--baca", "--hook", fitur, ...(tahap ? ["--tahap", tahap] : [])]],
  pr: (arg) => [["pr-github.mjs", ...arg]],
  pantau: () => [["pantau.mjs", "--buka"]],
  rencana: ([fitur = ""]) => [["cek-sumber.mjs", "rencana", fitur], ["cek-gerbang.mjs", "1", fitur]],
  // Temuan dikerjakan di branch perbaikannya sendiri, jadi gerbang fiturnya tidak diperiksa di sini.
  bangun: ([fitur = "", pr = ""], akar) => (untukTemuan(akar, fitur, pr) ? [] : [["sinkron.mjs", fitur], ["cek-gerbang.mjs", "2", fitur]]).concat([["cek-urutan.mjs", fitur, pr], ["pasang-hook.mjs"]]),
  uji: ([fitur = ""]) => [["sinkron.mjs", fitur], ["cek-gerbang.mjs", "2", fitur], ["cek-versi.mjs"], ["hasil-pr.mjs", fitur]],
  lihat: ([fitur = ""]) => [["sinkron.mjs", fitur], ["lihat.mjs", fitur, "--buka"]],
  review: ([fitur = ""]) => [["sinkron.mjs", fitur], ["cek-gerbang.mjs", "2", fitur], ["siapkan-diff.mjs", fitur], ["hasil-pr.mjs", fitur]],
};

function untukTemuan(akar, fitur, pr) {
  if (adalahTemuan(pr)) return true;
  return !pr && akar && /^[a-z0-9-]+$/.test(fitur) && adalahTemuan(prAktif(akar, fitur));
}

// Dua Claude di satu folder saling mengubah file dan branch. Ditahan sekali saja, karena sesi yang dihentikan dengan Esc masih tercatat bekerja.
function sesiLain(akar, id, fitur) {
  const lain = sesiLainDiFolder(akar, id) ?? sesiFiturLain(akar, id, fitur);
  const file = path.join(folderCatatanSendiri(akar), "sudah-diingatkan.json");
  if (!lain) return null;
  const isi = JSON.stringify([id, lain.id]);
  if (fs.existsSync(file) && fs.readFileSync(file, "utf8") === isi) return null;
  tulisUtuh(file, isi);
  return `Claude di terminal lain masih ${lain.keadaan === "menunggu" ? "terbuka" : "bekerja"} di folder ini (${lain.fitur}${lain.pr === "-" ? "" : ` ${lain.pr}`}, tahap ${lain.tahap}). Dua Claude di satu folder akan saling mengubah file.\nUntuk bekerja bersamaan, ketik: /ena-lab-dev-kit:paralel <nama-fitur>\nBila terminal itu sebenarnya sudah berhenti, ketik perintah yang sama sekali lagi.`;
}

// Fitur yang disusun di foldernya sendiri juga dilanjutkan di sana, karena branch-nya terbuka di folder itu.
const DI_FOLDER_FITUR = ["setujui", "analisis", "rencana", "kebutuhan", "bangun", "uji", "review", "lihat"];
function diFolderLain(akar, nama, fitur, teks) {
  if (!akar || !DI_FOLDER_FITUR.includes(nama) || !/^[a-z0-9-]+$/.test(fitur ?? "") || fs.existsSync(path.join(akar, FOLDER_FITUR, fitur))) return null;
  const folder = folderFitur(akar, fitur);
  if (!folder) return null;
  const salin = ["bangun", "uji"].includes(nama) ? kurangFile(folder) : [];
  return `Fitur ${fitur} disusun di foldernya sendiri: ${folder}\nBuka terminal baru, tempel perintah ini, lalu ketik /ena-lab-dev-kit:${nama} ${teks}:\n${[...salin, `cd ${kutip(folder)} && ${perintahClaude().map(kutip).join(" ")}`].join("\n")}`;
}

function keluar(isi) {
  console.log(JSON.stringify(isi));
  process.exit(0);
}

try {
  const { command_name: perintah = "", command_args: teks = "", cwd: folderKini, session_id: sesi } = masukanHook();
  // Claude bisa sudah berpindah folder saat membaca repo lain. Yang berlaku tetap folder tempat pengguna membuka Claude.
  const awal = process.env.CLAUDE_PROJECT_DIR;
  const cwd = awal && gitAtauNull(["rev-parse", "--show-toplevel"], awal) ? awal : folderKini;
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
    // Koordinasi mengurus project mana pun, jadi tidak dicatat sebagai tahap di repo yang kebetulan dibuka.
    const dicatat = akar && nama !== "koordinasi" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(fitur ?? "") && !["lihat", "jawab", "herdr", "pr"].includes(nama) && fitur !== "berhenti";
    // Dicatat sebelum Claude mulai, supaya tahapnya tetap diketahui bila sesinya mati di tengah jalan.
    const catat = (fungsi) => {
      try {
        return dicatat || nama === "koordinasi" ? fungsi() : "";
      } catch {
        return ""; // Pencatatan tidak boleh menahan perintah.
      }
    };
    if (akar && bacaProfil(akar)) catat(() => kenalkanProyek(akar));
    const kejadian = (akhir) => catatRiwayat(akar, { fitur, pr: prAktif(akar, fitur), teks: `${nama}${nama === "setujui" ? ` ${arg.find((a) => /^\d$/.test(a)) ?? ""}` : ""} ${akhir}` });
    const lain = ["bangun", "kerjakan"].includes(nama) && dicatat ? sesiLain(akar, sesi, fitur) : null;
    const pindah = diFolderLain(akar, nama, fitur, teks.trim());
    if (pindah) keluar({ decision: "block", reason: pindah });
    if (lain) keluar({ decision: "block", reason: lain });
    const hasil = [];
    for (const [skrip, ...sisa] of PERINTAH[nama](arg, akar)) {
      const r = spawnSync(process.execPath, [path.join(FOLDER, skrip), ...sisa], { cwd, encoding: "utf8" });
      const keluaran = `${r.stdout ?? ""}${r.stderr ?? ""}`.trim();
      if (r.status !== 0) {
        if (dicatat) catat(() => kejadian(`ditolak: ${keluaran.split("\n")[0].replace(/^(DITOLAK|GAGAL|BELUM DICATAT): /, "").slice(0, 200)}`));
        if (!["pantau", "koordinasi", "pr"].includes(nama)) perbaruiStatus();
        keluar({ decision: "block", reason: keluaran || `GAGAL: ${skrip} berhenti tanpa pesan.` });
      }
      hasil.push(keluaran);
    }
    if (nama === "koordinasi") catat(() => catatKoordinator(sesi, cwd));
    // Area kerja disiapkan dev-kit sendiri. Kegagalannya tidak menahan perintah: Claude Code hanya kembali bertanya.
    try {
      const baru = siapkanArea(cwd, sesi);
      if (nama === "koordinasi" && baru.length) hasil.push(`Area kerja sesi ini disiapkan, jadi tidak perlu izin lagi untuk:\n${baru.map((f) => `- ${f}`).join("\n")}`);
    } catch { /* Pengaturan yang rusak dibiarkan untuk diperbaiki pengguna. */ }
    if (nama !== "koordinasi") hasil.push(catat(() => mulaiTahap(akar, sesi, nama === "kerjakan" ? "bangun" : nama === "wawancara" ? bacaKemajuan(akar)[fitur][TANPA_PR].tahap : nama, fitur)));
    if (dicatat) catat(() => kejadian(["setujui", "sambungkan"].includes(nama) ? "berhasil" : "dimulai"));
    if (!["pantau", "herdr", "koordinasi", "pr"].includes(nama)) hasil.push(perbaruiStatus());
    const ringkas = hasil.filter(Boolean).join("\n\n");
    keluar({
      ...(["setujui", "sambungkan", "paralel", "koordinasi", "jawab"].includes(nama) ? { systemMessage: nama === "paralel" && ringkas.includes(`${JUDUL_PERIKSA}:`) ? TUNGGU_PERIKSA : ringkas } : {}),
      hookSpecificOutput: {
        hookEventName: "UserPromptExpansion",
        additionalContext: `[HASIL SKRIP ena-lab-dev-kit:${nama}]\n${ringkas}`,
      },
    });
  }
} catch (e) {
  keluar({ decision: "block", reason: `GAGAL: ${e.message}` });
}
