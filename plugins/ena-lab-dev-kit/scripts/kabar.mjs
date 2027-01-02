// Dibaca Claude di sesi koordinator. Tidak mengubah keputusan apa pun.
//   node kabar.mjs                    yang baru sejak terakhir ditanya, lalu keadaan semua project
//   node kabar.mjs <project>          rincian satu project: semua fitur, PR, dan temuannya
//   node kabar.mjs <project> <nama>   satu worker atau wawancara: langkah, commit, dan layar terakhirnya
// Tidak ada pemantauan berkala: worker melapor sendiri, dan skrip ini dijalankan hanya saat pengguna bertanya.
import fs from "node:fs";
import path from "node:path";
import { tulisUtuh } from "./kemajuan.mjs";
import { Tolak, bacaProfil, jalankan } from "./lib.mjs";
import { susunPapan } from "./papan.mjs";
import { cocokProyek, daftarProyek, folderIniProyek, kenalkanProyek, rumahDevKit, semuaProyek } from "./proyek.mjs";
import { putar } from "./putar.mjs";
import { teksRincian } from "./rincian-worker.mjs";
import { kunciKabar, semuaAktif, semuaKabar, teksKabarBaru, teksProyek, teksSemua } from "./semua-proyek.mjs";
import { tulisPapan } from "./tulis-papan.mjs";

// Yang sudah dikabarkan disimpan, supaya pengguna yang kehilangan jejak langsung melihat apa yang berubah.
const berkas = () => path.join(rumahDevKit(), "sudah-dikabarkan.json");
function sudahDikabarkan() {
  try {
    return JSON.parse(fs.readFileSync(berkas(), "utf8"));
  } catch {
    return null; // Belum pernah ditanya di komputer ini.
  }
}
const catatDikabarkan = () => tulisUtuh(berkas(), JSON.stringify(kunciKabar(semuaKabar())));

jalankan(async () => {
  const akar = folderIniProyek(process.cwd());
  if (akar) kenalkanProyek(akar);
  const [aksi, cari] = process.argv.slice(2);
  if (aksi === "tunggu") throw new Tolak("Om Koor tidak lagi memantau worker. Worker melapor sendiri dan papannya diperbarui otomatis. Jalankan kabar.mjs tanpa isian saat pengguna bertanya.");
  // Worker yang mati mendadak tidak sempat melapor, jadi dilanjutkan dari sini. Papannya ikut ditulis ulang.
  const dilanjutkan = semuaAktif().flatMap(({ pusat, fitur }) => putar(pusat, fitur));
  for (const { pusat } of semuaProyek()) tulisPapan(susunPapan(pusat, bacaProfil(pusat)));
  if (dilanjutkan.length) console.log(`BARU DIJALANKAN\n${dilanjutkan.join("\n")}\n`);
  if (aksi) {
    const p = cocokProyek(aksi);
    if (p.length !== 1) throw new Tolak(`Project ${aksi} ${p.length ? "cocok dengan beberapa project" : "belum dikenal"}. Yang ada:\n${daftarProyek()}`);
    return console.log(cari ? teksRincian(p[0], cari) : teksProyek(p[0]));
  }
  const lama = sudahDikabarkan(), baru = lama && teksKabarBaru(lama);
  if (baru) console.log(`YANG BARU SEJAK TERAKHIR DITANYA\n${baru}\n`);
  console.log(`KEADAAN SEKARANG\n${teksSemua()}`);
  catatDikabarkan();
});
