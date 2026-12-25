// Mencatat persetujuan satu gerbang, lalu meng-commit dokumennya saja.
// Hanya dijalankan oleh skill setujui yang diketik manusia. Hook memblokir agent yang memanggil file ini.
// Pemakaian: node setujui.mjs <gerbang> <fitur>
import fs from "node:fs";
import path from "node:path";
import {
  DOKUMEN_GERBANG, FILE_PERSETUJUAN, FILE_TRACKER, FOLDER_FITUR, NAMA_GERBANG, Tolak,
  akarRepo, bacaPersetujuan, dasarBranch, fileBerisi, filePerubahan, berkasDokumen, git, gitAtauNull, jalankan,
  periksaNamaFitur, sidikFile, statusGerbang, wajibProfil,
} from "./lib.mjs";
import { jelaskan, periksaPerubahan } from "./ukuran.mjs";

const AKHIRAN_DOKUMEN = new Set([".md", ".mmd", ".png", ".jpg", ".jpeg", ".webp", ".pdf"]);
const BARIS_JUDUL = "| Fitur | Pemilik | 1. Kebutuhan | 2. Rencana | 3. Review | 4. Rilis | Catatan berikutnya |";
const BARIS_GARIS = "| --- | --- | --- | --- | --- | --- | --- |";

function semuaFile(folder) {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((d) => {
    const f = path.join(folder, d.name);
    if (d.isSymbolicLink()) throw new Tolak(`${d.name} adalah symlink. Ganti dengan file asli.`);
    return d.isDirectory() ? semuaFile(f) : [f];
  });
}

const sel = (t) => String(t).replace(/[|\r\n]+/g, " ").trim();

function perbaruiTracker(file, fitur, pemilik, status) {
  const lama = fs.existsSync(file) ? fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n") : `# Tracker fitur\n\n${BARIS_JUDUL}\n${BARIS_GARIS}\n`;
  const baris = lama.replace(/\n+$/, "").split("\n");
  let judul = baris.findIndex((b) => /^\|\s*Fitur\s*\|/.test(b));
  if (judul === -1) {
    baris.push("", BARIS_JUDUL, BARIS_GARIS);
    judul = baris.length - 2;
  }
  let akhir = judul + 1;
  while (baris[akhir + 1]?.startsWith("|")) akhir++;
  let kolom = null;
  let posisi = -1;
  for (let i = judul + 2; i <= akhir; i++) {
    const k = baris[i].split("|").slice(1, -1).map((s) => s.trim());
    if (k[0] === fitur) [kolom, posisi] = [k, i];
  }
  kolom ??= [fitur, sel(pemilik), "", "", "", "", ""];
  while (kolom.length < 7) kolom.push("");
  for (const g of [1, 2, 3, 4]) if (status[g] !== undefined) kolom[g + 1] = status[g];
  const isi = `| ${kolom.join(" | ")} |`;
  if (posisi === -1) baris.splice(akhir + 1, 0, isi);
  else baris[posisi] = isi;
  fs.writeFileSync(file, `${baris.join("\n")}\n`);
}

