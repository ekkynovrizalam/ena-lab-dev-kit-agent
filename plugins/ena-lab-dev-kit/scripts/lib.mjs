// Fungsi bersama. Hanya memakai modul bawaan Node, supaya jalan di Windows, Mac, dan Linux.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const FOLDER_FITUR = "docs/fitur";
export const FOLDER_TEMUAN = "docs/temuan";
export const FILE_TRACKER = "TRACKER.md";
export const FILE_PERSETUJUAN = "persetujuan.json";
export const FOLDER_MOCKUP = "mockup";
export const FILE_SUMBER = "sumber.json";
export const FILE_STATUS = "status.md";
export const FILE_PROFIL = ".claude/dev-kit.json";

export const DOKUMEN_UJI = ["hasil-uji.md", "hasil-review.md"];
export const FOLDER_PR = "pr";
export const folderPr = (id) => `${FOLDER_PR}/${id.toLowerCase()}`;

const DOKUMEN_GERBANG = {
  1: ["kebutuhan.md", "analisis.md"],
  2: ["rencana.md"],
  3: DOKUMEN_UJI,
};
export const NAMA_GERBANG = { 1: "Kebutuhan", 2: "Rencana", 3: "Review", 4: "Rilis" };

const FILE_KONTRAK = "kontrak.md";

export class Tolak extends Error {}
// Bukan kesalahan: pengguna perlu membaca pesannya dulu, lalu mengetik perintah yang sama lagi.
export class BacaDulu extends Tolak {}

export function git(args, cwd, opsi = {}) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 256 * 1024 * 1024,
    ...opsi,
  });
}

export function gitAtauNull(args, cwd) {
  try {
    return git(args, cwd).trim();
  } catch {
    return null;
  }
}

// Ejaan jalur seperti yang tercatat di disk. realpathSync biasa membiarkan nama pendek Windows (RUNNER~1) dan huruf
// besar-kecil yang berbeda, sehingga satu folder tampak seperti dua dan pengaman yang membandingkannya lolos.
export const jalurNyata = (p) => fs.realpathSync.native(p);

export function akarRepo(cwd = process.cwd()) {
  const akar = gitAtauNull(["rev-parse", "--show-toplevel"], cwd);
  if (!akar) throw new Tolak("Folder ini bukan repo Git. Buka Claude Code di folder project.");
  return path.resolve(akar);
}

export function bacaJson(file) {
  const teks = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
  try {
    return JSON.parse(teks);
  } catch (e) {
    throw new Tolak(`${path.basename(file)} bukan JSON yang benar: ${e.message}`);
  }
}

export function bacaProfil(akar) {
  const file = path.join(akar, FILE_PROFIL);
  if (!fs.existsSync(file)) return null;
  return bacaJson(file);
}

export function wajibProfil(akar) {
  const profil = bacaProfil(akar);
  if (!profil) {
    throw new Tolak(`Profil ${FILE_PROFIL} belum ada. Jalankan /ena-lab-dev-kit:siapkan dulu.`);
  }
  return profil;
}

export function periksaNamaFitur(nama) {
  if (!nama || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(nama) || nama.length > 60) {
    throw new Tolak(
      `Nama fitur ${nama ? `"${nama}" ` : ""}harus huruf kecil, angka, dan tanda hubung, misalnya: pengingat-tugas`,
    );
  }
  return nama;
}

// Akhir baris disamakan, supaya checkout di Windows tidak membatalkan persetujuan.
export function sidikFile(file) {
  const isi = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  return createHash("sha256").update(isi).digest("hex");
}

export function fileBerisi(file) {
  return fs.existsSync(file) && fs.readFileSync(file, "utf8").trim().length > 0;
}

