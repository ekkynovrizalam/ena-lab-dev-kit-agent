// Mencari dokumen fitur lain yang ikut terbawa di branch sebuah fitur.
import { FOLDER_FITUR, git } from "./lib.mjs";

// Mengembalikan Map nama fitur ke daftar filenya, dari commit di branch ini dibanding branch utama.
export function dokumenFiturLain(akar, dasar, fitur) {
  const hasil = new Map();
  for (const f of git(["diff", "--name-only", "-z", "--no-renames", dasar, "HEAD", "--", FOLDER_FITUR], akar).split("\0").filter(Boolean)) {
    const nama = f.slice(FOLDER_FITUR.length + 1).split("/")[0];
    if (nama !== fitur) hasil.set(nama, [...(hasil.get(nama) ?? []), f]);
  }
  return hasil;
}

export const daftarFiturLain = (lain) => [...lain].map(([n, f]) => `- ${n}: ${f.length} file`).join("\n");

// Indeks dikembalikan ke isi branch utama, sedangkan filenya tetap ada di folder kerja.
export const caraKeluarkan = (lain, dasar, fitur) =>
  `git restore --staged --source=${dasar.slice(0, 12)} -- ${[...lain.keys()].map((n) => `${FOLDER_FITUR}/${n}`).join(" ")}\ngit commit -m "docs(${fitur}): keluarkan dokumen fitur lain dari PR ini"`;
