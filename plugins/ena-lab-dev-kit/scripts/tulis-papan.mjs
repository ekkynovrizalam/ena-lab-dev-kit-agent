// Menulis halaman papan ke .git/dev-kit di setiap repo, supaya halaman yang sedang terbuka di repo mana pun ikut berubah.
import path from "node:path";
import { halamanPapan } from "./halaman-papan.mjs";
import { folderCatatan } from "./folder.mjs";
import { tulisPapanHerdr } from "./herdr.mjs";
import { tulisUtuh } from "./kemajuan.mjs";
import { FILE_PAPAN } from "./papan.mjs";

export function tulisPapan(papan) {
  const html = halamanPapan(papan);
  for (const letak of papan.jalur.values()) tulisUtuh(path.join(folderCatatan(letak), FILE_PAPAN), html);
  try {
    tulisPapanHerdr(papan);
  } catch { /* Panel Herdr hanya tambahan, jadi kegagalannya tidak menahan papan. */ }
}
