// Menyimpan perubahan fitur ke satu file, supaya agent review yang hanya bisa membaca dapat memeriksanya.
// Pemakaian: node siapkan-diff.mjs <fitur>
import fs from "node:fs";
import path from "node:path";
import { TANPA_FILE_SISTEM, Tolak, akarRepo, berkasDokumen, filePerubahan, git, jalankan, periksaNamaFitur, wajibProfil } from "./lib.mjs";
import { dasarPr } from "./alur.mjs";
import { caraKeluarkan, daftarFiturLain, dokumenFiturLain } from "./fitur-lain.mjs";
import { jelaskan, periksaPerubahan } from "./ukuran.mjs";

jalankan(() => {
  const fitur = periksaNamaFitur(process.argv[2]);
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  const { dasar, tujuan: utama } = dasarPr(akar, profil, fitur) ?? {};
  if (!dasar) throw new Tolak("Branch tujuan PR ini tidak ditemukan. Periksa branchUtama di profil.");
  const berubah = filePerubahan(akar, dasar).filter((f) => !berkasDokumen(f));
  if (!berubah.length) throw new Tolak(`Belum ada perubahan kode dibanding ${utama}.`);
  const terlacak = new Set(git(["ls-files", "-z"], akar).split("\0"));
  const baru = berubah.filter((f) => !terlacak.has(f) && fs.existsSync(path.join(akar, f)));
  const folder = path.resolve(akar, git(["rev-parse", "--git-dir"], akar).trim(), "dev-kit");
  fs.mkdirSync(folder, { recursive: true });
  const file = path.join(folder, `diff-${fitur}.patch`);
  fs.writeFileSync(file, git(["diff", "--no-ext-diff", "--no-color", dasar, "--"], akar));
  const belum = git(["status", "--porcelain", "--", ".", ...TANPA_FILE_SISTEM], akar).split("\n").filter((b) => b && !berkasDokumen(b.slice(3)));
  console.log(`File diff: ${file}`);
  console.log(`Dibanding: ${utama} (${dasar.slice(0, 10)})`);
  console.log(`File berubah (${berubah.length}):\n${berubah.map((f) => `- ${f}`).join("\n")}`);
  if (baru.length) console.log(`File baru yang belum masuk diff, baca langsung:\n${baru.map((f) => `- ${f}`).join("\n")}`);
  const besar = periksaPerubahan(akar, profil, dasar, berubah);
  console.log(besar.length ? `File terlalu besar, menahan gerbang 3:\n${besar.map((b) => `- ${jelaskan(b)}`).join("\n")}` : "Ukuran file sesuai aturan.");
  const lain = dokumenFiturLain(akar, dasar, fitur);
  if (lain.size) console.log(`DOKUMEN FITUR LAIN ikut di branch ini, menahan gerbang 3 sampai dikeluarkan atau disertakan dengan sengaja:\n${daftarFiturLain(lain)}\nUntuk mengeluarkannya, manusia menjalankan:\n${caraKeluarkan(lain, dasar, fitur)}`);
  console.log(belum.length ? "Kode belum di-commit semua. Manusia perlu commit sebelum gerbang 3." : "Semua kode sudah di-commit.");
});
