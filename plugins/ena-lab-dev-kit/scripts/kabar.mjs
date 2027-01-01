// Dibaca Claude di sesi koordinator. Tidak mengubah keputusan apa pun.
//   node kabar.mjs                    keadaan semua project
//   node kabar.mjs <project>          rincian satu project: semua fitur, PR, dan temuannya
//   node kabar.mjs <project> <nama>   satu worker atau wawancara: langkah, commit, dan layar terakhirnya
//   node kabar.mjs tunggu             menunggu sampai ada hal baru untuk pengguna, lalu menyebutkan yang baru saja
import fs from "node:fs";
import path from "node:path";
import { tulisUtuh } from "./kemajuan.mjs";
import { Tolak, jalankan } from "./lib.mjs";
import { cocokProyek, daftarProyek, folderIniProyek, kenalkanProyek, rumahDevKit } from "./proyek.mjs";
import { putar } from "./putar.mjs";
import { teksRincian } from "./rincian-worker.mjs";
import { adaYangAktif, kunciKabar, semuaAktif, semuaKabar, teksKabarBaru, teksProyek, teksSemua } from "./semua-proyek.mjs";

const JEDA = Number(process.env.DEV_KIT_JEDA ?? 3000);
const PUTAR_SETIAP = 60000;

// Yang sudah dikabarkan disimpan, supaya perubahan di antara dua pemantau tidak terlewat.
const berkas = () => path.join(rumahDevKit(), "sudah-dikabarkan.json");
function sudahDikabarkan() {
  try {
    return JSON.parse(fs.readFileSync(berkas(), "utf8"));
  } catch {
    return null; // Belum pernah memantau di komputer ini.
  }
}
const catatDikabarkan = () => tulisUtuh(berkas(), JSON.stringify(kunciKabar(semuaKabar())));

jalankan(async () => {
  const akar = folderIniProyek(process.cwd());
  if (akar) kenalkanProyek(akar);
  const [aksi, cari] = process.argv.slice(2);
  if (aksi && aksi !== "tunggu") {
    const p = cocokProyek(aksi);
    if (p.length !== 1) throw new Tolak(`Project ${aksi} ${p.length ? "cocok dengan beberapa project" : "belum dikenal"}. Yang ada:\n${daftarProyek()}`);
    return console.log(cari ? teksRincian(p[0], cari) : teksProyek(p[0]));
  }
  if (aksi === "tunggu") {
    const awal = sudahDikabarkan() ?? kunciKabar(semuaKabar());
    const berubah = () => JSON.stringify(kunciKabar(semuaKabar())) !== JSON.stringify(awal);
    let terakhir = Date.now();
    while (adaYangAktif() && !berubah()) {
      await new Promise((r) => setTimeout(r, JEDA));
      // Worker yang mati mendadak tidak sempat melapor, jadi keadaannya diperiksa dari sini.
      if (Date.now() - terakhir < PUTAR_SETIAP) continue;
      terakhir = Date.now();
      for (const { pusat, fitur } of semuaAktif()) putar(pusat, fitur);
    }
    if (berubah()) console.log(teksKabarBaru(awal));
    catatDikabarkan();
    if (!adaYangAktif()) console.log("Tidak ada worker yang berjalan di project mana pun, jadi tidak perlu dipantau lagi.");
    return;
  }
  if (!adaYangAktif()) console.log("Tidak ada fitur yang memakai mode koordinasi.");
  console.log(teksSemua());
  catatDikabarkan();
});
