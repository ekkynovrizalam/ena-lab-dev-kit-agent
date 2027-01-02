// Menentukan PR mana yang boleh dimulai sekarang di satu repo, bila repo itu mengizinkan lebih dari satu worker.
import { dasarPr } from "./alur.mjs";
import { MIGRASI } from "./krusial.mjs";
import { bacaProfil, berkasDokumen, filePerubahan } from "./lib.mjs";

const BAWAAN = 1;
const MEMAKAI_TEMPAT = ["jalan", "bertanya", "gagal-mulai", "menunggu-file"];
// Yang baru selesai tetap dihitung sampai sesinya ditutup, karena ia masih menulis ringkasannya.
export const memakaiTempat = (t) => MEMAKAI_TEMPAT.includes(t.keadaan) || (["selesai", "siap-manusia"].includes(t.keadaan) && !t.ditutup && Boolean(t.idLatar));

export function batasWorker(profil) {
  const n = profil?.koordinasi?.workerPerRepo;
  return Number.isInteger(n) && n > 0 ? n : BAWAAN;
}

const rapikan = (f) => f.replace(/^\.\//, "").replace(/\/+$/, "");
const bertemu = (a, b) => a === b || a.startsWith(`${b}/`) || b.startsWith(`${a}/`);
// Daftar yang kosong atau memakai pola tidak bisa dibandingkan, jadi dianggap tidak diketahui.
const jelas = (daftar) => Boolean(daftar?.length) && daftar.every((f) => f !== "-" && !/[*<>{}]/.test(f));

// Dua daftar file boleh dikerjakan bersamaan bila keduanya diketahui, tidak bertemu, dan tidak sama-sama membawa migrasi.
export function bolehBersamaan(a, b) {
  if (!jelas(a) || !jelas(b)) return false;
  const [x, y] = [a.map(rapikan), b.map(rapikan)];
  if (x.some((f) => MIGRASI.test(f)) && y.some((f) => MIGRASI.test(f))) return false;
  return !x.some((f) => y.some((g) => bertemu(f, g)));
}

// Worker bisa mengubah file yang tidak ada di rencana, jadi perubahan nyatanya ikut dihitung.
function fileNyata(folder, fitur) {
  const profil = folder && bacaProfil(folder);
  const dasar = profil && dasarPr(folder, profil, fitur)?.dasar;
  return dasar ? filePerubahan(folder, dasar).filter((f) => !berkasDokumen(f)) : [];
}

// aktif: [[id, tugas]] yang sedang memakai tempat di repo ini. siap: PR dan temuan yang bisa dimulai, menurut urutan rencana.
export function pilihBerikut({ fitur, siap, aktif, batas, berkas, pilih, semua }) {
  if (aktif.length >= batas) return null;
  const disebut = siap.filter((p) => pilih.includes(p.id));
  const calon = disebut.length ? disebut : semua === false ? [] : siap.filter((p) => !p.temuan);
  if (!aktif.length) return calon[0] ?? null;
  const dipakai = aktif.map(([id, t]) => {
    const rencana = berkas.get(id);
    return jelas(rencana) ? [...rencana, ...fileNyata(t.folder, fitur)] : [];
  });
  // Yang disebut pengguna tidak disalip PR lain, supaya ia tidak menunggu terus.
  return calon.find((p) => dipakai.every((d) => bolehBersamaan(berkas.get(p.id), d))) ?? null;
}
