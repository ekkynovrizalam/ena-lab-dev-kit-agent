// Menyimpan dokumen fitur ke Git tanpa pernah membawa file lain. Dipakai setujui.mjs dan sambungkan.mjs.
import fs from "node:fs";
import path from "node:path";
import {
  FILE_PERSETUJUAN, FILE_SUMBER, FILE_TRACKER, FOLDER_FITUR, FOLDER_MOCKUP, FOLDER_TEMUAN, TANPA_FILE_SISTEM, Tolak, berkasDokumen, fileSistem, git, gitAtauNull,
} from "./lib.mjs";
import { caraPindah } from "./folder.mjs";
import { branchFitur, branchMilikFitur, branchSerupa } from "./nama-branch.mjs";
import { bacaAktif } from "./pr-aktif.mjs";

const AKHIRAN_DOKUMEN = new Set([".md", ".mmd", ".png", ".jpg", ".jpeg", ".webp", ".pdf"]);
const BARIS_JUDUL = "| Fitur | Pemilik | 1. Kebutuhan | 2. Rencana | 3. Review | 4. Rilis | Catatan berikutnya |";
const BARIS_GARIS = "| --- | --- | --- | --- | --- | --- | --- |";

export function semuaFile(folder) {
  return fs.readdirSync(folder, { withFileTypes: true }).filter((d) => !fileSistem(d.name)).flatMap((d) => {
    const f = path.join(folder, d.name);
    if (d.isSymbolicLink()) throw new Tolak(`${d.name} adalah symlink. Ganti dengan file asli.`);
    return d.isDirectory() ? semuaFile(f) : [f];
  });
}

export const sel = (t) => String(t).replace(/[|\r\n]+/g, " ").trim();

