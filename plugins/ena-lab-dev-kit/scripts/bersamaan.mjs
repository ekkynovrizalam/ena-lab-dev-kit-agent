// Memeriksa apakah PR ini menyentuh file yang sama dengan PR lain yang sedang dikerjakan di folder kerja lain.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { dasarPr, pekerjaanBranchIni } from "./alur.mjs";
import { catatanPeriksa, tulisPeriksa } from "./catatan-periksa.mjs";
import { bacaProfil, berkasDokumen, filePerubahan } from "./lib.mjs";
import { daftarFolder } from "./folder.mjs";
import { berkasPr } from "./urutan.mjs";

const MAKS_TAMPIL = 15;
const asli = (p) => fs.realpathSync(p);
const tulis = (f) => `${f.slice(0, MAKS_TAMPIL).join(", ")}${f.length > MAKS_TAMPIL ? `, dan ${f.length - MAKS_TAMPIL} lainnya` : ""}`;

// Mengembalikan keterangan untuk Claude dan pengguna, atau teks kosong. sudahSelesai berisi nama PR fitur ini yang sudah digabung.
export function kabarBersamaan(akar, fitur, id, sudahSelesai) {
  const rencana = berkasPr(akar, fitur);
  const milikKu = new Set(rencana.get(id) ?? []);
  const pesan = [];
  for (const f of daftarFolder(akar)) {
    if (asli(f.jalur) === asli(akar)) continue;
    const p = pekerjaanBranchIni(f.jalur);
    if (!p.id || (p.fitur === fitur && (sudahSelesai.includes(p.id) || p.id === id))) continue;
    const profil = bacaProfil(f.jalur);
    const dasar = profil && dasarPr(f.jalur, profil, p.fitur)?.dasar;
    const sudah = dasar ? filePerubahan(f.jalur, dasar).filter((x) => !berkasDokumen(x)) : [];
    const milikDia = new Set([...sudah, ...(p.fitur === fitur ? rencana.get(p.id) ?? [] : [])]);
    const sama = [...milikDia].filter((x) => milikKu.has(x));
    const nama = `${p.fitur === fitur ? "" : `${p.fitur} `}${p.id}`;
    const periksa = catatanPeriksa(akar, { fitur, id }, p);
    pesan.push(`- ${nama} di folder ${path.basename(f.jalur)}.${sama.length ? ` FILE YANG SAMA dengan ${id}: ${tulis(sama)}.` : ""}${sudah.length ? ` Yang sudah diubah di sana: ${tulis(sudah)}.` : ""}${periksa ? ` ${tulisPeriksa(periksa)}` : ""}`);
  }
  return pesan.length
    ? `DIKERJAKAN BERSAMAAN:\n${pesan.join("\n")}\nBila ${id} perlu mengubah file yang sama, sampaikan ke pengguna sebelum menulis kode, karena PR yang digabung belakangan harus menyelesaikan bentroknya.`
    : "";
}

// File yang akan bentrok bila branch ini digabung ke ref. Kosong bila tidak ada, atau bila Git di komputer ini belum bisa memeriksanya.
export function bentrokDengan(akar, ref) {
  const r = spawnSync("git", ["merge-tree", "--write-tree", "--name-only", "--no-messages", "HEAD", ref], { cwd: akar, encoding: "utf8" });
  return r.status === 1 ? [...new Set(r.stdout.trim().split("\n").slice(1).filter(Boolean))] : [];
}
