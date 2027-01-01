// Menentukan apakah sebuah jalur berada di luar repo yang dibuka dan belum diizinkan pengguna.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bacaJson, gitAtauNull, jalurNyata } from "./lib.mjs";

const PLUGIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Tempat file pribadi berada. Folder sistem seperti /usr dan /opt tidak perlu izin.
const AREA_PRIBADI = ["/Users", "/home", "/Volumes", "/mnt", "/media"];

// Jalur dibuka sampai lokasi aslinya, supaya symlink tidak bisa dipakai untuk keluar dari folder yang diizinkan.
export function jalurAsli(file) {
  let ada = file;
  const sisa = [];
  while (!fs.existsSync(ada) && path.dirname(ada) !== ada) {
    sisa.unshift(path.basename(ada));
    ada = path.dirname(ada);
  }
  return path.join(jalurNyata(ada), ...sisa);
}

const didalam = (file, folder) => {
  const rel = path.relative(folder, file);
  return rel === "" || (rel !== ".." && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel));
};

export const bukaTilde = (p) => (/^~(?=$|[\\/])/.test(p) ? path.join(os.homedir(), p.slice(1)) : p);

// Satu komputer bisa punya beberapa folder pengaturan Claude, misalnya satu per akun.
const folderClaude = () => process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude");

// Folder sementara milik sesi latar ini sendiri. Claude Code memberikannya ke worker untuk menaruh skrip bantu.
export const folderSementara = (sesi) => (/^[0-9a-f]{8}-/.test(sesi ?? "") ? [path.join(folderClaude(), "jobs", sesi.slice(0, 8), "tmp")] : []);

// Folder yang ditambahkan pengguna lewat /add-dir dan diingat Claude Code, atau yang ditulis di pengaturan pribadinya.
function folderDiizinkan(akar, utama) {
  const daftar = [...new Set([akar, utama])].map((a) => path.join(a, ".claude", "settings.local.json")).concat(path.join(folderClaude(), "settings.json"));
  return daftar.flatMap((f) => {
    const isi = fs.existsSync(f) ? bacaJson(f).permissions?.additionalDirectories : null;
    return Array.isArray(isi) ? isi.map((d) => path.resolve(utama, bukaTilde(d))) : [];
  });
}

export function buatPemeriksa(cwd, tambahan = []) {
  // CLAUDE_PROJECT_DIR tetap menunjuk folder awal walaupun agent sudah pindah folder.
  const awal = process.env.CLAUDE_PROJECT_DIR || cwd;
  const akar = gitAtauNull(["rev-parse", "--show-toplevel"], awal) ?? awal;
  const worktree = (gitAtauNull(["worktree", "list", "--porcelain"], awal) ?? "")
    .split("\n").filter((b) => b.startsWith("worktree ")).map((b) => b.slice(9));
  const claude = folderClaude();
  const boleh = [
    ...tambahan, akar, awal, PLUGIN, os.tmpdir(), ...worktree, ...folderDiizinkan(akar, worktree[0] ?? akar),
    ...["plugins", "skills", "plans"].map((n) => path.join(claude, n)),
    path.join(claude, "projects", path.resolve(awal).replace(/[^A-Za-z0-9]/g, "-")),
  ].map(jalurAsli);
  const rumah = jalurAsli(os.homedir());

  // Mengembalikan jalur aslinya bila perlu izin, atau null bila boleh dibaca.
  return (jalur, dasar = cwd) => {
    const file = jalurAsli(path.resolve(dasar, bukaTilde(jalur)));
    if (boleh.some((b) => didalam(file, b))) return null;
    const pribadi = didalam(file, rumah) || didalam(rumah, file) || didalam(jalurAsli(akar), file) || AREA_PRIBADI.some((a) => didalam(file, a));
    return pribadi ? file : null;
  };
}

export const pesanIzin = (jalur) =>
  `Claude ingin membuka ${jalur}, di luar repo ini. Izinkan hanya bila kamu memang memintanya. ` +
  "Untuk Claude: bila ditolak, tanyakan letak foldernya dan jangan mencarinya sendiri. Untuk izin tetap, pengguna mengetik /add-dir <folder> lalu memilih supaya diingat.";
