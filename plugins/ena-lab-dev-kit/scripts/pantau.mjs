// Menampilkan papan semua fitur di terminal dan di browser: node pantau.mjs [--buka]
import path from "node:path";
import { pathToFileURL } from "node:url";
import { bukaDiBrowser } from "./buka.mjs";
import { akarRepo, jalankan, wajibProfil } from "./lib.mjs";
import { folderCatatan } from "./folder.mjs";
import { bukaDiHerdr, saranHerdr } from "./herdr.mjs";
import { FILE_PAPAN, papanTeks, repoPantauan, susunPapan } from "./papan.mjs";
import { adaAktif, bacaKoordinasi, pusatKoordinasi } from "./koordinasi-data.mjs";
import { putar } from "./putar.mjs";
import { ambilTerbaru, catatanGagalAmbil } from "./pr-aktif.mjs";
import { ambilPrGithub } from "./pr-github.mjs";
import { tulisPapan } from "./tulis-papan.mjs";

jalankan(async () => {
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  const { pusat: { jalur: letakPusat }, jalur } = repoPantauan(akar, profil);
  const [hasil] = await Promise.all([ambilTerbaru(jalur), ambilPrGithub(letakPusat, jalur)]);
  const gagal = catatanGagalAmbil(hasil);
  // Worker yang sesinya hilang, misalnya setelah laptop dimatikan, dilanjutkan dulu supaya papannya tidak menampilkan keadaan lama.
  const pusat = pusatKoordinasi(akar, profil);
  if (adaAktif(pusat)) for (const [fitur, d] of Object.entries(bacaKoordinasi(pusat))) if (d.aktif) putar(pusat, fitur);
  const papan = susunPapan(akar, profil);
  tulisPapan(papan);
  const file = path.join(folderCatatan(akar), FILE_PAPAN);
  if (process.argv.includes("--buka")) {
    if (bukaDiHerdr(papan.pusat, { bagian: "ringkas" })) console.log("Dibuka di board Herdr, di sebelah kanan.");
    else bukaDiBrowser(file);
  }
  console.log(`Halaman pantau: ${pathToFileURL(file).href}`);
  if (saranHerdr(papan.pusat)) console.log(saranHerdr(papan.pusat));
  if (gagal) console.log(gagal);
  console.log(papan.kartu.length ? papanTeks(papan) : "Belum ada fitur. Mulai dengan /ena-lab-dev-kit:kebutuhan <nama-fitur>");
});
