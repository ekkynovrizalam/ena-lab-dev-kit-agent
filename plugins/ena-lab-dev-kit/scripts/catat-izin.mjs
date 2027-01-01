// Hook PermissionRequest. Mencatat izin yang diminta worker supaya tampil di papan. Tidak mengizinkan atau menolak apa pun.
import { catatIzin, teksIzin } from "./izin-worker.mjs";
import { gitAtauNull, masukanHook } from "./lib.mjs";
import { segarkanPapan } from "./papan.mjs";
import { tandaiMenunggu } from "./sesi-wawancara.mjs";

try {
  const { tool_name: alat, tool_input: masukan, cwd = process.cwd(), session_id: sesi } = masukanHook();
  catatIzin(cwd, teksIzin(alat, masukan));
  const akar = gitAtauNull(["rev-parse", "--show-toplevel"], process.env.CLAUDE_PROJECT_DIR || cwd);
  const fitur = akar && tandaiMenunggu(akar, sesi);
  if (fitur) segarkanPapan(akar, fitur);
} catch { /* Pencatatan tidak boleh menahan Claude. */ }
