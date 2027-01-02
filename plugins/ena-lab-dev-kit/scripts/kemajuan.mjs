// Menyimpan apa yang sedang dikerjakan: tahap, langkah, sesi Claude, dan riwayatnya.
// Semua ada di .git/dev-kit di setiap clone, dipakai bersama oleh semua folder kerjanya, dan ditulis sebelum pekerjaan dimulai, sehingga tetap terbaca setelah crash.
import fs from "node:fs";
import path from "node:path";
import { denganKunci, folderCatatan } from "./folder.mjs";
import { bacaPersetujuan, gitAtauNull } from "./lib.mjs";
import { branchSekarang, bacaAktif } from "./pr-aktif.mjs";

export const MENIT_TANPA_KABAR = 10;
export const TANPA_PR = "-";
const MAKS_RIWAYAT = 500;
const TAHAP = ["kebutuhan", "analisis", "rencana", "bangun", "uji", "review"];

// Ditulis lewat file sementara, supaya crash di tengah penulisan tidak merusak catatan lama.
export function tulisUtuh(file, isi) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const sementara = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(sementara, isi);
  fs.renameSync(sementara, file);
}

// Catatan yang rusak dianggap kosong. Isinya hanya bantuan, jadi tidak boleh menghentikan pekerjaan.
function bacaCatatan(file, bawaan) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return bawaan;
  }
}

const fileKemajuan = (akar) => path.join(folderCatatan(akar), "kemajuan.json");
export const bacaKemajuan = (akar) => bacaCatatan(fileKemajuan(akar), {});

export function ubahKemajuan(akar, fitur, pr, ubah) {
  denganKunci(akar, "kemajuan", () => {
    const semua = bacaKemajuan(akar);
    const lama = semua[fitur]?.[pr] ?? { langkah: [] };
    semua[fitur] = { ...semua[fitur], [pr]: { ...lama, ...ubah(lama) } };
    tulisUtuh(fileKemajuan(akar), `${JSON.stringify(semua, null, 2)}\n`);
  });
}

export const prAktif = (akar, fitur) => bacaAktif(akar, fitur)[branchSekarang(akar)] ?? TANPA_PR;

export function catatRiwayat(akar, isi) {
  const file = path.join(folderCatatan(akar), "riwayat.jsonl");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, `${JSON.stringify({ pada: new Date().toISOString(), ...isi })}\n`);
  const baris = fs.readFileSync(file, "utf8").trimEnd().split("\n");
  if (baris.length > MAKS_RIWAYAT * 2) tulisUtuh(file, `${baris.slice(-MAKS_RIWAYAT).join("\n")}\n`);
}

export function bacaRiwayat(akar) {
  const file = path.join(folderCatatan(akar), "riwayat.jsonl");
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, "utf8").split("\n").flatMap((b) => {
    try {
      return b ? [JSON.parse(b)] : [];
    } catch {
      return []; // Baris terakhir bisa terpotong bila komputernya mati.
    }
  });
}

const fileSesi = (akar, id) => path.join(folderCatatan(akar), "sesi", `${String(id || "tanpa-id").replace(/[^\w-]/g, "_")}.json`);
export const bacaSesi = (akar, id) => bacaCatatan(fileSesi(akar, id), null);
export const tulisSesi = (akar, id, isi) => tulisUtuh(fileSesi(akar, id), JSON.stringify(isi));

function semuaSesi(akar) {
  const folder = path.dirname(fileSesi(akar, "x"));
  return fs.existsSync(folder) ? fs.readdirSync(folder).filter((f) => f.endsWith(".json")).map((f) => bacaCatatan(path.join(folder, f), null)).filter(Boolean) : [];
}

// Sesi terakhir untuk setiap fitur dan PR di satu clone.
export function sesiTerakhir(akar) {
  const hasil = new Map();
  for (const s of semuaSesi(akar).sort((a, b) => a.terakhir.localeCompare(b.terakhir))) hasil.set(`${s.fitur} ${s.pr}`, s);
  return hasil;
}

export const lamaDiam = (sesi) => (Date.now() - Date.parse(sesi.terakhir)) / 60000;

// Nomor proses Claude hanya dipercaya bila sudah terlihat sama di dua kejadian, karena sebagian sistem menjalankan hook lewat proses perantara.
function prosesMati(sesi) {
  if (!sesi.prosesPasti) return false;
  try {
    process.kill(sesi.proses, 0);
    return false;
  } catch (e) {
    return e.code === "ESRCH";
  }
}

