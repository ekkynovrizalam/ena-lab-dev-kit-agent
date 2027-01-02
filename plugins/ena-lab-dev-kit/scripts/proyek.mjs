// Daftar project di komputer ini, supaya koordinator bisa bekerja dari folder mana pun.
// Project masuk daftar saat pengguna sendiri memakai dev-kit di sana, atau mengenalkannya. Dev-kit tidak mencari folder sendiri.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { daftarFolder, folderUtama } from "./folder.mjs";
import { tulisUtuh } from "./kemajuan.mjs";
import { pusatKoordinasi } from "./koordinasi-data.mjs";
import { FILE_SUMBER, FOLDER_FITUR, Tolak, bacaProfil, gitAtauNull, jalurNyata, statusGerbang } from "./lib.mjs";
import { repoPantauan } from "./papan.mjs";
import { adaFitur, branchMemuat } from "./sumber.mjs";
import { adalahTemuan, rapikanId, semuaTemuan } from "./temuan.mjs";

export const rumahDevKit = () => process.env.DEV_KIT_RUMAH || path.join(os.homedir(), ".config", "ena-lab-dev-kit");
const letak = (nama) => path.join(rumahDevKit(), nama);
const bacaIsi = (nama, bawaan) => {
  try {
    return JSON.parse(fs.readFileSync(letak(nama), "utf8"));
  } catch {
    return bawaan;
  }
};
const tulisIsi = (nama, isi) => tulisUtuh(letak(nama), `${JSON.stringify(isi, null, 2)}\n`);
const kecilkan = (t) => String(t ?? "").toLowerCase();

// Folder yang sudah dipindah atau dihapus dilewati, tanpa membuangnya dari daftar.
export const semuaProyek = () => bacaIsi("proyek.json", []).filter((p) => fs.existsSync(path.join(p.pusat, ".git")) && bacaProfil(p.pusat));

// Nama dari pengguna menang atas nama di profil.
export function kenalkanProyek(akar, nama = null) {
  const pusat = jalurNyata(folderUtama(pusatKoordinasi(akar)));
  const daftar = bacaIsi("proyek.json", []);
  const lama = daftar.find((p) => p.pusat === pusat);
  if (lama && (!nama || lama.nama === nama)) return lama;
  if (nama && daftar.some((p) => p.pusat !== pusat && kecilkan(p.nama) === kecilkan(nama))) throw new Tolak(`Nama ${nama} sudah dipakai project lain.`);
  const bawaan = bacaProfil(pusat).nama;
  const baru = { nama: nama ?? (daftar.some((p) => kecilkan(p.nama) === kecilkan(bawaan)) ? path.basename(pusat) : bawaan), pusat };
  tulisIsi("proyek.json", lama ? daftar.map((p) => (p === lama ? baru : p)) : [...daftar, baru]);
  return baru;
}

export function lupakanProyek(nama) {
  const p = cocokProyek(nama);
  if (p.length !== 1) throw new Tolak(`Project ${nama} tidak ada di daftar.`);
  tulisIsi("proyek.json", bacaIsi("proyek.json", []).filter((x) => x.pusat !== p[0].pusat));
  return p[0];
}

export const jalurRepo = (p) => repoPantauan(p.pusat, bacaProfil(p.pusat)).jalur;
// Pengguna boleh menyebut nama projectnya, nama repo, atau nama foldernya.
export const cocokProyek = (nama) => {
  const semua = semuaProyek();
  const tepat = semua.filter((p) => kecilkan(p.nama) === kecilkan(nama));
  return tepat.length ? tepat : semua.filter((p) => [path.basename(p.pusat), ...[...jalurRepo(p)].flatMap(([n, j]) => [n, path.basename(j)])].some((n) => kecilkan(n) === kecilkan(nama)));
};

