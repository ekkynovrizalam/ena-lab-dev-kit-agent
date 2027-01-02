// Folder kerja yang dibuat dev-kit: membuat, memakai lagi, dan memeriksa apakah masih dipakai.
// Dipakai paralel untuk terminal kedua, dan koordinasi untuk worker.
import fs from "node:fs";
import path from "node:path";
import { pekerjaanBranchIni, versiTerbaru } from "./alur.mjs";
import { daftarFolder, folderCatatan, folderUtama, folderWawancara, kutip } from "./folder.mjs";
import { claudeTerbuka, sesiLainDiFolder, tulisUtuh } from "./kemajuan.mjs";
import { FOLDER_FITUR, FOLDER_TEMUAN, Tolak, bacaProfil, cocokGlob, git, gitAtauNull, jalurNyata, statusGerbang } from "./lib.mjs";
import { branchFitur } from "./nama-branch.mjs";
import { bacaAktif, branchUtama, catatAktif } from "./pr-aktif.mjs";
import { asalBerdokumen, asalPr, periksaDokumenBaru, wajibAdaDokumen } from "./siapkan-branch.mjs";
import { branchMemuat } from "./sumber.mjs";
import { adalahTemuan, semuaTemuan, tulisTemuan } from "./temuan.mjs";
import { rancangTemuan } from "./cabang-temuan.mjs";
import { statusUrutan } from "./urutan.mjs";

const MAKS_BAWAAN = 3;
export const asli = (p) => (fs.existsSync(p) ? jalurNyata(p) : path.resolve(p));
export const fileDaftar = (akar) => path.join(folderCatatan(akar), "paralel.json");
export const bacaDaftar = (akar) => (fs.existsSync(fileDaftar(akar)) ? JSON.parse(fs.readFileSync(fileDaftar(akar), "utf8")) : []);
// Hanya folder yang dibuat dev-kit. Folder kerja yang dibuat orang dengan cara lain tidak disentuh.
export const folderDevKit = (akar) => daftarFolder(akar).filter((f) => bacaDaftar(akar).some((d) => asli(d) === asli(f.jalur)));

// File yang tidak ikut Git tetapi dibutuhkan untuk menjalankan aplikasi. Isinya tidak pernah dibaca atau ditampilkan.
export function filePribadi(jalur) {
  const daftar = path.join(jalur, ".worktreeinclude");
  const pola = fs.existsSync(daftar) ? fs.readFileSync(daftar, "utf8").split(/\r?\n/).map((b) => b.trim()).filter((b) => b && !b.startsWith("#")) : [];
  const semua = (gitAtauNull(["ls-files", "--others", "--ignored", "--exclude-standard", "--directory", "-z"], jalur) ?? "").split("\0").filter((f) => f && !f.endsWith("/"));
  return semua.filter((f) => /^\.env(\.|$)/.test(path.basename(f)) || cocokGlob(f, pola) || cocokGlob(path.basename(f), pola.filter((p) => !p.includes("/"))));
}

// Perintah untuk menyalin file pribadi yang belum ada di folder tambahan. Dijalankan pengguna, tidak pernah oleh dev-kit.
export function kurangFile(folder) {
  const utama = folderUtama(folder);
  return utama === folder ? [] : filePribadi(utama).filter((f) => !fs.existsSync(path.join(folder, f))).map((f) => {
    const tujuan = path.join(folder, f);
    return `${fs.existsSync(path.dirname(tujuan)) ? "" : `mkdir -p ${kutip(path.dirname(tujuan))} && `}cp ${kutip(path.join(utama, f))} ${kutip(tujuan)}`;
  });
}

// Folder yang sudah disiapkan tetapi belum dipakai: branch-nya belum pernah berubah sejak dibuka, dan tidak ada file yang ditulis.
export function belumDipakai(f) {
  const jejak = f.branch ? gitAtauNull(["reflog", "show", "--format=%H", `refs/heads/${f.branch}`, "--"], f.jalur) : null;
  return Boolean(jejak) && jejak.split("\n").length === 1 && !git(["status", "--porcelain"], f.jalur).trim();
}