export const terputus = (sesi) =>
  ["terputus", "gagal"].includes(sesi?.keadaan) || (sesi?.keadaan === "bekerja" && (prosesMati(sesi) || lamaDiam(sesi) > MENIT_TANPA_KABAR));

// Sesi lain yang masih bekerja di folder kerja ini. Dua sesi di satu folder akan saling mengubah file dan branch.
export const sesiLainDiFolder = (akar, id) => semuaSesi(akar).find((s) => s.id !== id && s.folder === akar && s.keadaan === "bekerja" && !terputus(s)) ?? null;

// Claude lain yang memegang folder ini untuk fitur lain, walaupun sedang menunggu pengguna. Pindah branch akan mengubah file di bawahnya.
export const sesiFiturLain = (akar, id, fitur) => semuaSesi(akar).find((s) => s.id !== id && s.folder === akar && s.fitur !== fitur && ["bekerja", "menunggu"].includes(s.keadaan) && !prosesMati(s) && lamaDiam(s) < 720) ?? null;

// Claude yang masih terbuka di folder ini, termasuk yang sedang menunggu pengguna. Catatan yang sudah setengah hari diam dianggap sudah ditutup.
export const claudeTerbuka = (akar) => semuaSesi(akar).some((s) => s.folder === akar && ["bekerja", "menunggu"].includes(s.keadaan) && !prosesMati(s) && lamaDiam(s) < 720);

export const TANDA_LANGKAH = { antre: "○", diproses: "✱", selesai: "✓" };
export const tulisLangkah = (langkah) => langkah.map((l, i) => `${TANDA_LANGKAH[l.status]} ${i + 1}. ${l.nama}`).join("\n");
export const jam = (pada) => new Date(pada).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function sebabTerputus(sesi) {
  if (sesi.keadaan === "gagal") return `Claude berhenti karena kesalahan pada ${jam(sesi.terakhir)}`;
  if (sesi.keadaan === "terputus") return `Sesi ditutup saat masih bekerja pada ${jam(sesi.terakhir)}`;
  if (prosesMati(sesi)) return `Claude mati mendadak, terakhir aktif ${jam(sesi.terakhir)}`;
  return `Tidak ada kabar sejak ${jam(sesi.terakhir)}`;
}

// Dipanggil saat pengguna memulai tahap. Mengembalikan keterangan untuk Claude tentang pekerjaan sebelumnya.
export function mulaiTahap(akar, id, tahap, fitur) {
  if (!TAHAP.includes(tahap)) return "";
  const pr = ["bangun", "uji", "review"].includes(tahap) ? prAktif(akar, fitur) : TANPA_PR;
  const lama = sesiTerakhir(akar).get(`${fitur} ${pr}`);
  const { langkah = [] } = bacaKemajuan(akar)[fitur]?.[pr] ?? {};
  const pesan = [];
  if (lama && lama.id !== id && lama.keadaan === "bekerja" && !terputus(lama)) {
    pesan.push(`PERHATIKAN: sesi Claude lain mungkin masih mengerjakan ini (tahap ${lama.tahap}, terakhir aktif ${jam(lama.terakhir)}). Tanyakan ke pengguna sebelum mengubah file.`);
  } else if (terputus(lama)) {
    const belum = (gitAtauNull(["status", "--porcelain"], akar) ?? "").split("\n").filter(Boolean);
    pesan.push([
      `PEKERJAAN SEBELUMNYA TERPUTUS di tahap ${lama.tahap}. ${sebabTerputus(lama)}.`,
      lama.file ? `File terakhir yang diubah: ${lama.file}` : "",
      belum.length ? `Perubahan yang belum di-commit:\n${belum.slice(0, 20).join("\n")}` : "Tidak ada perubahan yang belum di-commit.",
    ].filter(Boolean).join("\n"));
  }
  if (langkah.length && tahap === "bangun") pesan.push(`Langkah PR ini:\n${tulisLangkah(langkah)}`);
  const pada = new Date().toISOString();
  tulisSesi(akar, id, { id, folder: akar, fitur, pr, tahap, keadaan: "bekerja", mulai: pada, terakhir: pada, proses: process.ppid });
  ubahKemajuan(akar, fitur, pr, () => ({ tahap }));
  return pesan.join("\n\n");
}

// Gerbang 3 yang sudah disetujui mengakhiri tahap review untuk PR itu.
export const lolosGerbang3 = (akar, fitur, pr) => (pr === TANPA_PR ? Boolean(bacaPersetujuan(akar, fitur).gerbang[3]) : Boolean(bacaPersetujuan(akar, fitur).pr?.[pr]));
