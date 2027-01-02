// Menyimpan dan menggabungkan pekerjaan worker ke branch fitur. Hanya dipakai lapor.mjs di mode koordinasi.
// Branch utama tidak pernah disentuh dari sini.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { branchPengumpul, dasarPr, pakaiKumpul, versiTerbaru } from "./alur.mjs";
import { buatPr } from "./buat-pr.mjs";
import { pesanCelah, rincianCelah } from "./celah.mjs";
import { simpanDokumen } from "./dokumen.mjs";
import { dokumenFiturLain } from "./fitur-lain.mjs";
import { folderBranch } from "./folder.mjs";
import { letakHasil } from "./hasil-pr.mjs";
import { diizinkan } from "./koordinasi-data.mjs";
import { adaTandaBentrok, berkasRahasia, deteksiKrusial } from "./krusial.mjs";
import { DOKUMEN_UJI, FILE_PERSETUJUAN, FOLDER_FITUR, TANPA_FILE_SISTEM, Tolak, berkasDokumen, fileBerisi, filePerubahan, folderPr, git, gitAtauNull, sidikFile, statusGerbang } from "./lib.mjs";
import { ambilTerbaru, branchSekarang } from "./pr-aktif.mjs";
import { selesaikanTemuan } from "./selesai-temuan.mjs";
import { isiPr } from "./siapkan-pr.mjs";
import { adalahTemuan, keadaan, semuaTemuan, temuanMenahan } from "./temuan.mjs";
import { jelaskan, periksaPerubahan } from "./ukuran.mjs";
import { jelaskanTunggu, statusUrutan } from "./urutan.mjs";

const PENANDA = "Dikerjakan-oleh: worker ena-lab-dev-kit";
const adaOrigin = (akar) => gitAtauNull(["remote", "get-url", "origin"], akar) !== null;
const sedangMerge = (akar) => gitAtauNull(["rev-parse", "--verify", "--quiet", "MERGE_HEAD"], akar) !== null;
const kodeBerubah = (akar) => filePerubahan(akar, "HEAD").filter((f) => !berkasDokumen(f));

function periksaKrusial(akar, profil, { fitur, id, data }) {
  const { dasar } = dasarPr(akar, profil, fitur) ?? {};
  if (!dasar) throw new Tolak("Branch tujuan PR ini tidak ditemukan.");
  const jawab = data.tanya.filter((t) => t.pr === id);
  const belum = deteksiKrusial(akar, profil, fitur, dasar).filter((k) => !jawab.some((t) => t.jenis === k.jenis && diizinkan(t)));
  if (belum.length) {
    throw new Tolak(`Ada perubahan yang harus diputuskan pengguna dulu:\n${belum.map((k) => `- [${k.jenis}] ${k.isi}`).join("\n")}\nBatalkan perubahannya bila tidak perlu. Bila perlu, tanyakan dengan: lapor.mjs tanya <jenis>. Jawaban yang menolak tidak bisa dilewati.`);
  }
}

export function simpanKode(akar, profil, tugas, pesan) {
  if (!pesan) throw new Tolak('Tulis pesan commit-nya, misalnya: lapor.mjs simpan "feat(pengingat-tugas): kirim pengingat"');
  const tanda = adaTandaBentrok(akar);
  if (tanda.length) throw new Tolak(`Masih ada tanda bentrok di: ${tanda.join(", ")}`);
  const kode = kodeBerubah(akar);
  if (!kode.length && !sedangMerge(akar)) throw new Tolak("Tidak ada kode yang perlu disimpan.");
  const rahasia = berkasRahasia(akar, kode);
  if (rahasia.length) throw new Tolak(`File ini tampak berisi rahasia dan tidak boleh di-commit: ${rahasia.join(", ")}`);
  periksaKrusial(akar, profil, tugas);
  git(["add", "-A", "--", ".", ...TANPA_FILE_SISTEM, ...(sedangMerge(akar) ? [] : [`:(exclude)${FOLDER_FITUR}`, ":(exclude)docs/temuan"])], akar);
  const r = spawnSync("git", ["commit", "-m", pesan, "-m", PENANDA], { cwd: akar, encoding: "utf8" });
  if (r.status !== 0) throw new Tolak(`Commit ditolak Git:\n${`${r.stdout}${r.stderr}`.trim().split("\n").slice(-12).join("\n")}`);
  return git(["log", "-1", "--format=%h %s"], akar).trim();
}

