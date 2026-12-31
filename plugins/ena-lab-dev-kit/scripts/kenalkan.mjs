// Memberi tahu repo pasangan bahwa repo ini project intinya, supaya letaknya tidak ditanyakan lagi di sana.
// Ditulis ke .claude/dev-kit.local.json di pasangan, yang tidak ikut di-commit. Dijalankan di akhir siapkan: node kenalkan.mjs
import fs from "node:fs";
import path from "node:path";
import { abaikanDiGit, akarRepo, bacaJson, bacaProfil, jalankan, jalurNyata, wajibProfil } from "./lib.mjs";
import { folderUtama, samaRepo } from "./folder.mjs";
import { FILE_LOKAL, repoTerkait } from "./pasangan.mjs";

jalankan(() => {
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  const pasangan = repoTerkait(akar, profil);
  const inti = pasangan.find((r) => r.induk);
  if (inti) {
    console.log(`Project inti repo ini: ${inti.nama}. Dokumen fitur diambil otomatis dari sana.`);
    return;
  }
  for (const r of pasangan) {
    if (!r.ada) {
      console.log(`${r.nama}: folder ${r.jalur} tidak ditemukan atau bukan repo Git, jadi belum dikenalkan.`);
      continue;
    }
    const lain = repoTerkait(r.jalur, bacaProfil(r.jalur)).find((x) => x.induk);
    if (lain) {
      const sama = lain.ada && samaRepo(lain.jalur, akar);
      console.log(sama ? `${r.nama}: sudah merujuk ke repo ini.` : `${r.nama}: sudah punya project inti lain, yaitu ${lain.nama}. Tidak diubah.`);
      continue;
    }
    const file = path.join(r.jalur, FILE_LOKAL);
    const isi = fs.existsSync(file) ? bacaJson(file) : {};
    const jalur = path.relative(jalurNyata(r.jalur), jalurNyata(folderUtama(akar))).split(path.sep).join("/");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify({ ...isi, induk: { nama: profil.nama, jalur } }, null, 2)}\n`);
    abaikanDiGit(r.jalur, `/${FILE_LOKAL}`);
    console.log(`${r.nama}: sekarang merujuk ke repo ini sebagai project inti.${bacaProfil(r.jalur) ? "" : " Repo itu belum punya profil, jadi siapkan perlu dijalankan sekali di sana."}`);
  }
});
