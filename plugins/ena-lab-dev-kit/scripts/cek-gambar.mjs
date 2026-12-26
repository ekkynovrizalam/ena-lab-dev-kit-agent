// Dipakai agent sesudah menulis diagram atau mockup: node cek-gambar.mjs <fitur>
import fs from "node:fs";
import path from "node:path";
import { ambilDiagram, dokumenMd, periksaGambar } from "./gambar.mjs";
import { FOLDER_FITUR, Tolak, akarRepo, daftarMockup, jalankan, periksaNamaFitur } from "./lib.mjs";

jalankan(async () => {
  const fitur = periksaNamaFitur(process.argv[2]);
  const akar = akarRepo();
  const folder = path.join(akar, FOLDER_FITUR, fitur);
  if (!fs.existsSync(folder)) throw new Tolak(`Folder ${FOLDER_FITUR}/${fitur} tidak ada.`);
  for (const nama of dokumenMd(folder)) {
    const jenis = ambilDiagram(fs.readFileSync(path.join(folder, nama), "utf8")).map((d) => d.jenis);
    if (jenis.length) console.log(`${nama}: ${jenis.join(", ")}`);
  }
  console.log(`Mockup: ${daftarMockup(akar, fitur).join(", ") || "belum ada"}`);
  const salah = await periksaGambar(akar, fitur);
  if (salah.length) throw new Tolak(`Perbaiki dulu:\n${salah.map((s) => `- ${s}`).join("\n")}`);
  console.log("Semua gambar bisa ditampilkan.");
});
