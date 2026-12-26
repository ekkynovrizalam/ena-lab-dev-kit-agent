// Menampilkan papan semua fitur di terminal dan di browser: node pantau.mjs [--buka]
import path from "node:path";
import { pathToFileURL } from "node:url";
import { bukaDiBrowser } from "./buka.mjs";
import { akarRepo, jalankan, wajibProfil } from "./lib.mjs";
import { folderCatatan } from "./kemajuan.mjs";
import { FILE_PAPAN, papanTeks, repoPantauan, susunPapan } from "./papan.mjs";
import { ambilTerbaru, catatanGagalAmbil } from "./pr-aktif.mjs";
import { tulisPapan } from "./tulis-papan.mjs";

jalankan(async () => {
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  const gagal = catatanGagalAmbil(await ambilTerbaru(repoPantauan(akar, profil).jalur));
  const papan = susunPapan(akar, profil);
  tulisPapan(papan);
  const file = path.join(folderCatatan(akar), FILE_PAPAN);
  if (process.argv.includes("--buka")) bukaDiBrowser(file);
  console.log(`Halaman pantau: ${pathToFileURL(file).href}`);
  if (gagal) console.log(gagal);
  console.log(papan.kartu.length ? papanTeks(papan) : "Belum ada fitur. Mulai dengan /ena-lab-dev-kit:kebutuhan <nama-fitur>");
});
