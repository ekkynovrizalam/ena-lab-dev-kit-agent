// Dipanggil berkala oleh panel Herdr, supaya merge di GitHub dan pekerjaan di terminal lain ikut terbaca.
// Hanya mengambil kabar dari server dan menulis ulang papannya. Worker tidak dijalankan atau dilanjutkan dari sini.
import { lingkunganPanel } from "./herdr.mjs";
import { akarRepo, jalankan, wajibProfil } from "./lib.mjs";
import { repoPantauan, susunPapan } from "./papan.mjs";
import { pakaiLingkungan } from "./pekerja.mjs";
import { ambilTerbaru, catatanGagalAmbil } from "./pr-aktif.mjs";
import { ambilPrGithub } from "./pr-github.mjs";
import { tulisPapan } from "./tulis-papan.mjs";

jalankan(async () => {
  pakaiLingkungan(lingkunganPanel());
  const akar = akarRepo(), profil = wajibProfil(akar);
  const { pusat: { jalur: letakPusat }, jalur } = repoPantauan(akar, profil);
  const [hasil] = await Promise.all([ambilTerbaru(jalur), ambilPrGithub(letakPusat, jalur)]);
  const gagal = catatanGagalAmbil(hasil);
  tulisPapan(susunPapan(akar, profil));
  if (gagal) console.log(gagal);
});
