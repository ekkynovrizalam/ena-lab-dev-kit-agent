// Hasil pemeriksaan kode antara dua PR yang dikerjakan bersamaan. Disimpan bersama, supaya terminal kedua ikut membacanya.
import fs from "node:fs";
import path from "node:path";
import { denganKunci, folderCatatan } from "./folder.mjs";
import { tulisUtuh } from "./kemajuan.mjs";
import { Tolak } from "./lib.mjs";

export const SIMPULAN = {
  aman: "aman dikerjakan bersamaan",
  catatan: "bisa bersamaan dengan catatan",
  berurutan: "sebaiknya dikerjakan berurutan",
};
const letak = (akar) => path.join(folderCatatan(akar), "periksa-bersamaan.json");
export const kunciPr = ({ fitur, id }) => `${fitur}/${id}`;

function baca(akar) {
  try {
    return JSON.parse(fs.readFileSync(letak(akar), "utf8"));
  } catch {
    return []; // Belum ada, atau rusak. Isinya bisa diperiksa ulang.
  }
}

// Catatan terbaru untuk sepasang PR, dari arah mana pun diperiksa.
export function catatanPeriksa(akar, a, b) {
  const [x, y] = [kunciPr(a), kunciPr(b)];
  return baca(akar).findLast((c) => (c.pr === x && c.dengan.includes(y)) || (c.pr === y && c.dengan.includes(x))) ?? null;
}

export function simpanPeriksa(akar, isi) {
  if (!Object.hasOwn(SIMPULAN, isi.simpulan ?? "")) throw new Tolak(`Isi --simpulan dengan salah satu: ${Object.keys(SIMPULAN).join(", ")}.`);
  if (isi.simpulan === "berurutan" && !isi.terbukti.length && !isi.dugaan.length) throw new Tolak("Simpulan berurutan perlu alasannya di --terbukti atau --dugaan.");
  denganKunci(akar, "periksa", () => {
    const sisa = baca(akar).map((c) => (c.pr === isi.pr ? { ...c, dengan: c.dengan.filter((d) => !isi.dengan.includes(d)) } : c)).filter((c) => c.dengan.length);
    tulisUtuh(letak(akar), `${JSON.stringify([...sisa, { ...isi, pada: new Date().toISOString() }].slice(-100), null, 2)}\n`);
  });
}

export const tulisPeriksa = (c) => [
  `Hasil periksa kode: ${SIMPULAN[c.simpulan]}.`,
  ...c.terbukti.map((t) => `  Terbukti: ${t}`),
  ...c.dugaan.map((t) => `  Dugaan: ${t}`),
].join("\n");