export const daftarProyek = () => semuaProyek().map((p) => `- ${p.nama}: ${[...jalurRepo(p)].map(([n, j]) => `${n} (${j})`).join(", ")}`).join("\n") || "Belum ada project. Kenalkan sekali dengan: /ena-lab-dev-kit:koordinasi kenalkan <nama> <folder project inti>";

// Mengartikan "[project] [fitur] [PR atau temuan]" yang diketik pengguna. Bagian yang tidak perlu boleh dilewati.
export function cariPekerjaan(kata, disini = null) {
  // Bila cocok di beberapa project, yang sedang dibuka pengguna didahulukan.
  const utamakan = (ada, pusat) => (ada.length > 1 && ada.find((x) => pusat(x) === disini) ? ada.filter((x) => pusat(x) === disini) : ada);
  let [...sisa] = kata;
  const id = sisa.length && (adalahTemuan(sisa.at(-1)) ? rapikanId(sisa.pop()) : /^[A-Za-z][A-Za-z0-9]{0,7}-\d+$/.test(sisa.at(-1)) && sisa.length > 1 ? sisa.pop().toUpperCase() : null);
  let calon = semuaProyek();
  if (sisa.length > 1 || (sisa.length && adalahTemuan(id) && cocokProyek(sisa[0]).length)) {
    calon = cocokProyek(sisa[0]);
    if (!calon.length) throw new Tolak(`Project ${sisa[0]} belum dikenal. Yang ada:\n${daftarProyek()}`);
    sisa = sisa.slice(1);
  }
  const fitur = sisa[0] ?? null;
  if (adalahTemuan(id)) {
    const ada = utamakan(calon.flatMap((p) => semuaTemuan(p.pusat, bacaProfil(p.pusat)).daftar.filter((t) => t.id === id && (!fitur || t.fitur === fitur)).map((t) => ({ proyek: p, fitur: t.fitur, id, temuan: t }))), (x) => x.proyek.pusat);
    if (ada.length === 1) return ada[0];
    throw new Tolak(ada.length ? `${id} ada di beberapa project: ${ada.map((x) => x.proyek.nama).join(", ")}. Sebutkan projectnya.` : `Temuan ${id} tidak ditemukan${fitur ? ` di fitur ${fitur}` : ""}. Project yang dikenal:\n${daftarProyek()}`);
  }
  if (!fitur) throw new Tolak(`Sebutkan nama fitur atau nomor temuannya. Project yang dikenal:\n${daftarProyek()}`);
  const ada = utamakan(calon.filter((p) => [...jalurRepo(p).values()].some((j) => adaFitur(j, fitur))), (p) => p.pusat);
  if (ada.length === 1) return { proyek: ada[0], fitur, id };
  throw new Tolak(ada.length ? `Fitur ${fitur} ada di beberapa project: ${ada.map((p) => p.nama).join(", ")}. Sebutkan projectnya, misalnya: ${ada[0].nama} ${fitur}` : `Fitur ${fitur} tidak ditemukan. Project yang dikenal:\n${daftarProyek()}`);
}

// Folder yang memuat dokumen asli fitur ini, bukan salinannya. Fitur yang hanya untuk frontend dokumennya ada di repo frontend.
export function asalFitur(pusat, fitur) {
  const folder = [...repoPantauan(pusat, bacaProfil(pusat)).jalur.values()].flatMap((j) => [j, ...daftarFolder(j).map((f) => f.jalur)]);
  const punya = [...new Set(folder)].filter((j) => fs.existsSync(path.join(j, FOLDER_FITUR, fitur, "kebutuhan.md")) && !fs.existsSync(path.join(j, FOLDER_FITUR, fitur, FILE_SUMBER)));
  return punya.find((j) => [1, 2].every((g) => statusGerbang(j, fitur, g).ok)) ?? punya[0] ?? null;
}

