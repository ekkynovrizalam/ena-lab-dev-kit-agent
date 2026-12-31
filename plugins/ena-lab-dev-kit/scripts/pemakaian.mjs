// Pemakaian paket Claude: persen batas sesi dan mingguan, dibaca lewat perintah /usage milik Claude Code yang tidak memakai token.
// Dijalankan di latar oleh skrip lain, paling sering sekali setiap lima menit: node pemakaian.mjs <folder project inti>
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { folderCatatan } from "./folder.mjs";
import { tulisUtuh } from "./kemajuan.mjs";
import { bacaKoordinasi } from "./koordinasi-data.mjs";
import { jalankan, jalurNyata, wajibProfil } from "./lib.mjs";
import { pakaiLingkungan } from "./pekerja.mjs";

const SEGAR = 5 * 60000;
const letak = (pusat) => path.join(folderCatatan(pusat), "pemakaian.json");

export function bacaPemakaian(pusat) {
  try {
    const isi = JSON.parse(fs.readFileSync(letak(pusat), "utf8"));
    return (isi.batas ?? []).every((b) => ["sesi", "minggu"].includes(b.nama)) ? isi : null; // Catatan dari versi lama dibaca ulang.
  } catch {
    return null;
  }
}

const BULAN = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const HARI = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

// "9:10 PM", "Jan 5, 2027 at 5pm", "Nov 1, 3pm", atau "Tuesday 5:00 PM", menurut jam laptop. Yang tidak lengkap dibaca sebagai waktu terdekat berikutnya.
export function bacaWaktu(teks, kini = new Date()) {
  const j = teks?.match(/(\d{1,2})(?::(\d{2}))?\s*([ap])m\b/i) ?? teks?.match(/\b(\d{1,2}):(\d{2})\b/);
  if (!j) return null;
  const w = new Date(kini);
  w.setHours(j[3] ? (Number(j[1]) % 12) + (/p/i.test(j[3]) ? 12 : 0) : Number(j[1]), Number(j[2] ?? 0), 0, 0);
  const tgl = teks.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (\d{1,2})\b(?!:)(?:,? (\d{4}))?/i);
  const hari = teks.match(/\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*\b/i);
  if (tgl) {
    w.setFullYear(Number(tgl[3] ?? kini.getFullYear()), BULAN.indexOf(tgl[1].toLowerCase()), Number(tgl[2]));
    if (!tgl[3] && kini - w > 180 * 86400000) w.setFullYear(w.getFullYear() + 1);
  } else if (hari) {
    w.setDate(w.getDate() + ((HARI.indexOf(hari[1].toLowerCase()) - w.getDay() + 7) % 7));
    if (w < kini) w.setDate(w.getDate() + 7);
  } else if (w < kini) w.setDate(w.getDate() + 1);
  return w.toISOString();
}

// Diambil batas sesi dan batas mingguan untuk semua model. Bentuk dasarnya "Current week (all models): 19% used · resets Nov 1, 3pm (Asia/Jakarta)".
// Tambahan seperti "Up to 2x" dan isi yang terpotong ke baris berikutnya dibiarkan lewat, dan batas untuk satu model saja tidak dipakai.
export function uraikan(teks, kini = new Date()) {
  const baris = teks.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "").split(/\r?\n/);
  const hasil = [];
  baris.forEach((b, i) => {
    const jenis = b.match(/^\W*Current (session|week)\b/i)?.[1].toLowerCase();
    if (!jenis) return;
    const sisa = baris.slice(i + 1, i + 4), henti = sisa.findIndex((x) => !x.trim() || /^\W*Current /i.test(x));
    const blok = [b, ...(henti < 0 ? sisa : sisa.slice(0, henti))].join(" ");
    const persen = blok.match(/(\d+(?:\.\d+)?)\s*%(?:\s*(used|left|remaining))?/i);
    if (!persen) return;
    const model = blok.slice(0, persen.index).replace(/^\W*Current (session|week)/i, "").replace(/all models/i, "").replace(/(up to )?\d+(\.\d+)?x( \w+)?/gi, "").match(/\(\s*[a-z][^)]*\)/i);
    const nama = jenis === "session" ? "sesi" : "minggu";
    if ((jenis === "week" && model) || hasil.some((h) => h.nama === nama)) return;
    hasil.push({ nama, persen: /left|remaining/i.test(persen[2] ?? "") ? 100 - Number(persen[1]) : Number(persen[1]), reset: bacaWaktu(blok.match(/resets?\s+(?:at |on )?(.+)/i)?.[1].replace(/\([^)]*\)/g, ""), kini) });
  });
  return hasil;
}

export function segarkanPemakaian(pusat) {
  if (process.env.DEV_KIT_TANPA_LATAR) return;
  const lama = bacaPemakaian(pusat);
  if (lama && Date.now() - new Date(lama.dicoba).getTime() < SEGAR) return;
  // Ditandai dulu, supaya skrip lain yang selesai bersamaan tidak ikut membaca.
  tulisUtuh(letak(pusat), JSON.stringify({ ...lama, dicoba: new Date().toISOString() }));
  spawn(process.execPath, [fileURLToPath(import.meta.url), pusat], { cwd: pusat, detached: true, stdio: "ignore" }).on("error", () => {}).unref();
}

async function ambil(pusat) {
  // Dibaca dari akun yang dipakai worker. Tanpa mode koordinasi, akun terminal ini.
  pakaiLingkungan(Object.values(bacaKoordinasi(pusat)).find((d) => d.aktif)?.lingkungan);
  const r = spawnSync(process.env.DEV_KIT_CLAUDE || "claude", ["-p", "/usage", "--safe-mode", "--no-session-persistence"], { cwd: os.tmpdir(), encoding: "utf8", timeout: 60000, stdio: ["ignore", "pipe", "pipe"], shell: process.platform === "win32" });
  const batas = uraikan(r.stdout ?? "");
  // Baris aslinya disimpan bila ada yang tidak terbaca, supaya sebabnya bisa dicari. Hanya ada di komputer ini.
  const mentah = batas.length < 2 ? (r.stdout || r.stderr || String(r.error ?? "")).split(/\r?\n/).filter((b) => b.trim()).slice(0, 12) : undefined;
  const kini = new Date().toISOString();
  const lama = bacaPemakaian(pusat);
  const akun = process.env.CLAUDE_CONFIG_DIR ? path.basename(process.env.CLAUDE_CONFIG_DIR) : null;
  // Angka lama dari akun yang sama tetap ditampilkan dengan jamnya bila pembacaan ini gagal.
  tulisUtuh(letak(pusat), JSON.stringify(batas.length || !lama?.batas?.length || lama.akun !== akun ? { dicoba: kini, pada: batas.length ? kini : null, akun, batas, mentah } : { ...lama, dicoba: kini, mentah }));
  const [{ susunPapan }, { tulisPapan }] = await Promise.all([import("./papan.mjs"), import("./tulis-papan.mjs")]);
  tulisPapan(susunPapan(pusat, wajibProfil(pusat)));
}

if (process.argv[1] && jalurNyata(process.argv[1]) === jalurNyata(fileURLToPath(import.meta.url))) jalankan(() => ambil(path.resolve(process.argv[2])));
