// Menampilkan papan, dokumen, dan gambar di Herdr desktop. Pilihan, dan dipasang hanya bila pengguna mengetik perintahnya.
//   node herdr.mjs            memasang panel untuk project ini, lalu membukanya
//   node herdr.mjs lepas      melepas project ini dari panel
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { folderCatatan, folderUtama } from "./folder.mjs";
import { TANPA_PR, tulisUtuh } from "./kemajuan.mjs";
import { pusatKoordinasi } from "./koordinasi-data.mjs";
import { bacaPemakaian, segarkanPemakaian } from "./pemakaian.mjs";
import { perintahClaude } from "./pekerja.mjs";
import { semuaProyek } from "./proyek.mjs";
import { Tolak, akarRepo, jalankan, jalurNyata, wajibProfil } from "./lib.mjs";

const SKRIP = path.dirname(fileURLToPath(import.meta.url));
const PANEL = "ena-dev-kit";

const rumahHerdr = () => process.env.HERDR_APP_HOME || path.join(os.homedir(), ".config", "herdr-app");
const letakCatatan = (pusat) => path.join(folderCatatan(pusat), "herdr.json");

function panggil(...arg) {
  const mac = ["/Applications", path.join(os.homedir(), "Applications")].map((f) => path.join(f, "Herdr.app", "Contents", "MacOS", "Herdr"));
  const program = process.env.DEV_KIT_HERDR || mac.find((f) => fs.existsSync(f)) || "herdr-app";
  const r = spawnSync(program, arg, { encoding: "utf8", timeout: 8000 });
  return { ok: r.status === 0, teks: r.stdout ?? "" };
}

// Folder data project ini di rumah Herdr, atau null bila panelnya tidak dipasang.
export function folderHerdr(pusat) {
  const file = letakCatatan(pusat);
  if (!fs.existsSync(file)) return null;
  const { rumah, proyek, lepas } = JSON.parse(fs.readFileSync(file, "utf8"));
  return !lepas && fs.existsSync(path.join(rumah, "mods", PANEL)) ? { rumah, proyek, folder: path.join(rumah, PANEL, proyek) } : null;
}

// Riwayat terbaru, ditambah riwayat lengkap setiap worker yang masih tampil supaya awalnya tidak hilang terdorong pekerjaan lain.
const milikWorker = (r, w) => r.fitur === w.fitur && r.pr === (w.wawancara ? TANPA_PR : w.id);
const riwayatPanel = (riwayat, worker) => riwayat.filter((r, i) => i < 120 || worker.some((w) => w.keadaan !== "selesai" && milikWorker(r, w)));

// Letak Node ikut dicatat, karena aplikasi desktop tidak selalu memakai PATH yang sama dengan terminal.
export function tulisPapanHerdr({ inti, pusat: letak, jalur, kartu, tugas, github, riwayat, koordinasi }) {
  // Papan bisa disusun dari folder worker. Yang ditulis tetap folder utama project intinya.
  const pusat = jalurNyata(folderUtama(letak));
  const tujuan = folderHerdr(pusat);
  if (!tujuan) return;
  tulisUtuh(path.join(tujuan.folder, "papan.json"), JSON.stringify({
    inti, nama: semuaProyek().find((p) => p.pusat === pusat)?.nama ?? inti, pusat, skrip: SKRIP, node: process.execPath, pada: new Date().toISOString(), repo: [...jalur.keys()], pemakaian: bacaPemakaian(pusat), claude: perintahClaude(), akun: process.env.CLAUDE_CONFIG_DIR ?? null,
    kartu: kartu.map(({ kolom, repo, fitur, id, isi, status, tahap, langkah, terputus, kabar, buka, letak, aksi, tingkat }) => ({ kolom, repo, fitur, id, judul: isi, status, tahap, langkah, terputus, kabar, buka, letak, aksi, tingkat })), tugas, github,
    riwayat: riwayatPanel(riwayat, koordinasi.worker).map(({ pada, repo, fitur, pr, jenis, teks }) => ({ pada, repo, fitur, pr, jenis, teks })), ...koordinasi,
  }));
  segarkanPemakaian(pusat);
}

// Terminal di Herdr membawa penanda ini. Pengguna yang bekerja di sana diberi tahu bila panelnya belum dipasang.
export const saranHerdr = (pusat) => (process.env.HC_TERMINAL_ID && !folderHerdr(pusat) ? "Kamu bekerja di Herdr, tetapi panelnya belum dipasang untuk project ini. Untuk menampilkannya di Herdr, ketik: /ena-lab-dev-kit:herdr" : "");

const terpilih = () => JSON.parse(panggil("status").teks || "{}").layout ?? null;

