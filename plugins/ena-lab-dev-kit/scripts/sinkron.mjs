// Mengambil dokumen dari project inti secara otomatis bila repo ini belum punya, atau versinya sudah ketinggalan.
// Dipanggil jalankan-perintah.mjs dan cek-urutan.mjs: node sinkron.mjs <fitur>
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FILE_SUMBER, FOLDER_FITUR, Tolak, akarRepo, jalankan, lingkupDariTeks, periksaNamaFitur, wajibProfil } from "./lib.mjs";
import { bedaDenganInduk, repoTerkait } from "./pasangan.mjs";
import { temuanBranchIni } from "./cabang-temuan.mjs";
import { ambilTerbaru } from "./pr-aktif.mjs";
import { dokumenResmi, sedangDirevisi, versiResmi } from "./sumber.mjs";

const bacaKebutuhan = (letak, fitur) => {
  const file = path.join(letak, FOLDER_FITUR, fitur, "kebutuhan.md");
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
};

jalankan(async () => {
  const fitur = periksaNamaFitur(process.argv[2]);
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  const induk = repoTerkait(akar, profil).find((r) => r.induk);
  // Branch perbaikan temuan tidak membawa dokumen fitur.
  if (!induk || temuanBranchIni(akar, fitur)) return;
  const folder = path.join(akar, FOLDER_FITUR, fitur);
  const sudahAda = fs.existsSync(folder);
  // Fitur yang hanya milik repo ini tidak disentuh.
  if (sudahAda && !fs.existsSync(path.join(folder, FILE_SUMBER))) return;
  if (!induk.ada) {
    if (sudahAda) return;
    throw new Tolak(`Fitur ${fitur} belum ada di sini, dan project inti ${induk.nama} tidak ditemukan di ${induk.jalur}. Atur letaknya di .claude/dev-kit.local.json.`);
  }
  // Rekan bisa sudah mengirim persetujuan yang lebih baru daripada yang ada di komputer ini.
  await ambilTerbaru(new Map([[induk.nama, induk.jalur]]));
  const resmi = versiResmi(induk.jalur, fitur);
  if (sudahAda && !bedaDenganInduk(akar, profil, fitur)) {
    const revisi = resmi ? sedangDirevisi(induk.jalur, fitur, resmi) : [];
    if (revisi.length) console.log(`PERHATIKAN: ${revisi.join(", ")} sedang direvisi di ${induk.nama} dan belum disetujui. Di sini tetap dipakai versi yang disetujui ${resmi.pada.slice(0, 10)}. Sampaikan ke pengguna sekali.`);
    return;
  }
  const kebutuhan = !sudahAda && (resmi ? dokumenResmi(induk.jalur, fitur, resmi).get("kebutuhan.md")?.toString("utf8") : bacaKebutuhan(induk.jalur, fitur));
  if (kebutuhan && lingkupDariTeks(kebutuhan) !== "bersama") {
    throw new Tolak(`Fitur ${fitur} hanya dikerjakan di ${induk.nama}, karena lingkupnya terpisah.`);
  }
  const r = spawnSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), "sambungkan.mjs"), fitur], { cwd: akar, encoding: "utf8" });
  console.log(`${r.stdout}${r.stderr}`.trim());
  if (r.status !== 0) process.exit(1);
});