export function globKeRegex(glob) {
  let r = "";
  const g = glob.replace(/\\/g, "/").replace(/^\.\//, "");
  for (let i = 0; i < g.length; i++) {
    if (g.startsWith("**/", i)) {
      r += "(?:.*/)?";
      i += 2;
    } else if (g.startsWith("**", i)) {
      r += ".*";
      i += 1;
    } else if (g[i] === "*") r += "[^/]*";
    else if (g[i] === "?") r += "[^/]";
    else r += g[i].replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${r}$`);
}

export function cocokGlob(rel, daftar) {
  return daftar.some((g) => globKeRegex(g.endsWith("/") ? `${g}**` : g).test(rel));
}

// Isi persetujuan.json di folder fitur. Catatan setiap PR sejak versi 0.12.0 ada di foldernya masing-masing.
export function catatanFitur(akar, fitur) {
  const file = path.join(akar, FOLDER_FITUR, fitur, FILE_PERSETUJUAN);
  if (!fs.existsSync(file)) return { gerbang: {} };
  const data = bacaJson(file);
  if (!data.gerbang) throw new Tolak(`${FILE_PERSETUJUAN} rusak: bagian "gerbang" tidak ada.`);
  return data;
}

export function bacaPersetujuan(akar, fitur) {
  const data = catatanFitur(akar, fitur);
  const folder = path.join(akar, FOLDER_FITUR, fitur, FOLDER_PR);
  const file = fs.existsSync(folder) ? fs.readdirSync(folder).map((d) => path.join(folder, d, FILE_PERSETUJUAN)).filter((f) => fs.existsSync(f)) : [];
  return file.length ? { ...data, pr: { ...data.pr, ...Object.fromEntries(file.map((f) => bacaJson(f)).map((c) => [c.id, c])) } } : data;
}

// File yang dibuat otomatis oleh Finder dan Windows Explorer. Bukan dokumen dan bukan kode, jadi diabaikan.
const POLA_SISTEM = [".DS_Store", "._*", "Thumbs.db", "desktop.ini"];
export const TANPA_FILE_SISTEM = POLA_SISTEM.map((p) => `:(exclude,glob)**/${p}`);
export const fileSistem = (file) => cocokGlob(path.basename(file), POLA_SISTEM);

export function filePerubahan(akar, dari) {
  const berubah = git(["diff", "--name-only", "-z", "--no-renames", dari, "--"], akar);
  const baru = git(["ls-files", "--others", "--exclude-standard", "-z"], akar);
  return [...new Set([...berubah.split("\0"), ...baru.split("\0")].filter((f) => f && !fileSistem(f)))];
}

// Titik cabang dari branch utama, atau null bila branch utama tidak ditemukan.
export function dasarBranch(akar, profil) {
  const utama = profil?.branchUtama?.[0] ?? "main";
  return gitAtauNull(["merge-base", "HEAD", `origin/${utama}`], akar) ?? gitAtauNull(["merge-base", "HEAD", utama], akar);
}

export function berkasDokumen(rel) {
  return rel === FILE_TRACKER || rel.startsWith(`${FOLDER_FITUR}/`) || rel.startsWith(`${FOLDER_TEMUAN}/`);
}

// Mengabaikan file di clone ini saja, tanpa mengubah .gitignore milik tim.
export function abaikanDiGit(akar, pola) {
  const file = path.resolve(akar, git(["rev-parse", "--git-path", "info/exclude"], akar).trim());
  const lama = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  if (lama.split(/\r?\n/).includes(pola)) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${lama}${lama && !lama.endsWith("\n") ? "\n" : ""}${pola}\n`);
}

// Lingkup ditulis di kebutuhan.md, misalnya "Lingkup: bersama". Tanpa baris itu, fitur dianggap terpisah.
export function lingkupFitur(akar, fitur) {
  const file = path.join(akar, FOLDER_FITUR, fitur, "kebutuhan.md");
  return fs.existsSync(file) ? lingkupDariTeks(fs.readFileSync(file, "utf8")) : "terpisah";
}
export const lingkupDariTeks = (teks) => teks.match(/^\s*\**Lingkup\**:\**\s*([a-z]+)/im)?.[1].toLowerCase() ?? "terpisah";

// Mockup layar, satu file HTML per layar, sebagai jalur relatif dari folder fitur.
export function daftarMockup(akar, fitur) {
  const folder = path.join(akar, FOLDER_FITUR, fitur, FOLDER_MOCKUP);
  if (!fs.existsSync(folder)) return [];
  return fs.readdirSync(folder).filter((f) => f.endsWith(".html") && !fileSistem(f)).sort().map((f) => `${FOLDER_MOCKUP}/${f}`);
}

// Dokumen yang wajib ada dan ikut dikunci saat gerbang disetujui. Kontrak wajib untuk fitur bersama,
// dan ikut dikunci bila ada di fitur terpisah.
export function dokumenGerbang(akar, fitur, gerbang) {
  const wajib = [...(DOKUMEN_GERBANG[gerbang] ?? [])];
  const adaKontrak = fs.existsSync(path.join(akar, FOLDER_FITUR, fitur, FILE_KONTRAK));
  if (Number(gerbang) === 2 && (adaKontrak || lingkupFitur(akar, fitur) === "bersama")) wajib.push(FILE_KONTRAK);
  if (Number(gerbang) === 2) wajib.push(...daftarMockup(akar, fitur));
  return wajib;
}

// Mengembalikan { ok, alasan } untuk satu gerbang. Untuk gerbang 3, id adalah PR yang diperiksa.
export function statusGerbang(akar, fitur, gerbang, id = null) {
  const semua = bacaPersetujuan(akar, fitur);
  const milikPr = Number(gerbang) === 3 && id ? semua.pr?.[id]?.dokumen && semua.pr[id] : null;
  const catatan = milikPr || semua.gerbang[String(gerbang)];
  const judul = `Gerbang ${gerbang} (${NAMA_GERBANG[gerbang]})`;
  if (!catatan) return { ok: false, alasan: `${judul} belum disetujui.` };
  if (milikPr && [1, 2].some((g) => semua.gerbang[g]?.pada > milikPr.pada)) return { ok: false, alasan: `${judul} perlu disetujui ulang karena rencananya berubah setelah ${id} disetujui.` };
  // Yang tercatat saat disetujui ikut diperiksa, supaya dokumen yang dihapus juga ketahuan.
  const wajib = new Set([...(milikPr ? [] : dokumenGerbang(akar, fitur, gerbang)), ...Object.keys(catatan.dokumen ?? {})]);
  for (const nama of wajib) {
    const sidikLama = catatan.dokumen?.[nama];
    const file = path.join(akar, FOLDER_FITUR, fitur, nama);
    if (!sidikLama || !fs.existsSync(file) || sidikFile(file) !== sidikLama) {
      return { ok: false, alasan: `${judul} perlu disetujui ulang karena ${nama} berubah setelah disetujui.` };
    }
  }
  if (Number(gerbang) === 3) {
    if (!catatan.kode || gitAtauNull(["cat-file", "-e", `${catatan.kode}^{commit}`], akar) === null) {
      return { ok: false, alasan: `${judul} perlu disetujui ulang karena commit yang disetujui tidak ditemukan.` };
    }
    const kode = filePerubahan(akar, catatan.kode).filter((f) => !berkasDokumen(f));
    if (kode.length) {
      return { ok: false, alasan: `${judul} perlu disetujui ulang karena kode berubah: ${kode.slice(0, 5).join(", ")}` };
    }
  }
  return { ok: true, alasan: `${judul} disetujui ${catatan.oleh} pada ${catatan.pada}.` };
}

export async function jalankan(fungsi) {
  try {
    await fungsi();
  } catch (e) {
    const pesan = e instanceof BacaDulu ? `BELUM DICATAT: ${e.message}` : e instanceof Tolak ? `DITOLAK: ${e.message}` : `GAGAL: ${e.stderr || e.message}`;
    console.log(pesan);
    process.exit(1);
  }
}

export function masukanHook() {
  return JSON.parse(fs.readFileSync(0, "utf8"));
}

function putuskanHook(keputusan, alasan) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: keputusan,
        permissionDecisionReason: `[ena-lab-dev-kit] ${alasan}`,
      },
    }),
  );
  process.exit(0);
}

export const tolakHook = (alasan) => putuskanHook("deny", alasan);

// Meminta izin pengguna, juga di mode otomatis.
export const tanyaHook = (alasan) => putuskanHook("ask", alasan);
