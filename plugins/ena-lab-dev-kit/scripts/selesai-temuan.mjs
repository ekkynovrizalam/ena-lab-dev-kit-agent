// Langkah terakhir worker untuk satu temuan: memeriksa, menandai selesai, mengirim branch-nya, dan membuat PR-nya. Penggabungannya selalu oleh pengguna.
import fs from "node:fs";
import path from "node:path";
import { dasarPr, versiTerbaru } from "./alur.mjs";
import { buatPr, tautanBanding } from "./buat-pr.mjs";
import { caraPindah, folderBranch, folderUtama, kutip } from "./folder.mjs";
import { FOLDER_TEMUAN, Tolak, git, gitAtauNull } from "./lib.mjs";
import { branchSekarang, branchUtama } from "./pr-aktif.mjs";
import { isiPrTemuan } from "./siapkan-pr.mjs";
import { folderHasilTemuan, semuaTemuan, tulisTemuan } from "./temuan.mjs";

// Perbaikan untuk branch PR yang masih dikerjakan digabung di komputer ini, karena branch itu belum tentu sudah dikirim.
function caraMenggabungkan(akar, branch, tujuan, keUtama, dikirim) {
  if (!keUtama) {
    const lain = folderBranch(akar, tujuan);
    return lain ? `git -C ${kutip(lain)} merge --no-ff ${branch}` : `cd ${kutip(folderUtama(akar))}\n${caraPindah(akar, tujuan)}\ngit merge --no-ff ${branch}`;
  }
  if (dikirim) return tautanBanding(akar, tujuan, branch) ?? `Buat pull request dari ${branch} ke ${tujuan}`;
  return `cd ${kutip(folderUtama(akar))}\ngit switch ${tujuan}\ngit merge --no-ff ${branch}`;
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
  const keUtama = tujuan === branchUtama(profil);
  const pr = keUtama && adaOrigin(akar) ? buatPr(akar, { branch, tujuan, ...isiPrTemuan({ fitur, t, hasil: folderHasilTemuan(id) }) }) : null;
  return { temuan: true, manusia: true, dijalankan, tujuan, pr, gabung: pr?.url ?? caraMenggabungkan(akar, branch, tujuan, keUtama, adaOrigin(akar)) };
}
