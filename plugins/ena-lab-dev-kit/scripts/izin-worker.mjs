// Worker tidak ditunggui, jadi pertanyaan izin dari dev-kit menjadi penolakan yang menjelaskan jalan keluarnya.
// Sesi biasa tetap bertanya ke pengguna.
import { asli } from "./folder-kerja.mjs";
import { bacaKoordinasi, pusatKoordinasi, ubahKoordinasi } from "./koordinasi-data.mjs";
import { bacaProfil, gitAtauNull, tanyaHook, tolakHook } from "./lib.mjs";

// { pusat, fitur, id, tugas } bila folder ini sedang dikerjakan worker, atau null.
export function workerDi(cwd) {
  try {
    const akar = gitAtauNull(["rev-parse", "--show-toplevel"], process.env.CLAUDE_PROJECT_DIR || cwd);
    if (!akar || !bacaProfil(akar)) return null;
    const pusat = pusatKoordinasi(akar);
    for (const [fitur, d] of Object.entries(bacaKoordinasi(pusat)).filter(([, x]) => x.aktif)) {
      const ada = Object.entries(d.pr).find(([, t]) => t.folder && t.idLatar && !t.ditutup && asli(t.folder) === asli(akar));
      if (ada) return { pusat, fitur, id: ada[0], tugas: ada[1] };
    }
  } catch { /* Catatan yang rusak tidak boleh melonggarkan pengaman, jadi dianggap sesi biasa. */ }
  return null;
}

export function tanyaAtauTolak(alasan, { cwd, sesi }) {
  const w = workerDi(cwd);
  if (!w || (w.tugas.sesi && sesi && w.tugas.sesi !== sesi)) tanyaHook(alasan);
  tolakHook(`${alasan}\nKamu worker dan pengguna tidak menunggui sesi ini, jadi ini ditolak. Kerjakan tanpa itu: untuk repo pasangan pakai kontrak.md, dan untuk membatalkan perubahan ubah kembali barisnya. Bila benar-benar tidak bisa, catat dengan "lapor.mjs tanya".`);
}

// Tulisan yang sama dipakai saat izin diminta dan saat alatnya selesai, supaya keduanya bisa dicocokkan.
export function teksIzin(alat, masukan = {}) {
  const isi = masukan.command ?? masukan.file_path ?? masukan.path ?? masukan.pattern ?? masukan.url ?? masukan.description ?? "";
  return `${alat}${isi ? `: ${String(isi).replace(/\s+/g, " ").slice(0, 200)}` : ""}`;
}

export function catatIzin(cwd, teks) {
  const w = workerDi(cwd);
  if (w) ubahKoordinasi(w.pusat, w.fitur, (d) => { d.pr[w.id].izin = teks; });
}

// Izinnya sudah dijawab bila alat yang memintanya selesai. Alat lain, dan giliran sesi utamanya,
// bisa selesai saat izin milik agent pemeriksa masih menunggu, jadi tidak ikut menghapus. Mengembalikan worker yang izinnya dihapus, atau false.
export function hapusIzin(cwd, teks) {
  const w = workerDi(cwd);
  if (!w || w.tugas.izin !== teks) return false;
  ubahKoordinasi(w.pusat, w.fitur, (d) => Object.assign(d.pr[w.id], { izin: null, perluDilihat: null }));
  return w;
}
