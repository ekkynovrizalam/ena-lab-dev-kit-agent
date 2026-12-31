// Dua cara menggabungkan PR sebuah fitur, dicatat sekali di persetujuan.json saat gerbang 2:
//   langsung  setiap PR digabung ke branch utama. Dipakai fitur satu PR per repo, dan fitur yang disetujui sebelum cara kumpul ada.
//   kumpul    PR kecil digabung ke branch pengumpul <awalan>/<fitur>, lalu satu PR akhir membawanya ke branch utama.
import fs from "node:fs";
import path from "node:path";
import { caraPindah } from "./folder.mjs";
import { FOLDER_TEMUAN, bacaPersetujuan, bacaProfil, globKeRegex, gitAtauNull } from "./lib.mjs";
import { branchFitur, branchSerupa } from "./nama-branch.mjs";
import { bacaAktif, branchSekarang, branchUtama, fiturTercatat } from "./pr-aktif.mjs";

export const KUMPUL = "kumpul";
const adaRef = (akar, r) => gitAtauNull(["rev-parse", "--verify", "--quiet", r], akar) !== null;
export const pakaiKumpul = (akar, fitur) => bacaPersetujuan(akar, fitur).alur === KUMPUL;
export const adalahAkhir = (id) => /-AKHIR$/.test(id ?? "");
const idAkhir = (daftar) => `${daftar[0].id.replace(/-\d+$/, "")}-AKHIR`;

// Repo yang harus masuk branch utama lebih dulu, menurut prasyarat antar-PR.
function tungguRepo(urutan) {
  const repo = new Map(urutan.map((p) => [p.id, p.repo]));
  const hasil = new Map([...new Set(repo.values())].map((r) => [r, new Set()]));
  for (const p of urutan) for (const d of [...p.mulai, ...p.gabung]) if (repo.has(d) && repo.get(d) !== p.repo) hasil.get(p.repo).add(repo.get(d));
  return hasil;
}

// Bila dua repo saling menunggu, isinya harus masuk branch utama bergantian, jadi tidak bisa dikumpulkan.
function salingMenunggu(tunggu) {
  const capai = (dari, tujuan, lewat = new Set()) => [...tunggu.get(dari)].some((r) => r === tujuan || (!lewat.has(r) && capai(r, tujuan, lewat.add(r))));
  return [...tunggu.keys()].some((r) => capai(r, r));
}

// Mengembalikan { kumpul, alasan } untuk rencana yang baru pertama kali disetujui.
export function pilihAlur(urutan) {
  const tunggu = tungguRepo(urutan);
  if (urutan.length <= tunggu.size) return { kumpul: false, alasan: "" };
  if (salingMenunggu(tunggu)) return { kumpul: false, alasan: "PR di fitur ini digabung langsung ke branch utama, karena repo-reponya saling menunggu dan harus masuk bergantian." };
  return { kumpul: true, alasan: "PR kecil di fitur ini dikumpulkan di branch fitur. Setelah semuanya jadi, satu PR akhir membawanya ke branch utama." };
}

// PR akhir setiap repo ditambahkan ke daftar, supaya urutan, papan, dan gerbang 3 memperlakukannya seperti PR lain.
export function tambahAkhir(urutan) {
  const tunggu = tungguRepo(urutan);
  const milik = (r) => urutan.filter((p) => p.repo === r);
  return [...urutan, ...[...tunggu].map(([repo, lain]) => ({
    id: idAkhir(milik(repo)), repo, isi: "Gabungan semua bagian ke branch utama", kriteria: "", akhir: true,
    mulai: milik(repo).map((p) => p.id), gabung: [...lain].map((r) => idAkhir(milik(r))),
  }))];
}

// Nama branch pengumpul di sebuah repo, termasuk bila awalannya masih memakai ejaan lama.
export function branchPengumpul(akar, fitur) {
  const profil = bacaProfil(akar);
  const nama = branchFitur(akar, profil, fitur);
  return branchSerupa(akar, profil, nama) ?? nama;
}

export const refPengumpul = (akar, fitur) => {
  const b = branchPengumpul(akar, fitur);
  return [b, `origin/${b}`];
};

