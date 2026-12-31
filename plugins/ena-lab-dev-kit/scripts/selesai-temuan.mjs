// Langkah terakhir worker untuk satu temuan: memeriksa, menandai selesai, dan mengirim branch-nya. Penggabungannya selalu oleh pengguna.
import fs from "node:fs";
import path from "node:path";
import { dasarPr, versiTerbaru } from "./alur.mjs";
import { caraPindah, folderBranch, folderUtama, kutip } from "./folder.mjs";
import { FOLDER_TEMUAN, Tolak, git, gitAtauNull } from "./lib.mjs";
import { branchSekarang } from "./pr-aktif.mjs";
import { folderHasilTemuan, semuaTemuan, tulisTemuan } from "./temuan.mjs";

function caraMenggabungkan(akar, t, branch, tujuan, dikirim) {
  if (t.sifat === "wajib" && t.asal === "branch-ini") {
    const lain = folderBranch(akar, tujuan);
    return lain ? `git -C ${kutip(lain)} merge --no-ff ${branch}` : `cd ${kutip(folderUtama(akar))}\n${caraPindah(akar, tujuan)}\ngit merge --no-ff ${branch}`;
  }
  const repo = gitAtauNull(["remote", "get-url", "origin"], akar)?.match(/github\.com[^:/]*[:/]([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/)?.[1];
  if (dikirim && repo) return `https://github.com/${repo}/compare/${encodeURI(tujuan)}...${encodeURI(branch)}?expand=1`;
  return dikirim ? `Buat pull request dari ${branch} ke ${tujuan}` : `cd ${kutip(folderUtama(akar))}\ngit switch ${tujuan}\ngit merge --no-ff ${branch}`;
}

// langkah: pemeriksaan yang sama dengan PR biasa, dikirim dari gabung-bagian.mjs.
export function selesaikanTemuan(akar, profil, { fitur, id, data }, { satukan, periksa, periksaHasil, jalankanPemeriksa, kirim, adaOrigin }) {
  const branch = branchSekarang(akar);
  const { beres, ...t } = semuaTemuan(akar, profil).daftar.find((x) => x.id === id) ?? {};
  if (!t.id) throw new Tolak(`Catatan ${id} tidak ditemukan.`);
  const { tujuan } = dasarPr(akar, profil, fitur);
  satukan(versiTerbaru(akar, tujuan), tujuan);
  periksa();
  periksaHasil(path.join(akar, FOLDER_TEMUAN), `${path.basename(folderHasilTemuan(id))}/`, data.tanya.filter((q) => q.pr === id));
  const dijalankan = jalankanPemeriksa(akar, profil);
  if (t.status !== "selesai") tulisTemuan(akar, { ...t, status: "selesai" });
  git(["add", "--", FOLDER_TEMUAN], akar);
  if (gitAtauNull(["diff", "--cached", "--quiet"], akar) === null) git(["commit", "-m", `docs(${fitur}): hasil perbaikan ${id}`], akar);
  if (adaOrigin(akar)) kirim(akar, branch, branch);
  return { temuan: true, manusia: true, dijalankan, tujuan, gabung: caraMenggabungkan(akar, t, branch, tujuan, adaOrigin(akar)) };
}