// Temuan kritis dan tinggi, dan kriteria yang gagal, dibaca dari tabel di hasil uji dan review.
function barisTabel(teks, kolomWajib) {
  const sel = (b) => b.trim().replace(/^\||\|$/g, "").split("|").map((s) => s.trim());
  const baris = teks.replace(/\r\n/g, "\n").split("\n");
  const hasil = [];
  for (let i = 0; i < baris.length; i++) {
    const judul = baris[i].trim().startsWith("|") ? sel(baris[i]).map((s) => s.toLowerCase()) : [];
    if (!kolomWajib.every((k) => judul.includes(k))) continue;
    for (let j = i + 2; baris[j]?.trim().startsWith("|"); j++) hasil.push(Object.fromEntries(sel(baris[j]).map((v, k) => [judul[k], v])));
  }
  return hasil;
}

function periksaHasil(folder, hasil, jawab) {
  for (const n of DOKUMEN_UJI) {
    const file = path.join(folder, hasil, n);
    if (!fileBerisi(file)) throw new Tolak(`${hasil}${n} belum ada. Kerjakan uji dan review dulu.`);
    const { salah } = rincianCelah(fs.readFileSync(file, "utf8"));
    if (salah.length) throw new Tolak(pesanCelah(n, salah));
  }
  const review = fs.readFileSync(path.join(folder, hasil, "hasil-review.md"), "utf8");
  const temuan = barisTabel(review, ["tingkat", "status"]);
  if (!/\|\s*tingkat\s*\|/i.test(review)) throw new Tolak("hasil-review.md belum punya tabel temuan sesuai template, jadi tidak bisa diperiksa.");
  const terbuka = temuan.filter((t) => /^\W*(kritis|tinggi)/i.test(t.tingkat) && !/^\W*diperbaiki/i.test(t.status) && !jawab.some((q) => diizinkan(q) && new RegExp(`\\b${q.nomor}\\b`).test(t.status)));
  if (terbuka.length) throw new Tolak(`Masih ada temuan kritis atau tinggi yang terbuka: ${terbuka.map((t) => t.nomor || "tanpa nomor").join(", ")}. Perbaiki, atau tanyakan ke pengguna dan tulis nomor jawabannya di kolom Status.`);
  const gagal = barisTabel(fs.readFileSync(path.join(folder, hasil, "hasil-uji.md"), "utf8"), ["kriteria", "hasil"]).filter((t) => /^\W*gagal/i.test(t.hasil));
  if (gagal.length) throw new Tolak(`Kriteria ini masih gagal: ${gagal.map((t) => t.kriteria).join(", ")}`);
}

// Lint dan test dijalankan skrip sendiri, jadi tidak bergantung pada laporan worker.
function jalankanPemeriksa(akar, profil) {
  const perintah = [["lint", profil.perintah?.lint], ["test", profil.perintah?.test]].filter(([, p]) => p);
  if (!profil.perintah?.test) throw new Tolak("Profil belum punya perintah test, jadi hasilnya tidak bisa dipastikan.");
  for (const [nama, p] of perintah) {
    const r = spawnSync(p, { cwd: akar, shell: true, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 256 * 1024 * 1024 });
    if (r.status !== 0) throw new Tolak(`${nama} gagal (${p}):\n${`${r.stdout}${r.stderr}`.trim().split("\n").slice(-40).join("\n")}`);
  }
  const ubah = kodeBerubah(akar);
  if (ubah.length) throw new Tolak(`Lint atau test mengubah file: ${ubah.slice(0, 5).join(", ")}. Periksa, lalu simpan atau kembalikan.`);
  return perintah.map(([, p]) => p);
}

