// Hook SessionStart, PostToolUse, UserPromptSubmit, Stop, StopFailure, dan SessionEnd.
// Mencatat apakah sesi yang memakai dev-kit masih bekerja, menunggu pengguna, atau terputus.
// Isi percakapan dan isi perintah tidak pernah disimpan.
import fs from "node:fs";
import path from "node:path";
import { bacaProfil, gitAtauNull, masukanHook } from "./lib.mjs";
import { siapkanArea } from "./area-kerja.mjs";
import { catatIzinPr } from "./izin-pr.mjs";
import { hapusIzin, teksIzin } from "./izin-worker.mjs";
import { folderCatatan } from "./folder.mjs";
import { TANPA_PR, bacaSesi, catatRiwayat, tulisSesi } from "./kemajuan.mjs";
import { tandaiKoordinator } from "./herdr.mjs";
import { bacaKoordinator, catatDisebut } from "./proyek.mjs";
import { FILE_PAPAN, segarkanPapan } from "./papan.mjs";

const KEADAAN = { PostToolUse: "bekerja", UserPromptSubmit: "bekerja", Stop: "menunggu", StopFailure: "gagal" };
const JEDA_PAPAN = 60000;

try {
  const { hook_event_name: kejadian, session_id: id, cwd, tool_name: alat, tool_input: masukan = {}, prompt } = masukanHook();
  const akar = gitAtauNull(["rev-parse", "--show-toplevel"], process.env.CLAUDE_PROJECT_DIR || cwd);
  if (akar && kejadian === "UserPromptSubmit") catatIzinPr(akar, id, prompt);
  if (kejadian === "UserPromptSubmit") catatDisebut(id, prompt);
  // Panel Herdr hanya menamai "Koordinator" terminal yang sesinya masih memegang peran itu.
  const koordinator = ["SessionStart", "UserPromptSubmit", "SessionEnd"].includes(kejadian) && bacaKoordinator(id);
  if (koordinator) tandaiKoordinator(koordinator.folder, kejadian !== "SessionEnd");
  // Worker baru membuka folder baru. Areanya dilengkapi begitu folder itu ada, tanpa menunggu Claude ditolak.
  const mungkinBertambah = kejadian === "PostToolUse" && /(tugaskan|kabar)\.mjs/.test(masukan.command ?? "") && bacaKoordinator(id);
  if ((kejadian === "SessionStart" && akar && bacaProfil(akar)) || (koordinator && kejadian !== "SessionEnd") || mungkinBertambah) {
    try {
      siapkanArea(process.env.CLAUDE_PROJECT_DIR || cwd, id);
    } catch { /* Pencatatan lain tetap berjalan. */ }
  }
  const dijawab = akar && kejadian === "PostToolUse" && hapusIzin(cwd, teksIzin(alat, masukan));
  if (dijawab) segarkanPapan(akar, dijawab.fitur);
  // Percakapan yang baru dibuka lagi belum bekerja, jadi catatan tahapnya dibiarkan.
  const tercatat = akar && bacaSesi(akar, id);
  // Wawancara yang ditutup lalu dibuka lagi dengan claude attach kembali menunggu pengguna.
  if (kejadian === "SessionStart" && tercatat?.keadaan === "ditutup" && tercatat.pr === TANPA_PR) {
    tulisSesi(akar, id, { ...tercatat, keadaan: "menunggu", proses: process.ppid, prosesPasti: false });
    segarkanPapan(akar, tercatat.fitur);
  }
  const lama = kejadian !== "SessionStart" && tercatat;
  if (lama) {
    const keadaan = kejadian === "SessionEnd" ? { bekerja: "terputus", menunggu: "ditutup" }[lama.keadaan] ?? lama.keadaan : KEADAAN[kejadian];
    const file = masukan.file_path ? path.relative(akar, path.resolve(cwd, masukan.file_path)) : lama.file;
    // Waktu sesi yang sudah gagal tidak digeser oleh penutupannya.
    const terakhir = kejadian === "SessionEnd" ? lama.terakhir : new Date().toISOString();
    tulisSesi(akar, id, { ...lama, keadaan, terakhir, proses: process.ppid, prosesPasti: lama.proses === process.ppid, ...(file ? { file } : {}) });
    const berubah = keadaan !== lama.keadaan;
    if (berubah && ["gagal", "terputus"].includes(keadaan)) {
      catatRiwayat(akar, { fitur: lama.fitur, pr: lama.pr, teks: keadaan === "gagal" ? `Claude berhenti karena kesalahan di tahap ${lama.tahap}` : `Sesi ditutup di tengah tahap ${lama.tahap}` });
    }
    const papan = path.join(folderCatatan(akar), FILE_PAPAN);
    const basi = !fs.existsSync(papan) || Date.now() - fs.statSync(papan).mtimeMs > JEDA_PAPAN;
    if (berubah || basi) segarkanPapan(akar, lama.fitur);
  }
} catch {
  // Pencatatan tidak boleh mengganggu pekerjaan.
}
