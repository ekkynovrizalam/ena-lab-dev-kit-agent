// Menyalin dokumen fitur yang sudah lolos gerbang 1 dan 2 dari repo induk ke repo ini, lalu meng-commit dokumennya.
// Hanya dijalankan oleh skill sambungkan yang diketik manusia: node sambungkan.mjs <fitur>
import fs from "node:fs";
import path from "node:path";
import { identitas, kirimDokumen, perbaruiTracker, periksaFolder, periksaRepo, sel, semuaFile, siapkanBranch, simpanDokumen } from "./dokumen.mjs";
import {
  FILE_PERSETUJUAN, FILE_SUMBER, FOLDER_FITUR, TANPA_FILE_SISTEM, Tolak, akarRepo, bacaJson, bacaPersetujuan, git, jalankan,
  periksaNamaFitur, statusGerbang, wajibProfil,
} from "./lib.mjs";
import { repoTerkait } from "./pasangan.mjs";

// Hasil uji dan review milik masing-masing repo, jadi tidak ikut disalin.
const MILIK_REPO = new Set([FILE_PERSETUJUAN, FILE_SUMBER, "hasil-uji.md", "hasil-review.md"]);

jalankan(() => {
  const [fitur, ...lebih] = process.argv.slice(2);
  if (!fitur || lebih.length) throw new Tolak("Tulis nama fiturnya, misalnya: /ena-lab-dev-kit:sambungkan pengingat-tugas");
  periksaNamaFitur(fitur);
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  const induk = repoTerkait(akar, profil).find((r) => r.induk);
  if (!induk) throw new Tolak("Repo ini belum punya repo induk di repoTerkait pada profil. Bila ini repo induknya, jalankan perintah ini di repo pasangannya.");
  if (!induk.ada) throw new Tolak(`Repo induk ${induk.nama} tidak ditemukan di ${induk.jalur}. Atur letaknya di .claude/dev-kit.local.json.`);

  const asal = path.join(induk.jalur, FOLDER_FITUR, fitur);
  const branchInduk = git(["branch", "--show-current"], induk.jalur).trim();
  if (!fs.existsSync(asal)) throw new Tolak(`Fitur ${fitur} tidak ada di ${induk.nama} pada branch ${branchInduk}. Pindahkan repo itu ke branch yang memuat dokumennya.`);
  for (const g of [1, 2]) {
    const s = statusGerbang(induk.jalur, fitur, g);
    if (!s.ok) throw new Tolak(`Di ${induk.nama}: ${s.alasan}`);
  }
  if (git(["status", "--porcelain", "--", `${FOLDER_FITUR}/${fitur}`, ...TANPA_FILE_SISTEM], induk.jalur).trim()) {
    throw new Tolak(`Dokumen fitur di ${induk.nama} punya perubahan yang belum disetujui atau di-commit.`);
  }
  periksaFolder(asal);

  const { oleh } = identitas(akar);
  periksaRepo(akar, fitur);
  const folder = path.join(akar, FOLDER_FITUR, fitur);
  const fileSumber = path.join(folder, FILE_SUMBER);
  if (fs.existsSync(folder) && !fs.existsSync(fileSumber)) {
    throw new Tolak(`Fitur ${fitur} sudah ada di repo ini dan dikerjakan terpisah. Pakai nama lain, atau pindahkan dokumen lamanya dulu.`);
  }
  if (fs.existsSync(folder)) periksaFolder(folder);

  const dokumen = semuaFile(asal).map((f) => path.relative(asal, f).split(path.sep).join("/")).filter((f) => !MILIK_REPO.has(f));
  const lama = fs.existsSync(fileSumber) ? bacaJson(fileSumber).dokumen ?? [] : [];
  const diInduk = bacaPersetujuan(induk.jalur, fitur).gerbang;
  const diSini = bacaPersetujuan(akar, fitur).gerbang;
  const sama = JSON.stringify([diInduk[1], diInduk[2]]) === JSON.stringify([diSini[1], diSini[2]]);
  const gerbang = { 1: diInduk[1], 2: diInduk[2], ...(sama && diSini[3] ? { 3: diSini[3] } : {}) };
  const status = Object.fromEntries([1, 2].map((g) => [g, `Disetujui ${sel(diInduk[g].oleh)}, ${diInduk[g].pada.slice(0, 10)} (di ${sel(induk.nama)})`]));
  if (!sama && diSini[3]) status[3] = "Perlu disetujui ulang";

  const branch = siapkanBranch(akar, profil, fitur);
  const pesan = [`docs(${fitur}): sambungkan dokumen dari ${induk.nama}`, `Disambungkan-oleh: ${oleh}`];
  const berubah = simpanDokumen(akar, fitur, pesan, (_, tracker) => {
    for (const f of lama) {
      const file = path.resolve(folder, f);
      if (!dokumen.includes(f) && !MILIK_REPO.has(f) && file.startsWith(folder + path.sep)) fs.rmSync(file, { force: true });
    }
    for (const f of dokumen) {
      fs.mkdirSync(path.dirname(path.join(folder, f)), { recursive: true });
      fs.copyFileSync(path.join(asal, f), path.join(folder, f));
    }
    fs.writeFileSync(path.join(folder, FILE_PERSETUJUAN), `${JSON.stringify({ gerbang }, null, 2)}\n`);
    fs.writeFileSync(fileSumber, `${JSON.stringify({ induk: induk.nama, dokumen }, null, 2)}\n`);
    perbaruiTracker(tracker, fitur, oleh, status);
  });
  if (!berubah) {
    console.log(`BERHASIL: Dokumen ${fitur} di sini sudah sama dengan ${induk.nama}.`);
    return;
  }
  console.log(`BERHASIL: ${dokumen.join(", ")} disalin dari ${induk.nama}. Gerbang 1 dan 2 berlaku di sini.`);
  if (status[3]) console.log("Gerbang 3 di repo ini perlu disetujui ulang.");
  console.log(`Commit dokumen: ${git(["rev-parse", "--short", "HEAD"], akar).trim()} di branch ${branch}`);
  kirimDokumen(akar, profil, branch);
});
