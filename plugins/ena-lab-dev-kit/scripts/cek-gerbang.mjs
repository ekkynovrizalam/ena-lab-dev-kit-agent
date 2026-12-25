// Dipakai skill sebelum isinya dimuat: node cek-gerbang.mjs <gerbang> <fitur>
// Keluar dengan kode 1 membatalkan skill, jadi tahap tidak bisa dilewati.
// Gerbang 0 hanya memeriksa profil dan nama fitur.
import fs from "node:fs";
import path from "node:path";
import { FOLDER_FITUR, Tolak, akarRepo, gitAtauNull, jalankan, periksaNamaFitur, statusGerbang, wajibProfil } from "./lib.mjs";

jalankan(() => {
  const [gerbang, fitur] = process.argv.slice(2);
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  periksaNamaFitur(fitur);
  const folder = path.join(akar, FOLDER_FITUR, fitur);
  const batas = Number(gerbang);
  if (batas > 0 && !fs.existsSync(folder)) {
    const ada = fs.existsSync(path.dirname(folder))
      ? fs.readdirSync(path.dirname(folder), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
      : [];
    throw new Tolak(`Fitur "${fitur}" belum ada. ${ada.length ? `Yang ada: ${ada.join(", ")}. ` : ""}Mulai dengan /ena-lab-dev-kit:kebutuhan ${fitur}`);
  }
  console.log(`Fitur: ${fitur}`);
  console.log(`Folder: ${FOLDER_FITUR}/${fitur}`);
  console.log(`Branch: ${gitAtauNull(["branch", "--show-current"], akar) || "(tidak di branch)"}`);
  console.log(`Punya layar: ${profil.adaLayar ? "ya" : "tidak"}`);
  for (let g = 1; g <= batas; g++) {
    const s = statusGerbang(akar, fitur, g);
    if (!s.ok) throw new Tolak(`${s.alasan} Tinjau dokumennya, lalu ketik /ena-lab-dev-kit:setujui ${g} ${fitur}`);
    console.log(s.alasan);
  }
});