// Mengembalikan false bila panelnya tidak dipasang atau jendelanya tertutup, supaya pemanggil memakai browser.
// Panel di jendela itu sendiri yang membaca tampil.json, lalu membuka board atau dokumennya.
export function bukaDiHerdr(pusat, tampil) {
  const tujuan = folderHerdr(pusat);
  if (!tujuan || !panggil("ls").ok) return false;
  tulisUtuh(path.join(tujuan.folder, "tampil.json"), JSON.stringify({ ...tampil, pada: Date.now() }));
  return panggil("do", "layout.switch", JSON.stringify({ name: PANEL })).ok;
}

const letakDaftar = (rumah) => path.join(rumah, PANEL, "proyek.json");
const bacaDaftar = (rumah) => (fs.existsSync(letakDaftar(rumah)) ? JSON.parse(fs.readFileSync(letakDaftar(rumah), "utf8")) : []);

// Susunan yang dipakai pengguna sebelum memasang, supaya bisa dikembalikan saat dilepas.
function susunanLama(rumah) {
  try {
    const kini = terpilih();
    if (typeof kini === "string" && kini !== PANEL) return kini;
  } catch { /* Jendelanya tertutup. */ }
  return null;
}

// Tab dari versi pertama panel, yang kini digantikan board di kanan.
function tutupTabLama(proyek) {
  try {
    const nama = `Dev-kit ${proyek.replace(/-[0-9a-f]{6}$/, "")}`;
    for (const t of JSON.parse(panggil("ls").teks || "{}").spaces?.flatMap((s) => (s.tabs.length > 1 ? s.tabs : [])) ?? []) {
      if (t.name === nama) panggil("do", "tab.close", JSON.stringify({ id: t.id, confirmed: true }));
    }
  } catch { /* Tab lama bisa ditutup sendiri oleh pengguna. */ }
}

// Mencatat satu project di panel yang sudah terpasang.
function daftarkan(pusat, rumah, sebelumnya) {
  const tanda = crypto.createHash("sha256").update(jalurNyata(pusat)).digest("hex").slice(0, 6);
  const nama = wajibProfil(pusat).nama.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project";
  const proyek = `${nama}-${tanda}`;
  tulisUtuh(letakCatatan(pusat), JSON.stringify({ rumah, proyek, sebelumnya }));
  tulisUtuh(letakDaftar(rumah), JSON.stringify([...new Set([...bacaDaftar(rumah), proyek])]));
  return proyek;
}

const letakKoordinator = (rumah) => path.join(rumah, PANEL, "koordinator.json");
const bacaLetakKoordinator = (rumah) => (fs.existsSync(letakKoordinator(rumah)) ? JSON.parse(fs.readFileSync(letakKoordinator(rumah), "utf8")) : null);
// terminal: nomor terminal Herdr tempat sesi koordinator berjalan, atau null bila tidak ada yang aktif.
const catatLetakKoordinator = (rumah, isi) => tulisUtuh(letakKoordinator(rumah), JSON.stringify({ terminal: null, claude: perintahClaude(), akun: process.env.CLAUDE_CONFIG_DIR ?? null, path: process.env.PATH ?? null, ...isi }));

// Dipanggil saat pengguna mengetik di sesi koordinator, dan saat sesi itu ditutup.
export function tandaiKoordinator(folder, aktif) {
  const terminal = process.env.HC_TERMINAL_ID, rumah = rumahHerdr(), lama = terminal ? bacaLetakKoordinator(rumah) : null;
  if (!lama || (lama.terminal === terminal) === aktif) return;
  catatLetakKoordinator(rumah, { ...lama, ...(aktif ? { folder, terminal } : { terminal: null }) });
}

// Panel berjalan di aplikasi desktop, jadi PATH dan akun Claude diambil dari terminal koordinator.
export function lingkunganPanel() {
  const { akun, path: PATH } = bacaLetakKoordinator(rumahHerdr()) ?? {};
  return { ...(PATH ? { PATH } : {}), ...(akun === undefined ? {} : { CLAUDE_CONFIG_DIR: akun }) };
}

// Semua project yang dikenal koordinator tampil di panel, kecuali yang pernah dilepas pengguna. folder: tempat sesi koordinator dibuka.
export async function samakanHerdr(folder) {
  const rumah = rumahHerdr();
  if (!fs.existsSync(path.join(rumah, "mods", PANEL)) || !bacaDaftar(rumah).length) return;
  catatLetakKoordinator(rumah, { folder: jalurNyata(folder), terminal: process.env.HC_TERMINAL_ID ?? null });
  const [{ susunPapan }, { tulisPapan }] = await Promise.all([import("./papan.mjs"), import("./tulis-papan.mjs")]);
  for (const { pusat } of semuaProyek()) {
    if (!fs.existsSync(letakCatatan(pusat))) daftarkan(pusat, rumah, "main");
    if (folderHerdr(pusat)) tulisPapan(susunPapan(pusat, wajibProfil(pusat)));
  }
}