jalankan(() => {
  const [g, fitur, ...lebih] = process.argv.slice(2);
  if (!/^[1-4]$/.test(g ?? "") || !fitur || lebih.length) {
    throw new Tolak("Tulis nomor gerbang lalu nama fitur, misalnya: /ena-lab-dev-kit:setujui 1 pengingat-tugas");
  }
  if (g === "4") throw new Tolak("Gerbang 4 belum tersedia di versi ini. Tahap rilis menyusul di gelombang 2.");
  const gerbang = Number(g);
  periksaNamaFitur(fitur);
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  const folder = path.join(akar, FOLDER_FITUR, fitur);
  if (!fs.existsSync(folder)) throw new Tolak(`Folder ${FOLDER_FITUR}/${fitur} tidak ada.`);

  // 1. Siapa yang menyetujui.
  const oleh = gitAtauNull(["config", "user.name"], akar);
  const email = gitAtauNull(["config", "user.email"], akar);
  if (!oleh || !email) throw new Tolak("Nama dan email Git belum diatur, jadi penyetuju tidak bisa dicatat.");
  const boleh = profil.penyetuju?.[g] ?? [];
  if (boleh.length && !boleh.some((e) => e.toLowerCase() === email.toLowerCase())) {
    throw new Tolak(`${email} tidak terdaftar sebagai penyetuju gerbang ${g} di profil.`);
  }

  // 2. Gerbang sebelumnya dan dokumen.
  for (let i = 1; i < gerbang; i++) {
    const s = statusGerbang(akar, fitur, i);
    if (!s.ok) throw new Tolak(s.alasan);
  }
  for (const nama of DOKUMEN_GERBANG[g]) {
    const file = path.join(folder, nama);
    if (!fileBerisi(file)) throw new Tolak(`${nama} belum ada atau masih kosong.`);
    if (fs.readFileSync(file, "utf8").includes("[PERLU DIJAWAB")) {
      throw new Tolak(`${nama} masih punya pertanyaan terbuka bertanda [PERLU DIJAWAB]. Selesaikan dulu.`);
    }
  }

  // 3. Keadaan repo.
  const gitDir = path.resolve(akar, git(["rev-parse", "--git-dir"], akar).trim());
  if (["MERGE_HEAD", "rebase-merge", "rebase-apply", "CHERRY_PICK_HEAD", "REVERT_HEAD"].some((f) => fs.existsSync(path.join(gitDir, f)))) {
    throw new Tolak("Repo sedang di tengah merge atau rebase. Minta anggota teknis menyelesaikannya dulu.");
  }
  if (gitAtauNull(["rev-parse", "--verify", "HEAD"], akar) === null) throw new Tolak("Repo belum punya commit pertama. Manusia perlu membuatnya dulu.");
  const diStage = git(["diff", "--cached", "--name-only", "-z", "--no-renames"], akar).split("\0").filter(Boolean);
  const awalan = `${FOLDER_FITUR}/${fitur}/`;
  const bolehCommit = (f) => f === FILE_TRACKER || f.startsWith(awalan);
  const asing = diStage.filter((f) => !bolehCommit(f));
  if (asing.length) throw new Tolak(`Ada file lain yang sudah di-stage: ${asing.slice(0, 5).join(", ")}. Commit atau unstage dulu, supaya tidak ikut terbawa.`);
  const bukanDokumen = semuaFile(folder).filter((f) => path.basename(f) !== FILE_PERSETUJUAN && !AKHIRAN_DOKUMEN.has(path.extname(f).toLowerCase()));
  if (bukanDokumen.length) throw new Tolak(`Folder fitur berisi file yang bukan dokumen: ${bukanDokumen.map((f) => path.basename(f)).join(", ")}`);
  if (fs.existsSync(path.join(akar, FILE_TRACKER)) && fs.lstatSync(path.join(akar, FILE_TRACKER)).isSymbolicLink()) throw new Tolak(`${FILE_TRACKER} adalah symlink.`);

  let kode;
  if (gerbang === 3) {
    const belum = filePerubahan(akar, "HEAD").filter((f) => !berkasDokumen(f));
    if (belum.length) throw new Tolak(`Kode belum di-commit: ${belum.slice(0, 5).join(", ")}. Manusia perlu commit kodenya dulu.`);
    const dasar = dasarBranch(akar, profil);
    if (!dasar) throw new Tolak("Branch utama di profil tidak ditemukan, jadi perubahan kode tidak bisa diperiksa.");
    const besar = periksaPerubahan(akar, profil, dasar, filePerubahan(akar, dasar));
    if (besar.length) throw new Tolak(`Ada file yang terlalu besar:\n${besar.map((b) => `- ${jelaskan(b)}`).join("\n")}\nPisahkan dulu, lalu uji dan review ulang.`);
    kode = git(["rev-parse", "HEAD"], akar).trim();
  }

  // 4. Dokumen tidak pernah masuk langsung ke branch utama.
  const utama = profil.branchUtama ?? ["main", "master"];
  let branch = gitAtauNull(["branch", "--show-current"], akar);
  if (!branch) throw new Tolak("Repo sedang tidak berada di branch mana pun.");
  if (utama.includes(branch)) {
    if (gerbang === 3) throw new Tolak(`Gerbang 3 disetujui di branch fitur, bukan di ${branch}.`);
    const tujuan = `fitur/${fitur}`;
    if (gitAtauNull(["rev-parse", "--verify", `refs/heads/${tujuan}`], akar) !== null) {
      throw new Tolak(`Kamu di ${branch}, padahal branch ${tujuan} sudah ada. Pindah ke branch itu dulu.`);
    }
    git(["switch", "-c", tujuan], akar);
    branch = tujuan;
    console.log(`Branch baru dibuat: ${branch}`);
  }

  // 5. Catat dan commit. Bila commit gagal, catatannya dikembalikan.
  const filePers = path.join(folder, FILE_PERSETUJUAN);
  const fileTrack = path.join(akar, FILE_TRACKER);
  const cadangan = [filePers, fileTrack].map((f) => [f, fs.existsSync(f) ? fs.readFileSync(f) : null]);
  const data = bacaPersetujuan(akar, fitur);
  const pada = new Date().toISOString();
  data.gerbang[g] = {
    oleh, email, pada,
    dokumen: Object.fromEntries(DOKUMEN_GERBANG[g].map((n) => [n, sidikFile(path.join(folder, n))])),
    ...(kode ? { kode } : {}),
  };
  // Gerbang sesudahnya dibuka ulang, karena dasarnya berubah.
  const dibuka = [];
  for (let i = gerbang + 1; i <= 4; i++) if (data.gerbang[i]) { delete data.gerbang[i]; dibuka.push(i); }
  try {
    fs.writeFileSync(filePers, `${JSON.stringify(data, null, 2)}\n`);
    perbaruiTracker(fileTrack, fitur, oleh, {
      [gerbang]: `Disetujui ${sel(oleh)}, ${pada.slice(0, 10)}`,
      ...Object.fromEntries(dibuka.map((i) => [i, "Perlu disetujui ulang"])),
    });
    git(["add", "--", `${FOLDER_FITUR}/${fitur}`, FILE_TRACKER], akar);
    const akanCommit = git(["diff", "--cached", "--name-only", "-z", "--no-renames"], akar).split("\0").filter(Boolean);
    const lolos = akanCommit.filter((f) => !bolehCommit(f));
    if (lolos.length) throw new Tolak(`Commit dibatalkan karena ada file di luar dokumen: ${lolos.join(", ")}`);
    git(["commit", "-m", `docs(${fitur}): setujui gerbang ${g} (${NAMA_GERBANG[g]})`, "-m", `Disetujui-oleh: ${oleh} <${email}>`], akar);
  } catch (e) {
    gitAtauNull(["reset", "-q", "--", `${FOLDER_FITUR}/${fitur}`, FILE_TRACKER], akar);
    for (const [f, isi] of cadangan) isi === null ? fs.rmSync(f, { force: true }) : fs.writeFileSync(f, isi);
    throw e;
  }
  console.log(`BERHASIL: Gerbang ${g} (${NAMA_GERBANG[g]}) untuk ${fitur} disetujui oleh ${oleh}.`);
  if (dibuka.length) console.log(`Gerbang ${dibuka.join(", ")} perlu disetujui ulang.`);
  console.log(`Commit dokumen: ${git(["rev-parse", "--short", "HEAD"], akar).trim()} di branch ${branch}`);

  // 6. Kirim ke server. Branch fitur bisa memuat commit kode yang belum dikirim, jadi manusia yang mengirimnya.
  if (profil.kirimDokumen === false || !gitAtauNull(["remote", "get-url", "origin"], akar)) {
    console.log("Belum dikirim ke server: pengiriman dimatikan atau remote origin tidak ada.");
    return;
  }
  const dasar = gitAtauNull(["rev-parse", "--verify", `refs/remotes/origin/${branch}`], akar)
    ?? gitAtauNull(["merge-base", "HEAD", `refs/remotes/origin/${utama[0]}`], akar);
  const kodeBelumKirim = dasar === null
    ? null
    : git(["log", "--format=", "--name-only", "-z", "--no-renames", `${dasar}..HEAD`], akar).split(/[\0\n]/).filter((f) => f && !berkasDokumen(f));
  if (kodeBelumKirim === null || kodeBelumKirim.length) {
    console.log(`Belum dikirim ke server, karena branch ini juga membawa commit kode. Anggota teknis perlu menjalankan: git push -u origin ${branch}`);
    return;
  }
  try {
    git(["push", "-u", "origin", `HEAD:refs/heads/${branch}`], akar, { timeout: 60000, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } });
    console.log(`Dokumen sudah dikirim ke branch ${branch} di server.`);
  } catch (e) {
    console.log(`Commit tersimpan di komputer ini, tetapi gagal dikirim: ${String(e.stderr || e.message).trim().split("\n").pop()}`);
  }
});
