// Menampilkan hanya bagian dokumen yang berubah sejak persetujuan terakhir, supaya persetujuan ulang cepat tetapi tetap dibaca.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { FILE_PERSETUJUAN, FOLDER_FITUR, dokumenGerbang, git, gitAtauNull, sidikFile } from "./lib.mjs";

const BATAS_BARIS = 60;
const sidikTeks = (isi) => createHash("sha256").update(isi.replace(/\r\n/g, "\n")).digest("hex");
const folderCatatan = (akar) => path.join(path.resolve(akar, git(["rev-parse", "--git-dir"], akar).trim()), "dev-kit");
const fileDitinjau = (akar) => path.join(folderCatatan(akar), "ditinjau.json");

function isiDiCommit(akar, commit, file) {
  try {
    return git(["show", `${commit}:${file}`], akar);
  } catch {
    return null;
  }
}

// Isi dokumen saat gerbang ini terakhir disetujui, dicari dari riwayat Git. Null bila belum pernah.
function versiDisetujui(akar, fitur, gerbang) {
  const folder = `${FOLDER_FITUR}/${fitur}`;
  const daftar = (gitAtauNull(["log", "-n", "50", "--format=%H", "--", `${folder}/${FILE_PERSETUJUAN}`], akar) ?? "").split("\n").filter(Boolean);
  let sidik = null;
  const isi = new Map();
  for (const c of daftar) {
    let catatan = null;
    try {
      catatan = JSON.parse(isiDiCommit(akar, c, `${folder}/${FILE_PERSETUJUAN}`) ?? "{}").gerbang?.[gerbang]?.dokumen;
    } catch { /* Catatan lama yang rusak dilewati. */ }
    if (!sidik) {
      if (!catatan) continue;
      sidik = catatan;
    }
    for (const [nama, s] of Object.entries(sidik)) {
      if (isi.has(nama)) continue;
      const teks = isiDiCommit(akar, c, `${folder}/${nama}`);
      if (teks !== null && sidikTeks(teks) === s) isi.set(nama, teks);
    }
    if (isi.size === Object.keys(sidik).length) break;
  }
  return sidik && { sidik, isi };
}

const judulSebelum = (baris, nomor) => {
  for (let i = Math.min(nomor, baris.length) - 1; i >= 0; i--) if (/^#{1,6}\s/.test(baris[i])) return baris[i].replace(/^#+\s*/, "").trim();
  return "bagian awal";
};

// Mengembalikan baris-baris "- lama" dan "+ baru", dikelompokkan menurut judul bagiannya.
function bagianBerubah(lama, baru) {
  const sementara = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-beda-"));
  try {
    const [a, b] = [path.join(sementara, "lama"), path.join(sementara, "baru")];
    fs.writeFileSync(a, lama.replace(/\r\n/g, "\n"));
    fs.writeFileSync(b, baru.replace(/\r\n/g, "\n"));
    const beda = spawnSync("git", ["diff", "--no-index", "--no-ext-diff", "--no-color", "-U0", "--", a, b], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).stdout;
    const barisBaru = baru.replace(/\r\n/g, "\n").split("\n");
    const hasil = [];
    let bagian = null;
    let mulai = false;
    for (const l of beda.split("\n")) {
      const m = l.match(/^@@ -\S+ \+(\d+)/);
      if (m) {
        mulai = true;
        const judul = judulSebelum(barisBaru, Number(m[1]));
        if (judul !== bagian) hasil.push(`  Bagian "${judul}":`);
        bagian = judul;
      } else if (mulai && /^[-+]/.test(l) && l.slice(1).trim()) hasil.push(`    ${l[0]} ${l.slice(1)}`);
    }
    return hasil;
  } finally {
    fs.rmSync(sementara, { recursive: true, force: true });
  }
}

function catatDitinjau(akar, kunci, sidik) {
  const file = fileDitinjau(akar);
  let isi = {};
  try {
    isi = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch { /* Belum ada catatan. */ }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({ ...isi, [kunci]: sidik }, null, 2)}\n`);
}

const sudahDitampilkan = (akar, kunci, sidik) => {
  try {
    return JSON.parse(fs.readFileSync(fileDitinjau(akar), "utf8"))[kunci] === sidik;
  } catch {
    return false;
  }
};

// Mengembalikan { pernah, teks, sudahTampil }. Teks kosong berarti tidak ada yang berubah sejak persetujuan terakhir.
// Setelah teksnya ditampilkan, panggil tandai() supaya isi yang sama bisa disetujui.
export function perubahanDokumen(akar, fitur, gerbang) {
  const lama = versiDisetujui(akar, fitur, gerbang);
  if (!lama) return { pernah: false, teks: "", sudahTampil: false, tandai() {} };
  const folder = path.join(akar, FOLDER_FITUR, fitur);
  const nama = [...new Set([...dokumenGerbang(akar, fitur, gerbang), ...Object.keys(lama.sidik)])];
  const sekarang = Object.fromEntries(nama.map((n) => [n, fs.existsSync(path.join(folder, n)) ? sidikFile(path.join(folder, n)) : null]));
  const keluaran = [];
  for (const n of nama) {
    if (sekarang[n] === (lama.sidik[n] ?? null)) continue;
    if (sekarang[n] === null) keluaran.push(`${n}: dihapus`);
    else if (!lama.sidik[n]) keluaran.push(`${n}: dokumen baru, baca seluruhnya`);
    else if (n.endsWith(".html")) keluaran.push(`${n}: mockup berubah, buka dengan /ena-lab-dev-kit:lihat ${fitur}`);
    else if (!lama.isi.has(n)) keluaran.push(`${n}: berubah, tetapi versi lamanya tidak ditemukan di riwayat Git. Baca seluruhnya`);
    else {
      const bagian = bagianBerubah(lama.isi.get(n), fs.readFileSync(path.join(folder, n), "utf8"));
      keluaran.push(`${n}:`, ...(bagian.length ? bagian : ["  hanya baris kosong yang berubah"]));
    }
  }
  const kunci = `${fitur}/${gerbang}`;
  const sidik = sidikTeks(JSON.stringify(sekarang));
  let teks = keluaran.join("\n");
  const baris = teks.split("\n");
  if (baris.length > BATAS_BARIS) {
    const file = path.join(folderCatatan(akar), `perubahan-${fitur}-${gerbang}.md`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${teks}\n`);
    teks = `${baris.slice(0, BATAS_BARIS).join("\n")}\n... dan ${baris.length - BATAS_BARIS} baris lagi. Selengkapnya di ${file}`;
  }
  return { pernah: true, teks, sudahTampil: sudahDitampilkan(akar, kunci, sidik), tandai: () => catatDitinjau(akar, kunci, sidik) };
}