function pasang(pusat) {
  const rumah = rumahHerdr();
  if (!fs.existsSync(rumah)) throw new Tolak(`Herdr desktop belum pernah dibuka di komputer ini, karena folder ${rumah} belum ada. Pasang dan buka Herdr sekali, lalu ketik perintah ini lagi. Caranya ada di PANDUAN.md bagian "Memakai Herdr".`);
  const sebelumnya = fs.existsSync(letakCatatan(pusat)) ? JSON.parse(fs.readFileSync(letakCatatan(pusat), "utf8")).sebelumnya : null;
  const asal = path.join(SKRIP, "..", "herdr");
  const mod = path.join(rumah, "mods", PANEL);
  fs.mkdirSync(mod, { recursive: true });
  fs.cpSync(path.join(asal, PANEL), mod, { recursive: true });
  tulisUtuh(path.join(rumah, "themes", `${PANEL}.json`), fs.readFileSync(path.join(asal, "tema.json"), "utf8"));
  const proyek = daftarkan(pusat, rumah, susunanLama(rumah) ?? sebelumnya ?? "main");
  // Catatan yang sudah ada menang. Yang belum tertulis, misalnya dari versi lama, dilengkapi.
  catatLetakKoordinator(rumah, { folder: jalurNyata(pusat), ...bacaLetakKoordinator(rumah) });
  // Susunan ditulis terakhir, karena Herdr langsung memuat panel yang disebut di dalamnya.
  tulisUtuh(path.join(rumah, "layouts", `${PANEL}.json`), fs.readFileSync(path.join(asal, "susunan.json"), "utf8"));
  tutupTabLama(proyek);
  return mod;
}

function lepas(pusat) {
  const tujuan = folderHerdr(pusat);
  if (!tujuan) return console.log("Panel Herdr memang tidak terpasang untuk project ini.");
  const { sebelumnya = "main" } = JSON.parse(fs.readFileSync(letakCatatan(pusat), "utf8"));
  const sisa = bacaDaftar(tujuan.rumah).filter((p) => p !== tujuan.proyek);
  if (!sisa.length) {
    panggil("do", "layout.switch", JSON.stringify({ name: sebelumnya }));
    fs.rmSync(path.join(tujuan.rumah, "layouts", `${PANEL}.json`), { force: true });
    fs.rmSync(path.join(tujuan.rumah, "themes", `${PANEL}.json`), { force: true });
  }
  tulisUtuh(letakDaftar(tujuan.rumah), JSON.stringify(sisa));
  fs.rmSync(tujuan.folder, { recursive: true, force: true });
  tulisUtuh(letakCatatan(pusat), JSON.stringify({ lepas: true }));
  if (!sisa.length) fs.rmSync(letakKoordinator(tujuan.rumah), { force: true });
  console.log(`Project ini dilepas dari Herdr. pantau dan lihat kembali memakai browser.${sisa.length ? " Susunan dev-kit tetap ada untuk project lain." : " Tampilan Herdr kembali seperti sebelum dipasang."}`);
}

if (process.argv[1] && jalurNyata(process.argv[1]) === jalurNyata(fileURLToPath(import.meta.url))) {
  jalankan(async () => {
    const akar = akarRepo();
    const profil = wajibProfil(akar);
    const pusat = pusatKoordinasi(akar, profil);
    if (process.argv[2] === "lepas") return lepas(pusat);
    const mod = pasang(pusat);
    // Diimpor di sini, karena penulis papan juga memakai file ini.
    const [{ susunPapan }, { tulisPapan }] = await Promise.all([import("./papan.mjs"), import("./tulis-papan.mjs")]);
    tulisPapan(susunPapan(akar, profil));
    for (const p of semuaProyek()) if (p.pusat !== pusat && folderHerdr(p.pusat)) tulisPapan(susunPapan(p.pusat, wajibProfil(p.pusat)));
    console.log(`PANEL HERDR TERPASANG di ${mod}\nTampilan Herdr berganti ke susunan "Dev-kit": koordinator dan worker di kiri, sesi Claude di tengah, board di kanan. Susunan lama tidak dihapus.\nPanel membaca papan dan dokumen project ini. Skrip dan sesi Claude dijalankan hanya saat kamu menekan tombol atau barisnya.`);
    console.log(bukaDiHerdr(pusat, { bagian: "ringkas" }) ? "Susunannya sudah tampil di jendela Herdr." : "Jendela Herdr sedang tidak terbuka. Buka Herdr, lalu ketik /ena-lab-dev-kit:pantau.");
    console.log("Mulai sekarang pantau dan lihat tampil di Herdr bila jendelanya terbuka, dan di browser bila tidak.\nUntuk melepas: /ena-lab-dev-kit:herdr lepas");
  });
}