// Branch tujuan PR: branch pengumpul untuk PR kecil, branch utama untuk PR akhir dan cara langsung.
export function branchTujuan(akar, profil, fitur, id) {
  return fitur && pakaiKumpul(akar, fitur) && !adalahAkhir(id) ? branchPengumpul(akar, fitur) : branchUtama(profil);
}

// Versi branch yang paling baru: milik server, kecuali yang lokal sudah memuatnya.
export function versiTerbaru(akar, branch) {
  if (!adaRef(akar, `refs/remotes/origin/${branch}`)) return branch;
  const lokalLebihBaru = adaRef(akar, `refs/heads/${branch}`) && gitAtauNull(["merge-base", "--is-ancestor", `origin/${branch}`, branch], akar) !== null;
  return lokalLebihBaru ? branch : `origin/${branch}`;
}

// Fitur dan PR yang tercatat untuk branch yang sedang dibuka.
export function pekerjaanBranchIni(akar) {
  const branch = branchSekarang(akar);
  if (!branch) return { fitur: null, id: null };
  for (const fitur of fiturTercatat(akar)) {
    const id = bacaAktif(akar, fitur)[branch];
    if (id) return { fitur, id };
  }
  return { fitur: null, id: null };
}

// Temuan kembali ke branch tempat ia ditemukan, atau ke branch utama bila masalahnya memang sudah ada di sana.
function tujuanTemuan(akar, id) {
  const file = path.join(akar, FOLDER_TEMUAN, `${id}.md`);
  const isi = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  const nilai = (k) => isi.match(new RegExp(`^${k}: (.*)$`, "m"))?.[1].trim();
  return nilai("sifat") === "wajib" && nilai("asal") === "branch-ini" && adaRef(akar, `refs/heads/${nilai("branch")}`) ? nilai("branch") : null;
}

// Titik pisah branch ini dari branch tujuannya, supaya diff hanya berisi pekerjaan PR ini.
export function dasarPr(akar, profil, fitur = pekerjaanBranchIni(akar).fitur) {
  const branch = branchSekarang(akar);
  const id = fitur ? bacaAktif(akar, fitur)[branch] : null;
  let tujuan = /^T-/.test(id ?? "") ? tujuanTemuan(akar, id) ?? branchUtama(profil) : branchTujuan(akar, profil, fitur, id);
  if (tujuan === branch) tujuan = branchUtama(profil);
  const dasar = gitAtauNull(["merge-base", "HEAD", versiTerbaru(akar, tujuan)], akar);
  return dasar && { dasar, tujuan };
}

// Jumlah perubahan di branch utama yang belum ada di sebuah branch.
export function tertinggalDariUtama(akar, profil, ref) {
  return Number(gitAtauNull(["rev-list", "--count", `${ref}..${versiTerbaru(akar, branchUtama(profil))}`], akar) ?? 0);
}

export function caraAmbilUtama(akar, profil, fitur) {
  const b = branchPengumpul(akar, fitur);
  return [caraPindah(akar, b), ...(adaRef(akar, `refs/remotes/origin/${b}`) ? ["git pull --ff-only"] : []), `git merge ${versiTerbaru(akar, branchUtama(profil))}`, `git push -u origin ${b}`].join("\n");
}

// CI yang hanya berjalan untuk PR ke branch tertentu tidak akan memeriksa PR ke branch pengumpul.
export function ciMelewatkan(akar, branch) {
  const folder = path.join(akar, ".github/workflows");
  if (!fs.existsSync(folder)) return [];
  return fs.readdirSync(folder).filter((f) => /\.ya?ml$/.test(f)).filter((f) => {
    const isi = fs.readFileSync(path.join(folder, f), "utf8").replace(/\r\n/g, "\n");
    const blok = isi.match(/^([ \t]+)pull_request:[ \t]*\n((?:\1[ \t]+.*\n|[ \t]*\n)*)/m)?.[2];
    const daftar = blok?.match(/^[ \t]+branches:[ \t]*(\[[^\]]*\]|\n(?:[ \t]*-.*\n?)+)/m)?.[1];
    if (!daftar) return false;
    const pola = [...daftar.matchAll(/["']?([^\s"',\[\]-][^\s"',\]]*|\*[^\s"',\]]*)["']?/g)].map((m) => m[1]);
    return !pola.some((p) => globKeRegex(p).test(branch));
  });
}