// Branch yang tidak jadi dipakai dihapus juga, supaya PR-nya kembali tercatat belum dimulai. Yang isinya hanya ada di situ dibiarkan.
export function hapusBranchKosong(akar, branch) {
  const lain = (gitAtauNull(["for-each-ref", "--format=%(refname)", "--contains", `refs/heads/${branch}`, "refs/heads", "refs/remotes"], akar) ?? "").split("\n").filter((r) => r && r !== `refs/heads/${branch}`);
  const punyaServer = gitAtauNull(["config", `branch.${branch}.merge`], akar);
  return lain.length > 0 && !punyaServer && gitAtauNull(["branch", "--quiet", "-D", branch], akar) !== null;
}

// Folder boleh dipakai lagi atau dihapus bila pekerjaannya sudah digabung dan tidak ada yang tertinggal di dalamnya.
export function alasanDipakai(akar, f) {
  if (sesiLainDiFolder(f.jalur, null)) return "Claude masih bekerja di sana";
  const belum = git(["status", "--porcelain"], f.jalur).split("\n").filter(Boolean).length;
  if (belum) return `ada ${belum} file yang belum di-commit`;
  const profil = bacaProfil(f.jalur);
  if (!profil || !f.branch) return "branch-nya tidak dikenali";
  const { fitur, id } = pekerjaanBranchIni(f.jalur);
  if (id && adalahTemuan(id)) return semuaTemuan(f.jalur, profil).daftar.find((t) => t.id === id)?.beres ? null : `${id} belum digabung`;
  if (id) return statusUrutan(f.jalur, profil, fitur).pr.find((p) => p.id === id)?.status === "digabung" ? null : `${id} belum digabung`;
  const digabung = [`origin/${branchUtama(profil)}`, branchUtama(profil)].some((r) => gitAtauNull(["merge-base", "--is-ancestor", "HEAD", r], f.jalur) !== null);
  if (digabung) return null;
  // Branch penyusun fitur tidak pernah digabung sendiri bila PR-nya langsung ke branch utama. Yang dilihat PR-nya.
  const pr = f.fitur ? statusUrutan(f.jalur, profil, f.fitur).pr : [];
  return pr.length && pr.every((p) => p.status === "digabung") ? null : `branch ${f.branch} belum digabung`;
}

// Folder lama yang sudah bebas dipakai lagi, supaya dependensinya tidak perlu dipasang ulang.
export function bukaFolder(akar, profil, branch, asal) {
  const utama = folderUtama(akar);
  const milikKita = folderDevKit(akar).filter((f) => asli(f.jalur) !== asli(akar));
  const bebas = milikKita.find((f) => !belumDipakai(f) && alasanDipakai(akar, f) === null);
  const maks = profil.paralel?.maks ?? MAKS_BAWAAN;
  if (!bebas && milikKita.length + (asli(utama) === asli(akar) || folderWawancara(akar).some((f) => asli(f.jalur) === asli(akar)) ? 1 : 2) >= maks) {
    throw new Tolak(`Sudah ada ${maks} folder yang dipakai bersamaan:\n${[{ jalur: utama }, ...folderDevKit(akar)].map((f) => `- ${f.jalur}`).join("\n")}\nSelesaikan salah satunya dulu. Batasnya bisa diubah di "paralel": { "maks": ${maks} } pada profil.`);
  }
  const buat = asal ? ["--no-track", "-c", branch, asal] : [branch];
  if (bebas) {
    git(["switch", "--quiet", ...buat], bebas.jalur);
    return { jalur: bebas.jalur, lama: true };
  }
  let n = 2;
  while (fs.existsSync(`${utama}-${n}`)) n++;
  const jalur = `${utama}-${n}`;
  gitAtauNull(["worktree", "prune"], akar);
  git(["worktree", "add", "--quiet", ...(asal ? ["--no-track", "-b", branch, jalur, asal] : [jalur, branch])], akar);
  tulisUtuh(fileDaftar(akar), JSON.stringify([...bacaDaftar(akar), jalur]));
  return { jalur, lama: false };
}

// Folder kerja yang memuat dokumen fitur ini dengan rencana yang sudah disetujui.
export const rujukan = (akar, fitur) => [akar, ...daftarFolder(akar).map((f) => f.jalur)].find((j) => fs.existsSync(path.join(j, FOLDER_FITUR, fitur)));