export function perbaruiTracker(file, fitur, pemilik, status) {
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

export function identitas(akar) {
  const oleh = gitAtauNull(["config", "user.name"], akar);
  const email = gitAtauNull(["config", "user.email"], akar);
  if (!oleh || !email) throw new Tolak("Nama dan email Git belum diatur, jadi pelakunya tidak bisa dicatat.");
  return { oleh, email };
}

const daftarStage = (akar) => git(["diff", "--cached", "--name-only", "-z", "--no-renames"], akar).split("\0").filter(Boolean);
const bolehCommit = (fitur) => (f) => f === FILE_TRACKER || f.startsWith(`${FOLDER_FITUR}/${fitur}/`) || (f.startsWith(`${FOLDER_TEMUAN}/`) && f.endsWith(".md"));

export function periksaRepo(akar, fitur) {
  const gitDir = path.resolve(akar, git(["rev-parse", "--git-dir"], akar).trim());
  if (["MERGE_HEAD", "rebase-merge", "rebase-apply", "CHERRY_PICK_HEAD", "REVERT_HEAD"].some((f) => fs.existsSync(path.join(gitDir, f)))) {
    throw new Tolak("Repo sedang di tengah merge atau rebase. Minta anggota teknis menyelesaikannya dulu.");
  }
  if (gitAtauNull(["rev-parse", "--verify", "HEAD"], akar) === null) throw new Tolak("Repo belum punya commit pertama. Manusia perlu membuatnya dulu.");
  const asing = daftarStage(akar).filter((f) => !bolehCommit(fitur)(f));
  if (asing.length) throw new Tolak(`Ada file lain yang sudah di-stage: ${asing.slice(0, 5).join(", ")}. Commit atau unstage dulu, supaya tidak ikut terbawa.`);
  const tracker = path.join(akar, FILE_TRACKER);
  if (fs.existsSync(tracker) && fs.lstatSync(tracker).isSymbolicLink()) throw new Tolak(`${FILE_TRACKER} adalah symlink.`);
}

export function periksaFolder(folder) {
  const milikSkrip = [FILE_PERSETUJUAN, FILE_SUMBER];
  const mockup = (f) => path.dirname(f) === path.join(folder, FOLDER_MOCKUP) && f.endsWith(".html");
  const asing = semuaFile(folder).filter((f) => !milikSkrip.includes(path.basename(f)) && !AKHIRAN_DOKUMEN.has(path.extname(f).toLowerCase()) && !mockup(f));
  if (asing.length) throw new Tolak(`Folder fitur berisi file yang bukan dokumen: ${asing.map((f) => path.basename(f)).join(", ")}`);
}

function buatBranch(akar, tujuan) {
  git(["switch", "-c", tujuan], akar);
  console.log(`Branch baru dibuat: ${tujuan}`);
  return tujuan;
}

// Fitur lain yang memiliki branch ini, menurut namanya atau catatan PR-nya.
function pemilikBranch(akar, profil, branch, fitur) {
  const milik = (f) => branchMilikFitur(akar, profil, branch, f);
  const folder = path.join(akar, FOLDER_FITUR);
  if (milik(fitur) || !fs.existsSync(folder)) return null;
  return fs.readdirSync(folder, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== fitur).map((d) => d.name)
    .find((f) => milik(f) || bacaAktif(akar, f)[branch]) ?? null;
}

// Dokumen tidak pernah masuk langsung ke branch utama.
export function siapkanBranch(akar, profil, fitur, bolehBuat = true) {
  const branch = gitAtauNull(["branch", "--show-current"], akar);
  if (!branch) throw new Tolak("Repo sedang tidak berada di branch mana pun.");
  if (!(profil.branchUtama ?? ["main", "master"]).includes(branch)) {
    const pemilik = bolehBuat && gitAtauNull(["cat-file", "-e", `HEAD:${FOLDER_FITUR}/${fitur}`], akar) === null ? pemilikBranch(akar, profil, branch, fitur) : null;
    if (pemilik) {
      const utama = profil.branchUtama?.[0] ?? "main";
      throw new Tolak(`Branch ${branch} dipakai fitur ${pemilik}. Supaya dokumen ${fitur} tidak ikut masuk PR fitur itu, simpan dulu pekerjaan kodenya, jalankan git switch ${utama}, lalu ketik perintah ini lagi. Dokumen yang belum di-commit ikut terbawa. Bila fitur ${pemilik} masih berjalan, ketik /ena-lab-dev-kit:paralel ${fitur} supaya dikerjakan di folder terpisah.`);
    }
    return branch;
  }
  if (!bolehBuat) throw new Tolak(`Gerbang 3 disetujui di branch fitur, bukan di ${branch}.`);
  const tujuan = branchFitur(akar, profil, fitur);
  const ada = (b) => branchSerupa(akar, profil, b);
  const lama = ada(tujuan);
  if (lama) {
    // Dokumen yang sudah ada di branch utama berarti branch lamanya pernah digabung, jadi dipakai branch bernomor.
    if (fs.existsSync(path.join(akar, FOLDER_FITUR, fitur, FILE_SUMBER))) {
      let n = 2;
      while (ada(`${tujuan}-${n}`)) n++;
      return buatBranch(akar, `${tujuan}-${n}`);
    }
    throw new Tolak(`Kamu di ${branch}, padahal branch ${lama} sudah ada. Pindah dulu dengan: ${caraPindah(akar, lama)}`);
  }
  // Branch milik rekan yang belum ada di komputer ini tidak dibuat ulang dengan isi yang berbeda.
  if (gitAtauNull(["cat-file", "-e", `origin/${tujuan}:${FOLDER_FITUR}/${fitur}`], akar) !== null && gitAtauNull(["merge-base", "--is-ancestor", `origin/${tujuan}`, "HEAD"], akar) === null) {
    throw new Tolak(`Branch ${tujuan} sudah ada di server. Pindah dulu dengan: ${caraPindah(akar, tujuan)}`);
  }
  return buatBranch(akar, tujuan);
}

// Menjalankan tulis(), lalu meng-commit dokumennya. Bila gagal, semua file dikembalikan.
// Mengembalikan false bila tidak ada yang berubah.
export function simpanDokumen(akar, fitur, pesan, tulis) {
  const folder = path.join(akar, FOLDER_FITUR, fitur);
  const tracker = path.join(akar, FILE_TRACKER);
  const folderLama = fs.existsSync(folder);
  const cadangan = new Map((folderLama ? semuaFile(folder) : []).map((f) => [f, fs.readFileSync(f)]));
  const trackerLama = fs.existsSync(tracker) ? fs.readFileSync(tracker) : null;
  try {
    tulis(folder, tracker);
    const ikut = [FILE_TRACKER, FOLDER_TEMUAN].filter((f) => fs.existsSync(path.join(akar, f)));
    git(["add", "--", `${FOLDER_FITUR}/${fitur}`, ...ikut, ...TANPA_FILE_SISTEM], akar);
    const akanCommit = daftarStage(akar);
    if (!akanCommit.length) return false;
    const lolos = akanCommit.filter((f) => !bolehCommit(fitur)(f));
    if (lolos.length) throw new Tolak(`Commit dibatalkan karena ada file di luar dokumen: ${lolos.join(", ")}`);
    git(["commit", ...pesan.flatMap((p) => ["-m", p])], akar);
    return true;
  } catch (e) {
    gitAtauNull(["reset", "-q", "--", `${FOLDER_FITUR}/${fitur}`, FILE_TRACKER], akar);
    gitAtauNull(["reset", "-q", "--", FOLDER_TEMUAN], akar);
    if (fs.existsSync(folder)) for (const f of semuaFile(folder)) if (!cadangan.has(f)) fs.rmSync(f);
    for (const [f, isi] of cadangan) fs.writeFileSync(f, isi);
    if (!folderLama) fs.rmSync(folder, { recursive: true, force: true });
    if (trackerLama === null) fs.rmSync(tracker, { force: true });
    else fs.writeFileSync(tracker, trackerLama);
    throw e;
  }
}

// Branch fitur bisa memuat commit kode yang belum dikirim. Bila begitu, manusia yang mengirimnya.
export function kirimDokumen(akar, profil, branch) {
  if (profil.kirimDokumen === false || !gitAtauNull(["remote", "get-url", "origin"], akar)) {
    console.log("Belum dikirim ke server: pengiriman dimatikan atau remote origin tidak ada.");
    return;
  }
  const utama = profil.branchUtama?.[0] ?? "main";
  // Commit yang sudah ada di branch mana pun di server tidak dihitung, misalnya kode PR lain yang sudah digabung.
  const adaServer = [branch, utama].some((b) => gitAtauNull(["rev-parse", "--verify", `refs/remotes/origin/${b}`], akar) !== null);
  const kodeBelumKirim = adaServer
    ? git(["log", "--format=", "--name-only", "-z", "--no-renames", "HEAD", "--not", "--remotes=origin"], akar).split(/[\0\n]/).filter((f) => f && !berkasDokumen(f))
    : null;
  if (kodeBelumKirim === null || kodeBelumKirim.length) {
    console.log(`Belum dikirim ke server, karena branch ini juga membawa commit kode. Kirim dengan perintah ini, atau minta Claude menjalankannya: git push -u origin ${branch}`);
    return;
  }
  try {
    git(["push", "-u", "origin", `HEAD:refs/heads/${branch}`], akar, { timeout: 60000, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } });
    console.log(`Dokumen sudah dikirim ke branch ${branch} di server.`);
  } catch (e) {
    console.log(`Commit tersimpan di komputer ini, tetapi gagal dikirim: ${String(e.stderr || e.message).trim().split("\n").pop()}`);
  }
}
