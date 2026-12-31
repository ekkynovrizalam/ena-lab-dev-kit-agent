// Catatan mode koordinasi: worker mana mengerjakan PR apa, dan pertanyaan yang menunggu pengguna.
// Disimpan di .git/dev-kit project inti, supaya worker di semua repo membaca catatan yang sama.
import fs from "node:fs";
import path from "node:path";
import { denganKunci, folderCatatan, folderUtama } from "./folder.mjs";
import { Tolak, bacaProfil } from "./lib.mjs";
import { asli } from "./folder-kerja.mjs";
import { tulisUtuh } from "./kemajuan.mjs";
import { repoTerkait } from "./pasangan.mjs";
import { pekerjaanBranchIni } from "./alur.mjs";

export const FILE_KOORDINASI = "koordinasi.json";

// Hal yang harus diputuskan pengguna. Selain ini, worker memutuskan sendiri dan mencatatnya.
export const JENIS_TANYA = {
  kebutuhan: "Kebutuhan atau kontrak perlu berubah",
  data: "Data bisa hilang",
  keamanan: "Celah keamanan serius",
  biaya: "Biaya atau library baru",
  aturan: "Aturan project atau test berubah",
  gagal: "Pekerjaan tidak bisa dilanjutkan",
};

export function pusatKoordinasi(akar, profil = bacaProfil(akar)) {
  return repoTerkait(akar, profil).find((r) => r.induk && r.ada)?.jalur ?? folderUtama(akar);
}

const letakFile = (pusat) => path.join(folderCatatan(pusat), FILE_KOORDINASI);

export function bacaKoordinasi(pusat) {
  const file = letakFile(pusat);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
}

// Mengubah catatan satu fitur. Fungsi ubah menerima isi lama dan mengubahnya langsung.
export function ubahKoordinasi(pusat, fitur, ubah) {
  return denganKunci(pusat, "koordinasi", () => {
    const semua = bacaKoordinasi(pusat);
    semua[fitur] ??= { aktif: false, pr: {}, tanya: [] };
    const hasil = ubah(semua[fitur]);
    tulisUtuh(letakFile(pusat), `${JSON.stringify(semua, null, 2)}\n`);
    return hasil;
  });
}

export const adaAktif = (pusat) => Object.values(bacaKoordinasi(pusat)).some((d) => d.aktif);
export const tanyaTerbuka = (data) => (data?.tanya ?? []).filter((t) => !t.jawaban);

// PR yang ditugaskan ke folder ini, atau penolakan bila sesi ini bukan worker.
export function tugasFolderIni(akar) {
  const pusat = pusatKoordinasi(akar);
  const { fitur, id } = pekerjaanBranchIni(akar);
  const data = fitur ? bacaKoordinasi(pusat)[fitur] : null;
  const tugas = data?.aktif ? data.pr[id] : null;
  if (!tugas || !tugas.folder || asli(tugas.folder) !== asli(akar)) {
    throw new Tolak("Perintah ini hanya untuk worker di mode koordinasi. Di luar mode itu, commit dan push dijalankan langsung dengan git, dan merge dikerjakan manusia.");
  }
  return { pusat, fitur, id, data, tugas };
}

// Kalimat penolakan di awal jawaban bebas berarti perubahannya tidak diizinkan.
const MENOLAK = /^\s*(tidak|jangan|batal|gak|nggak|enggak|ga|no)\b/i;
export function diizinkan(t) {
  if (!t.jawaban) return false;
  return t.pilih ? t.boleh.includes(t.pilih) : !MENOLAK.test(t.jawaban);
}

export function tambahTanya(pusat, fitur, isi) {
  return ubahKoordinasi(pusat, fitur, (d) => {
    const nomor = `T${d.tanya.length + 1}`;
    d.tanya.push({ nomor, pada: new Date().toISOString(), ...isi });
    if (d.pr[isi.pr]) d.pr[isi.pr].keadaan = "bertanya";
    return nomor;
  });
}