function kirim(akar, dari, ke) {
  const r = spawnSync("git", ["push", "--quiet", "origin", `${dari}:refs/heads/${ke}`], { cwd: akar, encoding: "utf8", timeout: 120000, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } });
  if (r.status !== 0) throw new Tolak(`Server menolak kiriman ke ${ke}: ${(r.stderr || r.error?.message || "").trim().split("\n").slice(-3).join(" ")}\nBila branch-nya baru saja berubah, jalankan lapor.mjs selesai sekali lagi.`);
}

// Branch fitur di komputer ini ikut dimajukan. Folder yang sedang membukanya hanya bergerak maju, tanpa menimpa file.
function majukanLokal(akar, branch, commit, wajib) {
  const folder = folderBranch(akar, branch);
  const lama = gitAtauNull(["rev-parse", "--verify", "--quiet", `refs/heads/${branch}`], akar);
  // Worker lain bisa baru saja memajukan branch ini. Hasilnya tidak boleh tertimpa.
  if (lama && gitAtauNull(["merge-base", "--is-ancestor", lama, commit], akar) === null) {
    if (wajib) throw new Tolak(`Branch ${branch} baru saja berubah oleh worker lain. Jalankan lapor.mjs selesai sekali lagi.`);
    return;
  }
  const ok = folder
    ? gitAtauNull(["merge", "--quiet", "--ff-only", commit], folder) !== null
    : gitAtauNull(["update-ref", `refs/heads/${branch}`, commit, ...(lama ? [lama] : [])], akar) !== null;
  if (!ok && wajib) throw new Tolak(`Branch ${branch} sedang dibuka di ${folder ?? "tempat lain"} dan punya perubahan yang bertabrakan, jadi belum bisa dimajukan.`);
}

// Isi terbaru branch tujuan dibawa masuk dulu, jadi yang diuji sama dengan hasil gabungannya.
function satukan(akar, induk, tujuan, fitur) {
  if (gitAtauNull(["merge-base", "--is-ancestor", induk, "HEAD"], akar) !== null) return;
  const r = spawnSync("git", ["merge", "--no-edit", "--no-ff", induk], { cwd: akar, encoding: "utf8" });
  if (r.status === 0) return;
  if (!sedangMerge(akar)) throw new Tolak(`Isi terbaru ${tujuan} tidak bisa diambil:\n${`${r.stdout}${r.stderr}`.trim()}`);
  throw new Tolak(`BENTROK dengan ${tujuan} di: ${git(["diff", "--name-only", "--diff-filter=U"], akar).trim().split("\n").join(", ")}.\nSatukan isinya dengan mempertahankan maksud kedua sisi, jalankan test, lalu lapor.mjs simpan "chore(${fitur}): satukan dengan ${tujuan}" dan lapor.mjs selesai lagi.`);
}

function periksaIsi(akar, profil, tugas) {
  const { fitur } = tugas;
  const { dasar, tujuan } = dasarPr(akar, profil, fitur);
  const berubah = filePerubahan(akar, dasar);
  if (!berubah.some((f) => !berkasDokumen(f))) throw new Tolak(`Belum ada perubahan kode dibanding ${tujuan}.`);
  periksaKrusial(akar, profil, tugas);
  const besar = periksaPerubahan(akar, profil, dasar, berubah);
  if (besar.length) throw new Tolak(`Ada file yang terlalu besar:\n${besar.map((b) => `- ${jelaskan(b)}`).join("\n")}`);
  const lain = dokumenFiturLain(akar, dasar, fitur);
  if (lain.size) throw new Tolak(`Branch ini membawa dokumen fitur lain: ${[...lain.keys()].join(", ")}. Tanyakan ke pengguna.`);
}

