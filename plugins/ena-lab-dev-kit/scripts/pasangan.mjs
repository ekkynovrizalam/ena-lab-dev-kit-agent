// Hubungan antar-repo, misalnya backend dan frontend. Satu repo menjadi induk dokumen; repo lain menyalinnya.
import fs from "node:fs";
import path from "node:path";
import { FILE_SUMBER, FOLDER_FITUR, bacaJson, bacaPersetujuan, bacaProfil } from "./lib.mjs";

// Letak repo bisa berbeda di tiap komputer. File ini mengganti jalurnya dan tidak di-commit.
const FILE_LOKAL = ".claude/dev-kit.local.json";

export function repoTerkait(akar, profil) {
  const lokal = path.join(akar, FILE_LOKAL);
  const ganti = (fs.existsSync(lokal) && bacaJson(lokal).repoTerkait) || {};
  return (profil?.repoTerkait ?? []).map((r) => {
    const jalur = path.resolve(akar, ganti[r.nama] ?? r.jalur);
    return { nama: r.nama, induk: r.induk === true, jalur, ada: fs.existsSync(path.join(jalur, ".git")) };
  });
}

export function adaLayarBersama(akar, profil) {
  return repoTerkait(akar, profil).some((r) => r.ada && bacaProfil(r.jalur)?.adaLayar);
}

// Mengembalikan alasan bila dokumen di repo induk sudah disetujui ulang setelah disalin ke sini.
export function bedaDenganInduk(akar, profil, fitur) {
  if (!fs.existsSync(path.join(akar, FOLDER_FITUR, fitur, FILE_SUMBER))) return null;
  const induk = repoTerkait(akar, profil).find((r) => r.induk);
  if (!induk?.ada) return null;
  const diInduk = bacaPersetujuan(induk.jalur, fitur).gerbang;
  const diSini = bacaPersetujuan(akar, fitur).gerbang;
  // Repo induk bisa sedang berada di branch lama, jadi hanya persetujuan yang lebih baru yang dianggap berubah.
  const berubah = ["1", "2"].some((g) => diInduk[g] && diInduk[g].pada > (diSini[g]?.pada ?? ""));
  return berubah
    ? `Dokumen di ${induk.nama} sudah disetujui ulang setelah disalin ke sini. Ketik /ena-lab-dev-kit:sambungkan ${fitur} dulu.`
    : null;
}
