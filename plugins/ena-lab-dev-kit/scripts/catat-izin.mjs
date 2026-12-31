// Hook PermissionRequest. Mencatat izin yang diminta worker supaya tampil di papan. Tidak mengizinkan atau menolak apa pun.
import { catatIzin, teksIzin } from "./izin-worker.mjs";
import { masukanHook } from "./lib.mjs";

try {
  const { tool_name: alat, tool_input: masukan, cwd = process.cwd() } = masukanHook();
  catatIzin(cwd, teksIzin(alat, masukan));
} catch { /* Pencatatan tidak boleh menahan Claude. */ }
