// Menentukan nama dan titik awal branch untuk satu PR. Dipakai bangun di folder yang sedang dibuka, dan paralel di folder baru.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { branchTujuan, caraAmbilUtama, pakaiKumpul, tertinggalDariUtama, versiTerbaru } from "./alur.mjs";
import { caraPindah } from "./folder.mjs";
import { FILE_PERSETUJUAN, FOLDER_FITUR, Tolak, git, gitAtauNull } from "./lib.mjs";
import { branchFitur, branchSerupa } from "./nama-branch.mjs";
import { adaKodeBaru, asalBranchUtama } from "./pr-aktif.mjs";

const adaRef = (akar, r) => gitAtauNull(["rev-parse", "--verify", r], akar) !== null;

export function asalPr(akar, profil, fitur, pr) {
  const induk = branchTujuan(akar, profil, fitur, pr.id);
  const kumpul = pakaiKumpul(akar, fitur);
  // Dokumennya bisa ditulis di branch dengan nama lain. Isinya dijadikan awal branch pengumpul.
  if (kumpul && ![`refs/heads/${induk}`, `refs/remotes/origin/${induk}`].some((r) => adaRef(akar, r))) {
    if (adaKodeBaru(akar, profil)) throw new Tolak(`Branch ${induk} untuk mengumpulkan PR belum ada, dan branch ini sudah berisi kode. Buat dari commit terakhir sebelum kodenya dengan: git branch ${induk} <commit>`);
    git(["branch", "--no-track", induk], akar);
    console.log(`Branch ${induk} dibuat untuk mengumpulkan semua PR fitur ini.`);
  }
  const asal = versiTerbaru(akar, induk);
  const tujuan = branchFitur(akar, profil, fitur, pr.id);
  const lama = branchSerupa(akar, profil, tujuan);
  if (lama) throw new Tolak(`Branch untuk ${pr.id} sudah ada. Pindah dulu dengan: ${caraPindah(akar, lama)}`);
  return { asal, tujuan, induk, kumpul };
}

// PR yang langsung ke branch utama bisa dimulai sebelum dokumennya ada di sana. Titik awalnya branch tempat dokumen itu disetujui,
// asalkan belum berisi kode PR lain dan sudah memuat branch utama yang terbaru.
export function asalBerdokumen(akar, profil, fitur, { asal, kumpul }) {
  const file = `${FOLDER_FITUR}/${fitur}/${FILE_PERSETUJUAN}`;
  if (kumpul || adaRef(akar, `${asal}:${file}`) || !adaRef(akar, `HEAD:${file}`) || adaKodeBaru(akar, profil)) return asal;
  return gitAtauNull(["merge-base", "--is-ancestor", asalBranchUtama(akar, profil), "HEAD"], akar) === null ? asal : git(["rev-parse", "HEAD"], akar).trim();
}

export function wajibAdaDokumen(akar, fitur, pr, asal) {
  if (!adaRef(akar, `${asal}:${FOLDER_FITUR}/${fitur}/${FILE_PERSETUJUAN}`)) {
    throw new Tolak(`${pr.id} perlu branch baru, tetapi dokumen fitur ini belum ada di ${asal}. Gabungkan PR yang sedang berjalan dulu.`);
  }
}

export function kabarTertinggal(akar, profil, fitur, { asal, tujuan, induk, kumpul }) {
  const jumlah = kumpul ? tertinggalDariUtama(akar, profil, asal) : 0;
  if (jumlah) console.log(`PERHATIKAN: ${induk} tertinggal ${jumlah} commit dari branch utama. Sebaiknya diambil sekarang selagi sedikit. Sampaikan perintah ini ke pengguna:\n${caraAmbilUtama(akar, profil, fitur)}\ngit switch ${tujuan}\ngit merge ${induk}`);
}

// Dokumen di branch asal bisa lebih lama daripada yang baru diperiksa.
export function periksaDokumenBaru(akar, fitur) {
  const folder = path.dirname(fileURLToPath(import.meta.url));
  for (const skrip of [["sinkron.mjs", fitur], ["cek-gerbang.mjs", "2", fitur]]) {
    const r = spawnSync(process.execPath, [path.join(folder, skrip[0]), ...skrip.slice(1)], { cwd: akar, encoding: "utf8" });
    if (r.status !== 0) throw new Tolak(`Dokumen di branch ini perlu diperbarui.\n${r.stdout.trim()}`);
    if (skrip[0] === "sinkron.mjs" && r.stdout.trim()) console.log(r.stdout.trim());
  }
}