export async function selesaikan(akar, profil, tugas) {
  const { fitur, id, data } = tugas;
  const folder = path.join(akar, FOLDER_FITUR, fitur);
  const branch = branchSekarang(akar);
  if (sedangMerge(akar)) throw new Tolak("Penggabungan belum selesai. Bereskan file yang bentrok, lalu jalankan lapor.mjs simpan.");
  const kode = kodeBerubah(akar);
  if (kode.length) throw new Tolak(`Kode belum disimpan: ${kode.slice(0, 5).join(", ")}. Jalankan lapor.mjs simpan "<pesan commit>" dulu.`);
  if (adalahTemuan(id)) {
    await ambilTerbaru(new Map([[profil.nama, akar]]));
    return selesaikanTemuan(akar, profil, tugas, { satukan: (induk, ke) => satukan(akar, induk, ke, fitur), periksa: () => periksaIsi(akar, profil, tugas), periksaHasil, jalankanPemeriksa, kirim, adaOrigin });
  }
  for (const g of [1, 2]) {
    const s = statusGerbang(akar, fitur, g);
    if (!s.ok) throw new Tolak(`${s.alasan} Tanyakan ke pengguna dengan jenis kebutuhan.`);
  }
  await ambilTerbaru(new Map([[profil.nama, akar]]));
  const { tujuan } = dasarPr(akar, profil, fitur) ?? {};
  const kumpul = pakaiKumpul(akar, fitur);
  // Dikunci ke commit-nya, bukan nama branch. Worker lain bisa memajukan branch itu selama test di bawah berjalan,
  // dan commit gabungan yang memakai namanya akan membuang hasil worker itu.
  const induk = git(["rev-parse", "--verify", `${versiTerbaru(akar, tujuan)}^{commit}`], akar).trim();
  satukan(akar, induk, tujuan, fitur);
  periksaIsi(akar, profil, tugas);
  const menahan = temuanMenahan(akar, semuaTemuan(akar, profil).daftar, fitur, id);
  if (menahan.length) throw new Tolak(`Masih ada temuan yang wajib diselesaikan dulu:\n${menahan.map((t) => `- ${t.id} ${t.judul}: ${keadaan(t)}`).join("\n")}\nTanyakan ke pengguna dengan jenis keamanan.`);
  const hasil = letakHasil(akar, profil, fitur, id);
  periksaHasil(folder, hasil, data.tanya.filter((t) => t.pr === id));
  const s = statusUrutan(akar, profil, fitur);
  const pr = s.pr.find((p) => p.id === id);
  if (kumpul && pr.tungguGabung.length) return { menunggu: `${id} lolos, tetapi baru boleh digabung setelah:\n${jelaskanTunggu(pr.tungguGabung, s.pr)}` };
  const dijalankan = jalankanPemeriksa(akar, profil);

  if (!kumpul) {
    if (!adaOrigin(akar)) return { manusia: true, dijalankan, tujuan };
    kirim(akar, branch, branch);
    const { dasar } = dasarPr(akar, profil, fitur);
    return { manusia: true, dijalankan, tujuan, pr: buatPr(akar, { branch, tujuan, draf: true, ...isiPr({ akar, dasar, fitur, pr, hasil }) }) };
  }
  const catatan = {
    id, oleh: `Otomatis, atas izin ${data.oleh}`, email: data.email, pada: new Date().toISOString(), otomatis: true,
    dokumen: Object.fromEntries(DOKUMEN_UJI.map((n) => [`${hasil}${n}`, sidikFile(path.join(folder, hasil, n))])), kode: git(["rev-parse", "HEAD"], akar).trim(),
  };
  simpanDokumen(akar, fitur, [`docs(${fitur}): hasil uji dan review ${id}`, `Lolos-otomatis: atas izin ${data.oleh} <${data.email}>`], () => {
    const file = path.join(folder, folderPr(id), FILE_PERSETUJUAN);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify(catatan, null, 2)}\n`);
  });
  // HEAD sudah memuat isi branch fitur, jadi commit gabungannya berisi persis yang baru saja diuji.
  const gabungan = git(["commit-tree", "HEAD^{tree}", "-p", induk, "-p", "HEAD", "-m", `Merge ${id} ke ${tujuan}`, "-m", PENANDA], akar).trim();
  if (adaOrigin(akar)) {
    kirim(akar, "HEAD", branch);
    kirim(akar, gabungan, branchPengumpul(akar, fitur));
  }
  majukanLokal(akar, tujuan, gabungan, !adaOrigin(akar));
  return { digabung: gabungan.slice(0, 8), dijalankan, tujuan };
}
