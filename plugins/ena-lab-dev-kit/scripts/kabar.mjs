// Dibaca Claude di sesi koordinator. Tidak mengubah keputusan apa pun.
//   node kabar.mjs             keadaan semua project
//   node kabar.mjs <project>   rincian satu project: semua fitur, PR, dan temuannya
//   node kabar.mjs tunggu      menunggu sampai ada yang berubah untuk pengguna, lalu selesai
import { Tolak, jalankan } from "./lib.mjs";
import { cocokProyek, daftarProyek, folderIniProyek, kenalkanProyek } from "./proyek.mjs";
import { putar } from "./putar.mjs";
import { adaYangAktif, semuaAktif, tandaSemua, teksProyek, teksSemua } from "./semua-proyek.mjs";

const JEDA = Number(process.env.DEV_KIT_JEDA ?? 3000);
const PUTAR_SETIAP = 60000;

// Yang dibandingkan hanya hal yang perlu diketahui pengguna, bukan setiap langkah worker.
// Giliran menjawab di wawancara tidak dikabarkan, karena pengguna sedang berada di sesi itu. Yang dikabarkan hanya selesai atau terputus.
const tanda = () => JSON.stringify(tandaSemua().map(({ nama, worker, perlu }) => [nama, perlu.filter((p) => !p.wawancara).map((p) => [p.fitur, p.pr, p.nomor, p.judul]), worker.filter((w) => !["jalan", "menyiapkan", "menunggu"].includes(w.keadaan)).map((w) => [w.fitur, w.id, w.keadaan])]));

jalankan(async () => {
  const akar = folderIniProyek(process.cwd());
  if (akar) kenalkanProyek(akar);
  const [aksi] = process.argv.slice(2);
  if (aksi && aksi !== "tunggu") {
    const p = cocokProyek(aksi);
    if (p.length !== 1) throw new Tolak(`Project ${aksi} ${p.length ? "cocok dengan beberapa project" : "belum dikenal"}. Yang ada:\n${daftarProyek()}`);
    return console.log(teksProyek(p[0]));
  }
  if (aksi === "tunggu") {
    const awal = tanda();
    let terakhir = Date.now();
    while (adaYangAktif() && tanda() === awal) {
      await new Promise((r) => setTimeout(r, JEDA));
      // Worker yang mati mendadak tidak sempat melapor, jadi keadaannya diperiksa dari sini.
      if (Date.now() - terakhir < PUTAR_SETIAP) continue;
      terakhir = Date.now();
      for (const { pusat, fitur } of semuaAktif()) putar(pusat, fitur);
    }
    if (!adaYangAktif()) return console.log("Tidak ada worker yang berjalan di project mana pun, jadi tidak perlu dipantau lagi.");
  }
  if (!adaYangAktif()) console.log("Tidak ada fitur yang memakai mode koordinasi.");
  console.log(teksSemua());
});
