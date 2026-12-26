// Mengambil dokumen dari project inti secara otomatis bila repo ini belum punya, atau versinya sudah ketinggalan.
// Dipanggil jalankan-perintah.mjs dan cek-urutan.mjs: node sinkron.mjs <fitur>
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FILE_SUMBER, FOLDER_FITUR, Tolak, akarRepo, jalankan, lingkupFitur, periksaNamaFitur, wajibProfil } from "./lib.mjs";
import { bedaDenganInduk, repoTerkait } from "./pasangan.mjs";

jalankan(() => {
  const fitur = periksaNamaFitur(process.argv[2]);
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  const induk = repoTerkait(akar, profil).find((r) => r.induk);
  if (!induk) return;
  const folder = path.join(akar, FOLDER_FITUR, fitur);
  const sudahAda = fs.existsSync(folder);
  // Fitur yang hanya milik repo ini tidak disentuh.
  if (sudahAda && !fs.existsSync(path.join(folder, FILE_SUMBER))) return;
  if (!induk.ada) {
    if (sudahAda) return;
    throw new Tolak(`Fitur ${fitur} belum ada di sini, dan project inti ${induk.nama} tidak ditemukan di ${induk.jalur}. Atur letaknya di .claude/dev-kit.local.json.`);
  }
  if (sudahAda && !bedaDenganInduk(akar, profil, fitur)) return;
  if (!sudahAda && fs.existsSync(path.join(induk.jalur, FOLDER_FITUR, fitur)) && lingkupFitur(induk.jalur, fitur) !== "bersama") {
    throw new Tolak(`Fitur ${fitur} hanya dikerjakan di ${induk.nama}, karena lingkupnya terpisah.`);
  }
  const r = spawnSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), "sambungkan.mjs"), fitur], { cwd: akar, encoding: "utf8" });
  console.log(`${r.stdout}${r.stderr}`.trim());
  if (r.status !== 0) process.exit(1);
});