export function wajibAsalFitur(pusat, fitur) {
  const asal = asalFitur(pusat, fitur);
  if (asal) return asal;
  for (const j of repoPantauan(pusat, bacaProfil(pusat)).jalur.values()) {
    const branch = branchMemuat(j, fitur);
    if (branch) throw new Tolak(`Dokumen ${fitur} ada di branch ${branch}, yang sedang tidak dibuka. Buka dulu dengan:\ngit -C "${j}" switch ${branch}`);
  }
  throw new Tolak(`Dokumen fitur ${fitur} tidak ditemukan.`);
}

// Sesi koordinator didaftarkan hanya oleh perintah yang diketik pengguna. Di sesi lain, Claude tidak bisa membuat worker.
const MAKS_SESI = 20;
export const bacaKoordinator = (sesi) => (sesi ? bacaIsi("sesi.json", {})[sesi] ?? null : null);
export function catatKoordinator(sesi, folder) {
  if (!sesi) return;
  const semua = { ...bacaIsi("sesi.json", {}), [sesi]: { ...bacaKoordinator(sesi), folder, pada: new Date().toISOString() } };
  tulisIsi("sesi.json", Object.fromEntries(Object.entries(semua).sort(([, a], [, b]) => b.pada.localeCompare(a.pada)).slice(0, MAKS_SESI)));
}

// Yang disimpan hanya nomor dan nama bertanda hubung yang disebut pengguna, bukan isi pesannya.
// Nama fitur harus persis, supaya membahas "susun beranda" tidak dianggap menyebut fitur susun-beranda.
const POLA_PR = /^[a-z][a-z0-9]{0,7}-\d+$/;
const POLA_TEMUAN = /^t-[0-9a-f]{4}$/;
const MAKS_DISEBUT = 200;
// Kabar otomatis dari tugas latar dan agent lain bukan ucapan pengguna.
const KABAR_OTOMATIS = /<(task-notification|agent-message|teammate-message|system-reminder)\b[^]*?<\/\1>/g;
export function catatDisebut(sesi, pesan) {
  const lama = bacaKoordinator(sesi);
  if (!lama) return;
  const kata = [...new Set(kecilkan(pesan).replace(KABAR_OTOMATIS, " ").match(/(?<![\w-])[a-z0-9]+(?:-[a-z0-9]+)+(?![\w-])/g) ?? [])];
  if (!kata.length) return;
  const pr = kata.filter((k) => POLA_PR.test(k) && !POLA_TEMUAN.test(k));
  const disebut = [...new Set([...(lama.disebut ?? []), ...kata.filter((k) => !pr.includes(k))])].slice(-MAKS_DISEBUT);
  // Nomor PR seperti FE-1 dipakai ulang di fitur lain, jadi hanya berlaku sampai pengguna menyebut pekerjaan lain.
  tulisIsi("sesi.json", { ...bacaIsi("sesi.json", {}), [sesi]: { ...lama, disebut, disebutPr: pr } });
}
// Menyebut fitur mencakup semua PR-nya.
export function sudahDisebut({ disebut = [], disebutPr = [] }, kata) {
  const [fitur, id] = [kata.at(-2), kata.at(-1)].map(kecilkan);
  return disebut.includes(id) || (POLA_PR.test(id) && !POLA_TEMUAN.test(id) && (disebutPr.includes(id) || disebut.includes(fitur)));
}

export const folderSemuaProyek = () => semuaProyek().flatMap((p) => [...jalurRepo(p).values()].flatMap((j) => [j, ...daftarFolder(j).map((f) => f.jalur)]));
// Project yang sedang dibuka ikut dihitung, walaupun belum pernah dikenalkan.
export const semuaPusat = (akar) => [...new Set([...(akar ? [jalurNyata(folderUtama(pusatKoordinasi(akar)))] : []), ...semuaProyek().map((p) => p.pusat)])];
export const folderIniProyek = (cwd) => {
  const akar = gitAtauNull(["rev-parse", "--show-toplevel"], cwd);
  return akar && bacaProfil(akar) ? akar : null;
};
