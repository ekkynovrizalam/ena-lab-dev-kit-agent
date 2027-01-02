// Menyiapkan folder untuk menyusun kebutuhan sampai rencana satu fitur, di branch fitur itu sejak awal.
// Dengan begitu persetujuan dan perpindahan branch satu fitur tidak mengubah folder yang dipakai pekerjaan lain.
import fs from "node:fs";
import path from "node:path";
import { tertinggalDariUtama, versiTerbaru } from "./alur.mjs";
import { daftarFolder, fileFolderWawancara, folderUtama, folderWawancara, pegangKunci } from "./folder.mjs";
import { tulisUtuh } from "./kemajuan.mjs";
import { FOLDER_FITUR, git, gitAtauNull } from "./lib.mjs";
import { branchFitur, branchSerupa } from "./nama-branch.mjs";
import { branchUtama } from "./pr-aktif.mjs";

const adaRef = (akar, r) => gitAtauNull(["rev-parse", "--verify", "--quiet", r], akar) !== null;

// akar: folder tempat dokumennya ditemukan, atau folder repo untuk fitur baru. Mengembalikan { jalur, kabar }.
export function folderUntukWawancara(akar, profil, fitur) {
  const letak = `${FOLDER_FITUR}/${fitur}`;
  // Draf yang belum di-commit hanya ada di folder itu, jadi diselesaikan di sana.
  if (fs.existsSync(path.join(akar, letak)) && git(["status", "--porcelain", "--", letak], akar).trim()) return { jalur: akar, kabar: null };
  const buka = pegangKunci(akar, "urutan");
  try {
    const tujuan = branchFitur(akar, profil, fitur);
    const lokal = branchSerupa(akar, profil, tujuan);
    const server = !lokal && adaRef(akar, `refs/remotes/origin/${tujuan}`);
    // Git tidak bisa membuka satu branch di dua folder.
    const terbuka = lokal && daftarFolder(akar).find((f) => f.branch === lokal);
    if (terbuka) return { jalur: terbuka.jalur, kabar: null };
    const utama = versiTerbaru(akar, branchUtama(profil));
    // Dokumen yang hanya ada di branch lain tidak ditinggalkan.
    if (!lokal && !server && adaRef(akar, `HEAD:${letak}`) && !adaRef(akar, `${utama}:${letak}`)) return { jalur: akar, kabar: null };
    const dasar = `${folderUtama(akar)}-rencana-${fitur}`;
    let jalur = dasar;
    for (let n = 2; fs.existsSync(jalur); n++) jalur = `${dasar}-${n}`;
    gitAtauNull(["worktree", "prune"], akar);
    git(["worktree", "add", "--quiet", ...(lokal ? [jalur, lokal] : ["--no-track", "-b", tujuan, jalur, server ? `origin/${tujuan}` : utama])], akar);
    tulisUtuh(fileFolderWawancara(akar), JSON.stringify([...folderWawancara(akar).map((f) => ({ jalur: f.jalur, fitur: f.fitur })), { jalur, fitur }]));
    // Branch lama yang sudah digabung disusulkan ke branch utama. Yang punya isi sendiri dibiarkan, karena menggabungkannya keputusan pengguna.
    if (lokal) gitAtauNull(["merge", "--quiet", "--ff-only", utama], jalur);
    const jumlah = lokal || server ? tertinggalDariUtama(jalur, profil, "HEAD") : 0;
    return { jalur, kabar: jumlah ? `PERHATIKAN: branch ${lokal || tujuan} tertinggal ${jumlah} commit dari ${branchUtama(profil)}, jadi dokumen fitur lain di folder itu bisa lebih lama.` : null };
  } finally {
    buka();
  }
}
