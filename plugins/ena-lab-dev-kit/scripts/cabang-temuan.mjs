// Menyiapkan branch untuk memperbaiki satu temuan. Dipanggil cek-urutan.mjs saat pengguna mengetik bangun.
import fs from "node:fs";
import path from "node:path";
import { rincianCelah } from "./celah.mjs";
import { periksaRepo, simpanDokumen } from "./dokumen.mjs";
import { DOKUMEN_UJI, FOLDER_FITUR, FOLDER_TEMUAN, Tolak, bacaPersetujuan, berkasDokumen, filePerubahan, git, gitAtauNull } from "./lib.mjs";
import { caraPindah } from "./folder.mjs";
import { branchTemuan } from "./nama-branch.mjs";
import { asalBranchUtama, bacaAktif, branchSekarang, branchUtama, catatAktif } from "./pr-aktif.mjs";
import { adalahTemuan, keadaan, tulisTemuan } from "./temuan.mjs";

// Dokumen yang sudah dikunci gerbang tidak ikut disimpan diam-diam, karena perubahannya perlu disetujui.
function simpanCatatan(akar, fitur, t) {
  const folder = `${FOLDER_FITUR}/${fitur}/`;
  const berubah = filePerubahan(akar, "HEAD");
  const kode = berubah.filter((f) => !berkasDokumen(f));
  if (kode.length) throw new Tolak(`${t.id} perlu branch baru, tetapi masih ada kode yang belum di-commit: ${kode.slice(0, 5).join(", ")}. Commit dulu, lalu ketik perintah ini lagi.`);
  const terkunci = Object.values(bacaPersetujuan(akar, fitur).gerbang).flatMap((g) => Object.keys(g.dokumen ?? {})).filter((f) => !/^hasil-/.test(f));
  const revisi = berubah.filter((f) => f.startsWith(folder) && terkunci.includes(f.slice(folder.length)));
  if (revisi.length) throw new Tolak(`Dokumen yang sudah disetujui sedang diubah: ${revisi.join(", ")}. Setujui ulang atau kembalikan dulu.`);
  for (const rel of berubah.filter((f) => f.startsWith(folder) && DOKUMEN_UJI.includes(path.basename(f)))) {
    const file = path.join(akar, rel);
    if (fs.existsSync(file) && rincianCelah(fs.readFileSync(file, "utf8")).salah.length) throw new Tolak(`${path.basename(rel)} masih memuat rincian celah yang terbuka. Ganti dengan ringkasannya dulu.`);
  }
  if (!fs.existsSync(path.join(akar, folder))) return;
  if (simpanDokumen(akar, fitur, [`docs(${fitur}): simpan catatan sebelum mengerjakan ${t.id}`], () => {})) {
    console.log(`Catatan uji, review, dan temuan disimpan dulu di branch ${branchSekarang(akar)}.`);
  }
}

function jelaskan(t, branch, tujuan) {
  console.log([
    `TEMUAN YANG DIKERJAKAN: ${t.id} ${t.judul}`, `Branch: ${branch}`, `Digabung ke: ${tujuan}`, `Ringkasan: ${t.ringkasan}`,
    "Kerjakan hanya temuan ini, bukan PR-nya.",
  ].join("\n"));
}

const adaBranch = (akar, b) => gitAtauNull(["rev-parse", "--verify", `refs/heads/${b}`], akar) !== null;

// Temuan yang tertulis di branch yang belum digabung akan bentrok bila diperbaiki dari branch utama.
function periksaCatatan(akar, profil, t) {
  const utama = asalBranchUtama(akar, profil);
  if (t.sifat === "catat" && adaBranch(akar, t.branch) && gitAtauNull(["merge-base", "--is-ancestor", t.branch, utama], akar) === null
    && gitAtauNull(["cat-file", "-e", `${utama}:${FOLDER_TEMUAN}/${t.id}.md`], akar) === null) {
    throw new Tolak(`Catatan ${t.id} masih di branch ${t.branch} yang belum digabung. Gabungkan branch itu dulu, atau minta Claude mengubah temuan ini menjadi wajib bila tidak bisa menunggu.`);
  }
}

