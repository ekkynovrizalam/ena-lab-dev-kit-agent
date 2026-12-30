// Dipakai Claude untuk menyimpan hasil pemeriksaan kode antara PR yang dikerjakan bersamaan:
//   node catat-bersamaan.mjs <fitur> <PR> --dengan <PR> [--dengan <fitur>/<PR>] --simpulan aman|catatan|berurutan [--terbukti "..."] [--dugaan "..."]
// Jalankan sekali untuk setiap simpulan yang berbeda.
import { SIMPULAN, kunciPr, simpanPeriksa } from "./catatan-periksa.mjs";
import { Tolak, akarRepo, jalankan, periksaNamaFitur, wajibProfil } from "./lib.mjs";

const POLA = /^[A-Za-z][A-Za-z0-9-]{0,40}$/;

jalankan(() => {
  const [nama, id = "", ...sisa] = process.argv.slice(2);
  const fitur = periksaNamaFitur(nama);
  const akar = akarRepo();
  wajibProfil(akar);
  const isi = { pr: kunciPr({ fitur, id }), dengan: [], terbukti: [], dugaan: [] };
  for (let i = 0; i < sisa.length; i += 2) {
    const [opsi, nilai] = [sisa[i].replace(/^--/, ""), sisa[i + 1]?.replace(/\s+/g, " ").trim()];
    if (!nilai || !["dengan", "terbukti", "dugaan", "simpulan"].includes(opsi)) throw new Tolak(`Isian "${sisa[i]}" tidak dikenal atau kosong.`);
    if (opsi === "simpulan") isi.simpulan = nilai;
    else isi[opsi].push(opsi === "dengan" && !nilai.includes("/") ? `${fitur}/${nilai}` : nilai);
  }
  if (!isi.dengan.length || ![id, ...isi.dengan.map((d) => d.split("/")[1])].every((x) => POLA.test(x))) throw new Tolak("Sebutkan PR yang dibandingkan, misalnya: <fitur> FE-7 --dengan FE-2 --simpulan aman");
  simpanPeriksa(akar, isi);
  console.log(`Dicatat: ${id} dan ${isi.dengan.join(", ")} ${SIMPULAN[isi.simpulan]}. Terminal lain membacanya saat bangun diketik.`);
});
