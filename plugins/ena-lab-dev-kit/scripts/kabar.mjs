// Dibaca Claude di sesi koordinator. Tidak mengubah keputusan apa pun.
//   node kabar.mjs          keadaan sekarang
//   node kabar.mjs tunggu   menunggu sampai ada yang berubah untuk pengguna, lalu selesai
import { adaAktif, bacaKoordinasi, pusatKoordinasi } from "./koordinasi-data.mjs";
import { akarRepo, jalankan, wajibProfil } from "./lib.mjs";
import { papanTeks, susunPapan } from "./papan.mjs";
import { putar } from "./putar.mjs";
import { ringkasKoordinasi } from "./ringkas-koordinasi.mjs";

const JEDA = Number(process.env.DEV_KIT_JEDA ?? 3000);
const PUTAR_SETIAP = 60000;

// Yang dibandingkan hanya hal yang perlu diketahui pengguna, bukan setiap langkah worker.
const tanda = (pusat) => {
  const { worker, perlu } = ringkasKoordinasi(pusat);
  return JSON.stringify([perlu.map((p) => [p.fitur, p.pr, p.nomor, p.judul]), worker.filter((w) => w.keadaan !== "jalan").map((w) => [w.fitur, w.id, w.keadaan])]);
};

jalankan(async () => {
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  const pusat = pusatKoordinasi(akar, profil);
  if (process.argv[2] === "tunggu") {
    const awal = tanda(pusat);
    let terakhir = Date.now();
    while (adaAktif(pusat) && tanda(pusat) === awal) {
      await new Promise((r) => setTimeout(r, JEDA));
      // Worker yang mati mendadak tidak sempat melapor, jadi keadaannya diperiksa dari sini.
      if (Date.now() - terakhir < PUTAR_SETIAP) continue;
      terakhir = Date.now();
      for (const [fitur, d] of Object.entries(bacaKoordinasi(pusat))) if (d.aktif) putar(pusat, fitur);
    }
    if (!adaAktif(pusat)) return console.log("Mode koordinasi sudah mati, jadi tidak perlu dipantau lagi.");
  }
  if (!adaAktif(pusat)) console.log("Tidak ada fitur yang memakai mode koordinasi.");
  console.log(papanTeks(susunPapan(akar, profil)));
});