// Branch dan titik awal untuk worker. Yang sudah pernah dimulai dilanjutkan di branch-nya.
export function rancangTemuan(akar, profil, fitur, t) {
  const dariSini = t.sifat === "wajib" && t.asal === "branch-ini";
  if (dariSini && !adaBranch(akar, t.branch)) throw new Tolak(`${t.id} dicabangkan dari ${t.branch}, dan branch itu tidak ada di komputer ini.`);
  const ada = Object.entries(bacaAktif(akar, fitur)).find(([, id]) => id === t.id)?.[0];
  if (!dariSini) periksaCatatan(akar, profil, t);
  return { branch: ada ?? branchTemuan(t.id, dariSini ? fitur : null), asal: ada ? null : dariSini ? t.branch : asalBranchUtama(akar, profil) };
}

// Mengembalikan true bila branch untuk temuan sudah siap dan dikerjakan sekarang.
export function kerjakanTemuan(akar, profil, fitur, t, sendiri) {
  if (t.repo !== sendiri) throw new Tolak(`${t.id} diperbaiki di repo ${t.repo}, dan kamu sedang di ${sendiri}. Supaya dikerjakan worker di repo itu tanpa pindah folder, ketik:\n/ena-lab-dev-kit:koordinasi ${t.id}`);
  const sekarang = branchSekarang(akar);
  if (t.beres) throw new Tolak(`${t.id} sudah selesai.${sekarang !== t.branch && adaBranch(akar, t.branch) ? ` Kembali ke pekerjaan sebelumnya dengan: ${caraPindah(akar, t.branch)}\nLalu ketik /ena-lab-dev-kit:bangun ${fitur}` : ""}`);
  if (!sekarang) throw new Tolak("Repo sedang tidak berada di branch mana pun.");
  const dariSini = t.sifat === "wajib" && t.asal === "branch-ini";
  const tujuan = dariSini ? (adaBranch(akar, t.branch) ? t.branch : sekarang) : branchUtama(profil);
  const ada = Object.entries(bacaAktif(akar, fitur)).find(([, id]) => id === t.id)?.[0];
  if (ada === sekarang) {
    if (t.status === "selesai") throw new Tolak(`${t.id} sudah diperbaiki di branch ini, tinggal digabung ke ${tujuan}.\n${caraGabung(akar, t, sekarang, tujuan, fitur)}`);
    jelaskan(t, sekarang, tujuan);
    return true;
  }
  if (ada) throw new Tolak(`${t.id} ${t.judul}: ${keadaan(t).toLowerCase()}. Branch-nya sudah ada, pindah dengan: ${caraPindah(akar, ada)}${t.status === "selesai" ? `\n${caraGabung(akar, t, ada, tujuan, fitur)}` : ""}`);
  if (dariSini && sekarang !== tujuan) throw new Tolak(`${t.id} dicabangkan dari ${t.branch}. Pindah dulu dengan: ${caraPindah(akar, t.branch)}`);
  if (!dariSini) periksaCatatan(akar, profil, t);
  periksaRepo(akar, fitur);
  simpanCatatan(akar, fitur, t);
  const branch = branchTemuan(t.id, dariSini ? fitur : null);
  const asal = dariSini ? sekarang : asalBranchUtama(akar, profil);
  git(["switch", "--quiet", "--no-track", "-c", branch, asal], akar);
  catatAktif(akar, fitur, branch, t.id);
  const { beres, ...isi } = t;
  if (gitAtauNull(["cat-file", "-e", `HEAD:${FOLDER_TEMUAN}/${t.id}.md`], akar) === null) tulisTemuan(akar, isi);
  console.log(`Branch baru dibuat untuk ${t.id}: ${branch}, dari ${asal}.`);
  jelaskan(t, branch, tujuan);
  return true;
}

export function caraGabung(akar, t, branch, tujuan, fitur) {
  return t.asal === "branch-ini" && t.sifat === "wajib"
    ? `Setelah kode dan ${FOLDER_TEMUAN}/${t.id}.md di-commit, gabungkan di terminal:\n${caraPindah(akar, tujuan)}\ngit merge --no-ff ${branch}\nLalu ketik /ena-lab-dev-kit:bangun ${fitur}`
    : `Setelah kode dan ${FOLDER_TEMUAN}/${t.id}.md di-commit, kirim dan buat PR ke ${tujuan}:\ngit push -u origin ${branch}\nSetelah digabung, kembali ke branch ${t.branch} dan ketik /ena-lab-dev-kit:bangun ${fitur}`;
}

export const temuanBranchIni = (akar, fitur) => {
  const id = bacaAktif(akar, fitur)[branchSekarang(akar)];
  return adalahTemuan(id) ? id : null;
};
