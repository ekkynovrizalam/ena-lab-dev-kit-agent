// Memastikan dokumen fitur hanya ditulis di satu repo: node cek-sumber.mjs <perintah> <fitur>
// Dipanggil sebelum kebutuhan, analisis, dan rencana, supaya fitur yang sama tidak dibuat dua kali.
import fs from "node:fs";
import path from "node:path";
import { FILE_SUMBER, FOLDER_FITUR, Tolak, akarRepo, bacaProfil, jalankan } from "./lib.mjs";
import { caraPindah } from "./folder.mjs";
import { repoTerkait } from "./pasangan.mjs";
import { adaFitur, branchMemuat } from "./sumber.mjs";

jalankan(() => {
  const [perintah, fitur = ""] = process.argv.slice(2);
  const akar = akarRepo();
  const profil = bacaProfil(akar);
  if (!profil) return;
  const terkait = repoTerkait(akar, profil).filter((r) => r.ada);
  const inti = terkait.find((r) => r.induk);
  const namaBenar = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(fitur);
  const folder = path.join(akar, FOLDER_FITUR, fitur);
  const diSini = namaBenar && fs.existsSync(folder);
  const salinan = diSini && fs.existsSync(path.join(folder, FILE_SUMBER));

  if (namaBenar && inti && (salinan || (!diSini && adaFitur(inti.jalur, fitur)))) {
    throw new Tolak(`Dokumen ${fitur} hanya ditulis di project inti ${inti.nama}, dan kamu sedang di ${profil.nama}. Tidak ada yang diubah.\nBuka Claude di folder ${inti.jalur}, lalu ketik: /ena-lab-dev-kit:${perintah} ${fitur}`);
  }
  if (namaBenar && !diSini) {
    const branch = branchMemuat(akar, fitur);
    if (branch) throw new Tolak(`Dokumen ${fitur} sudah ada di branch ${branch}, sedangkan kamu di branch lain. Supaya tidak dibuat dua kali, pindah dulu dengan: ${caraPindah(akar, branch)}`);
    const lain = terkait.find((r) => !r.induk && adaFitur(r.jalur, fitur));
    if (lain) throw new Tolak(`Fitur ${fitur} sudah dikerjakan terpisah di ${lain.nama}. Lanjutkan di folder ${lain.jalur}, atau pakai nama lain di sini.`);
  }
  if (inti && diSini && adaFitur(inti.jalur, fitur)) {
    console.log(`PERHATIKAN: fitur ${fitur} ada di ${profil.nama} dan juga di ${inti.nama}, dan keduanya tidak terhubung. Sampaikan ke pengguna sebelum menulis apa pun, lalu tanyakan mana yang dipakai.`);
  }
  console.log(inti
    ? `Kamu di ${profil.nama}. Dokumen fitur bersama ditulis di project inti ${inti.nama}, folder ${inti.jalur}. Di sini hanya fitur yang terpisah.`
    : `Kamu di ${profil.nama}${terkait.length ? ", project inti tempat dokumen fitur bersama ditulis" : ""}.`);
});
