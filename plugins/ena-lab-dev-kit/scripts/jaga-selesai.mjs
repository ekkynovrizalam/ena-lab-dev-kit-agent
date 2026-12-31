// Hook Stop. Worker tidak boleh berhenti diam-diam: pekerjaannya harus selesai digabung, atau ada pertanyaan yang tercatat.
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bacaKoordinasi, pusatKoordinasi } from "./koordinasi-data.mjs";
import { asli } from "./folder-kerja.mjs";
import { bacaProfil, gitAtauNull, masukanHook } from "./lib.mjs";

try {
  const { cwd, session_id: sesi, stop_hook_active: sudah, background_tasks: latar = [], hook_event_name: kejadian } = masukanHook();
  const akar = gitAtauNull(["rev-parse", "--show-toplevel"], process.env.CLAUDE_PROJECT_DIR || cwd);
  if (akar && bacaProfil(akar)) {
    const pusat = pusatKoordinasi(akar);
    for (const [fitur, d] of Object.entries(bacaKoordinasi(pusat)).filter(([, x]) => x.aktif)) {
      const [id, t] = Object.entries(d.pr).find(([, x]) => x.folder && asli(x.folder) === asli(akar) && x.idLatar && !x.ditutup) ?? [];
      // Pengguna boleh membuka Claude lain di folder yang sama, dan sesi itu tidak diatur di sini.
      if (!t || (t.sesi && t.sesi !== sesi)) continue;
      if (kejadian === "Stop" && t.keadaan === "jalan" && !sudah && !latar.length) {
        console.log(JSON.stringify({ decision: "block", reason: `${id} belum dilaporkan. Lanjutkan sampai "lapor.mjs selesai" berhasil. Bila ada hal krusial yang harus diputuskan pengguna, atau pekerjaan benar-benar tidak bisa dilanjutkan, catat dengan "lapor.mjs tanya".` }));
      } else {
        const skrip = path.join(path.dirname(fileURLToPath(import.meta.url)), "koordinasi.mjs");
        spawn(process.execPath, [skrip, "putar", fitur], { cwd: pusat, detached: true, stdio: "ignore" }).on("error", () => {}).unref();
      }
    }
  }
} catch {
  // Kesalahan di sini tidak boleh menahan Claude.
}