// Menyiapkan folder untuk satu temuan yang dikerjakan worker. Gerbang fiturnya tidak diperiksa, sama seperti saat memakai bangun.
export function folderUntukTemuan(akar, fitur, t) {
  const profil = bacaProfil(akar);
  const { branch, asal } = rancangTemuan(akar, profil, fitur, t);
  const terbuka = daftarFolder(akar).find((f) => f.branch === branch);
  if (terbuka) {
    if (asli(terbuka.jalur) === asli(folderUtama(akar)) || alasanDipakai(akar, terbuka)?.startsWith("Claude")) throw new Tolak(`${t.id} sedang dikerjakan di folder ${terbuka.jalur}, branch ${branch}. Selesaikan di sana, supaya tidak dikerjakan dua kali.`);
    return terbuka.jalur;
  }
  const { jalur } = bukaFolder(akar, profil, branch, asal);
  catatAktif(akar, fitur, branch, t.id);
  const { beres, ...isi } = t;
  if (gitAtauNull(["cat-file", "-e", `HEAD:${FOLDER_TEMUAN}/${t.id}.md`], jalur) === null) tulisTemuan(jalur, isi);
  return jalur;
}

const branchMilik = (akar, fitur, id) => Object.entries(bacaAktif(akar, fitur)).find(([, x]) => x === id)?.[0] ?? null;

// Alasan PR yang sudah punya branch belum bisa diteruskan worker, atau null bila branch-nya sedang tidak dipakai siapa pun.
// bekasWorker: perubahan yang belum di-commit di sana milik worker sebelumnya, jadi boleh diteruskan.
export function penghalangLanjut(akar, fitur, id, { bekasWorker = false } = {}) {
  const branch = branchMilik(akar, fitur, id);
  if (!branch) return "branch-nya tidak ditemukan di komputer ini";
  const f = daftarFolder(akar).find((x) => x.branch === branch);
  if (!f) return null;
  if (asli(f.jalur) === asli(folderUtama(akar))) return `branch ${branch} terbuka di folder utama ${f.jalur}. Pindahkan folder itu ke branch lain dulu, supaya worker bisa memakai folder terpisah`;
  if (bekasWorker ? sesiLainDiFolder(f.jalur, null) : claudeTerbuka(f.jalur)) return `Claude masih terbuka di folder ${f.jalur}. Lanjutkan di sana, atau tutup dulu sesinya`;
  const belum = bekasWorker ? 0 : git(["status", "--porcelain"], f.jalur).split("\n").filter(Boolean).length;
  return belum ? `ada ${belum} file yang belum di-commit di folder ${f.jalur}. Commit atau simpan dulu, supaya tidak ikut ter-commit oleh worker` : null;
}

// Menyiapkan folder untuk satu PR yang dikerjakan worker. Bila dokumennya belum ada di repo ini, folder dibuka di branch fitur,
// lalu perintah kerjakan yang mengambil dokumennya dan membuat branch PR.
export function folderUntukPr(akar, fitur, pr) {
  const profil = bacaProfil(akar);
  // PR yang sudah pernah dimulai diteruskan di branch dan foldernya sendiri.
  const lama = pr.status === "dikerjakan" ? branchMilik(akar, fitur, pr.id) : null;
  if (lama) {
    const sebab = penghalangLanjut(akar, fitur, pr.id);
    if (sebab) throw new Tolak(`${pr.id} belum bisa diteruskan worker: ${sebab}.`);
    return daftarFolder(akar).find((f) => f.branch === lama)?.jalur ?? bukaFolder(akar, profil, lama, null).jalur;
  }
  const dari = rujukan(akar, fitur);
  if (dari && [1, 2].every((g) => statusGerbang(dari, fitur, g).ok)) {
    const rencana = asalPr(dari, profil, fitur, pr);
    const { tujuan } = rencana, asal = asalBerdokumen(dari, profil, fitur, rencana);
    wajibAdaDokumen(dari, fitur, pr, asal);
    const folder = bukaFolder(akar, profil, tujuan, asal);
    catatAktif(akar, fitur, tujuan, pr.id);
    periksaDokumenBaru(folder.jalur, fitur);
    return folder.jalur;
  }
  const ada = branchMemuat(akar, fitur) ?? branchFitur(akar, profil, fitur);
  const lokal = gitAtauNull(["rev-parse", "--verify", `refs/heads/${ada}`], akar) !== null;
  const server = gitAtauNull(["rev-parse", "--verify", `refs/remotes/origin/${ada}`], akar) !== null;
  return bukaFolder(akar, profil, ada, lokal ? null : server ? `origin/${ada}` : versiTerbaru(akar, branchUtama(profil))).jalur;
}
