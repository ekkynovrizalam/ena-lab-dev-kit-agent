// Satu repo bisa dibuka di beberapa folder kerja sekaligus (git worktree), masing-masing dengan branch sendiri.
// Catatan dev-kit disimpan di folder Git bersama, supaya semua folder kerja melihat pekerjaan yang sama.
import fs from "node:fs";
import path from "node:path";
import { Tolak, git, gitAtauNull, jalurNyata } from "./lib.mjs";

const ingat = new Map();
function letakGit(akar) {
  if (!ingat.has(akar)) {
    const [sendiri, bersama] = git(["rev-parse", "--git-dir", "--git-common-dir"], akar).trim().split(/\r?\n/).map((p) => path.resolve(akar, p));
    ingat.set(akar, { sendiri, bersama });
  }
  return ingat.get(akar);
}

export const folderCatatan = (akar) => path.join(letakGit(akar).bersama, "dev-kit");
// Untuk hal yang hanya berlaku di folder kerja ini, misalnya halaman tinjau.
export const folderCatatanSendiri = (akar) => path.join(letakGit(akar).sendiri, "dev-kit");
export const folderTambahan = (akar) => letakGit(akar).sendiri !== letakGit(akar).bersama;
export const folderUtama = (akar) => (folderTambahan(akar) && path.basename(letakGit(akar).bersama) === ".git" ? path.dirname(letakGit(akar).bersama) : akar);

const asli = (p) => (fs.existsSync(p) ? jalurNyata(p) : path.resolve(p));
export function samaRepo(a, b) {
  if (asli(a) === asli(b)) return true;
  try {
    return asli(letakGit(a).bersama) === asli(letakGit(b).bersama);
  } catch {
    return false; // Salah satunya bukan repo Git.
  }
}

// Semua folder kerja repo ini yang masih ada: [{ jalur, branch }]. Yang pertama adalah folder utamanya.
export function daftarFolder(akar) {
  return (gitAtauNull(["worktree", "list", "--porcelain"], akar) ?? "").split(/\r?\n\r?\n/).filter(Boolean).map((blok) => ({
    jalur: path.resolve(blok.match(/^worktree (.*)$/m)?.[1] ?? akar), branch: blok.match(/^branch refs\/heads\/(.*)$/m)?.[1] ?? null,
  })).filter((f) => fs.existsSync(f.jalur));
}

// Folder kerja lain yang sedang membuka branch ini, atau null.
export const folderBranch = (akar, branch) => daftarFolder(akar).find((f) => f.branch === branch && asli(f.jalur) !== asli(akar))?.jalur ?? null;

export const kutip = (p) => (/^[\w@%+=:,./-]+$/.test(p) ? p : `"${p.replace(/(["$`\\])/g, process.platform === "win32" ? "$1" : "\\$1")}"`);

// Git menolak membuka satu branch di dua folder, jadi pengguna diarahkan ke folder yang sudah membukanya.
export function caraPindah(akar, branch) {
  const lain = folderBranch(akar, branch);
  return lain ? `cd ${kutip(lain)}` : `git switch ${branch}`;
}

const tidur = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const hidup = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code !== "ESRCH";
  }
};

// Mengunci sebuah pekerjaan supaya tidak dijalankan dua terminal sekaligus. Kunci milik proses yang sudah mati diambil alih.
// Mengembalikan fungsi untuk membukanya. Kunci juga terbuka sendiri saat proses ini selesai.
export function pegangKunci(akar, nama, tunggu = 60000) {
  const file = path.join(folderCatatan(akar), `${nama}.kunci`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const batas = Date.now() + tunggu;
  for (;;) {
    try {
      fs.writeFileSync(file, String(process.pid), { flag: "wx" });
      break;
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
      let isi = "";
      let umur = 0;
      try {
        isi = fs.readFileSync(file, "utf8");
        umur = Date.now() - fs.statSync(file).mtimeMs;
      } catch { /* Baru saja dibuka proses lain. */ }
      if (isi ? !hidup(Number(isi)) : umur > 5000) {
        // Diganti namanya dulu, supaya dua proses yang sama-sama menunggu tidak saling menghapus kunci baru.
        const buang = `${file}.${process.pid}`;
        try {
          fs.renameSync(file, buang);
          if (fs.readFileSync(buang, "utf8") !== isi) fs.renameSync(buang, file);
          else fs.rmSync(buang, { force: true });
        } catch { /* Sudah diambil proses lain. */ }
      } else if (Date.now() > batas) throw new Tolak("Terminal lain sedang menyiapkan pekerjaan di repo ini. Tunggu sebentar, lalu ketik perintah yang sama lagi.");
      else tidur(40);
    }
  }
  const buka = () => {
    process.removeListener("exit", buka);
    try {
      if (fs.readFileSync(file, "utf8") === String(process.pid)) fs.rmSync(file);
    } catch { /* Sudah terbuka. */ }
  };
  process.on("exit", buka);
  return buka;
}

export function denganKunci(akar, nama, fungsi) {
  const buka = pegangKunci(akar, nama, 10000);
  try {
    return fungsi();
  } finally {
    buka();
  }
}

// Folder yang dibuka khusus untuk menyusun satu fitur: [{ jalur, fitur }]. Tidak memakai jatah folder worker, karena tidak menjalankan aplikasi.
export const fileFolderWawancara = (akar) => path.join(folderCatatan(akar), "folder-wawancara.json");
export function folderWawancara(akar) {
  const file = fileFolderWawancara(akar);
  const catatan = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : [];
  return daftarFolder(akar).flatMap((f) => {
    const milik = catatan.find((c) => asli(c.jalur) === asli(f.jalur));
    return milik ? [{ ...f, fitur: milik.fitur }] : [];
  });
}
// Folder tempat dokumen fitur ini disusun, bila bukan folder yang sedang dibuka.
export const folderFitur = (akar, fitur) => folderWawancara(akar).find((f) => f.fitur === fitur && asli(f.jalur) !== asli(akar))?.jalur ?? null;
