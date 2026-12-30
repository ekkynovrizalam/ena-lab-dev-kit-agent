// Satu aturan nama branch untuk semua repo, huruf kecil dengan tanda hubung:
//   <awalan>/<fitur>          kebutuhan sampai rencana
//   <awalan>/<fitur>-<pr>     pekerjaan satu PR
//   fix/<fitur>-<temuan>      temuan wajib, dicabangkan dari branch fitur
//   fix/<temuan>              masalah lama, dicabangkan dari branch utama
import { bacaProfil, gitAtauNull } from "./lib.mjs";
import { repoTerkait } from "./pasangan.mjs";

const AWALAN_BAWAAN = "feat";
// Ejaan lain yang pernah dipakai. Branch lama tetap dikenali, tetapi tidak dibuat lagi.
export const AWALAN_FITUR = ["feat", "feature", "features", "fitur"];

// Project inti yang menentukan, supaya repo pasangan tidak punya aturan sendiri.
export function awalanBranch(akar, profil) {
  const inti = repoTerkait(akar, profil).find((r) => r.induk && r.ada);
  return (inti && bacaProfil(inti.jalur)?.awalanBranch) || profil?.awalanBranch || AWALAN_BAWAAN;
}

export const branchTemuan = (id, fitur) => `fix/${fitur ? `${fitur}-` : ""}${id.toLowerCase()}`;

const TIPE_LAIN = ["fix", "hotfix", "chore", "docs", "refactor", "test", "perf", "build", "ci", "release"];

// Mengembalikan alasan bila nama branch baru tidak mengikuti aturan, atau null.
export function salahNamaBranch(akar, profil, baru) {
  const awalan = awalanBranch(akar, profil);
  const [depan, ...sisa] = baru.split("/");
  if (sisa.length === 1 && [awalan, ...TIPE_LAIN].includes(depan) && /^[a-z0-9]+([.-][a-z0-9]+)*$/.test(sisa[0])) return null;
  return `Nama branch "${baru}" tidak mengikuti aturan project: ${awalan}/<fitur>, ${awalan}/<fitur>-<pr>, atau fix/<temuan>, semuanya huruf kecil dengan tanda hubung. Untuk pekerjaan fitur dan temuan, branch-nya dibuat dev-kit saat pengguna mengetik /ena-lab-dev-kit:bangun.`;
}

const semuaAwalan = (awalan) => [...new Set([awalan, ...AWALAN_FITUR])];

export function branchFitur(akar, profil, fitur, pr) {
  return `${awalanBranch(akar, profil)}/${fitur}${pr ? `-${pr.toLowerCase()}` : ""}`;
}

export function branchMilikFitur(akar, profil, branch, fitur) {
  return [...semuaAwalan(awalanBranch(akar, profil)), "fix"].some((a) => branch === `${a}/${fitur}` || branch.startsWith(`${a}/${fitur}-`));
}

// Branch yang sudah ada untuk nama ini, walaupun awalannya memakai ejaan lama.
export function branchSerupa(akar, profil, tujuan) {
  const ekor = tujuan.slice(tujuan.indexOf("/") + 1);
  return [tujuan, ...semuaAwalan(awalanBranch(akar, profil)).map((a) => `${a}/${ekor}`)]
    .find((b) => gitAtauNull(["rev-parse", "--verify", `refs/heads/${b}`], akar) !== null) ?? null;
}
