// Hook PreToolUse untuk Read, Glob, dan Grep. Membaca di luar repo harus seizin pengguna.
import { masukanHook } from "./lib.mjs";
import { tanyaAtauTolak } from "./izin-worker.mjs";
import { bacaKoordinator, folderSemuaProyek } from "./proyek.mjs";
import { buatPemeriksa, folderSementara, pesanIzin } from "./wilayah.mjs";

const { tool_name: alat, tool_input: masukan = {}, cwd = process.cwd(), session_id: sesi } = masukanHook();
const calon = [masukan.file_path, masukan.path];
// Pola Glob bisa berisi jalur, misalnya ~/Repositories/** atau ../**.
if (alat === "Glob" && /^([~/\\]|\.\.|[A-Za-z]:)/.test(masukan.pattern ?? "")) calon.push(masukan.pattern.split(/[*?[{]/)[0]);

const cari = (tambahan = []) => calon.filter(Boolean).map((c) => buatPemeriksa(cwd, [...folderSementara(sesi), ...tambahan])(c)).find(Boolean);
// Koordinator boleh membaca semua project yang sudah dikenalkan pengguna.
const luar = cari() && cari(bacaKoordinator(sesi) ? folderSemuaProyek() : []);
if (luar) tanyaAtauTolak(pesanIzin(luar), { cwd, sesi });
