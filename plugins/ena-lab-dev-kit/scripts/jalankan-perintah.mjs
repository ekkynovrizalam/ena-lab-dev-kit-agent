// Hook UserPromptExpansion. Menjalankan skrip saat pengguna sendiri mengetik perintah plugin.
// Skrip tidak dijalankan lewat baris !`...` di SKILL.md, karena baris itu ikut aturan izin:
// larangan membaca di luar repo menahannya, dan mode otomatis lalu menyuruh agent yang menjalankannya.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { masukanHook } from "./lib.mjs";

const FOLDER = path.dirname(fileURLToPath(import.meta.url));
// Setiap perintah dipasangkan dengan skrip yang harus berhasil sebelum tahapnya boleh dimulai.
const PERINTAH = {
  setujui: (arg) => [["setujui.mjs", ...arg]],
  sambungkan: ([fitur = ""]) => [["sambungkan.mjs", fitur]],
  rencana: ([fitur = ""]) => [["cek-gerbang.mjs", "1", fitur]],
  bangun: ([fitur = ""]) => [["cek-gerbang.mjs", "2", fitur]],
  uji: ([fitur = ""]) => [["cek-gerbang.mjs", "2", fitur]],
  lihat: ([fitur = ""]) => [["lihat.mjs", fitur, "--buka"]],
  review: ([fitur = ""]) => [["cek-gerbang.mjs", "2", fitur], ["siapkan-diff.mjs", fitur]],
};

function keluar(isi) {
  console.log(JSON.stringify(isi));
  process.exit(0);
}

try {
  const { command_name: perintah = "", command_args: teks = "", cwd } = masukanHook();
  const nama = perintah.replace(/^ena-lab-dev-kit:/, "");
  if (Object.hasOwn(PERINTAH, nama)) {
    const arg = teks.trim().split(/\s+/).filter(Boolean).map((a) => a.replace(/^(["'])(.*)\1$/, "$2"));
    const hasil = [];
    for (const [skrip, ...sisa] of PERINTAH[nama](arg)) {
      const r = spawnSync(process.execPath, [path.join(FOLDER, skrip), ...sisa], { cwd, encoding: "utf8" });
      const keluaran = `${r.stdout ?? ""}${r.stderr ?? ""}`.trim();
      if (r.status !== 0) keluar({ decision: "block", reason: keluaran || `GAGAL: ${skrip} berhenti tanpa pesan.` });
      hasil.push(keluaran);
    }
    const ringkas = hasil.join("\n\n");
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
