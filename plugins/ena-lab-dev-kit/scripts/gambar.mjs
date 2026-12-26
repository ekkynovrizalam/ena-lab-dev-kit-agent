// Memeriksa diagram Mermaid dan mockup layar di dokumen fitur.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { FOLDER_FITUR, daftarMockup, fileSistem } from "./lib.mjs";

const PIHAK_KETIGA = path.join(path.dirname(fileURLToPath(import.meta.url)), "pihak-ketiga");
export const isiPihakKetiga = (nama) => fs.readFileSync(path.join(PIHAK_KETIGA, nama), "utf8");

let mermaid;
// Mermaid dibuat untuk browser. Pemeriksa sintaksnya tidak menyentuh halaman, jadi bisa dijalankan di Node.
function muatMermaid() {
  if (mermaid) return mermaid;
  const dunia = vm.createContext({
    console: { log() {}, info() {}, debug() {}, warn() {}, error() {} },
    setTimeout, clearTimeout, structuredClone, URL, TextEncoder, TextDecoder, queueMicrotask, performance,
  });
  dunia.window = dunia;
  dunia.self = dunia;
  vm.runInContext(isiPihakKetiga("mermaid.min.js"), dunia);
  mermaid = dunia.mermaid;
  return mermaid;
}

// Mengembalikan setiap blok ```mermaid beserta jenis dan nomor barisnya.
export function ambilDiagram(teks) {
  const hasil = [];
  const baris = teks.replace(/\r\n/g, "\n").split("\n");
  for (let i = 0; i < baris.length; i++) {
    const m = baris[i].match(/^\s*(`{3,}|~{3,})\s*mermaid\b/);
    if (!m) continue;
    const mulai = i + 1;
    while (++i < baris.length && !baris[i].trim().startsWith(m[1]));
    const isi = baris.slice(mulai, i).join("\n");
    const tanpaPembuka = isi.replace(/^\s*---\n[\s\S]*?\n\s*---\n/, "").split("\n").find((b) => b.trim() && !b.trim().startsWith("%%")) ?? "";
    hasil.push({ isi, baris: mulai, jenis: tanpaPembuka.trim().split(/[\s;{]/)[0].replace(/-beta$/, "") });
  }
  return hasil;
}

export const dokumenMd = (folder) =>
  fs.readdirSync(folder).filter((f) => f.endsWith(".md") && !fileSistem(f)).sort();

async function salahDiagram(folder, nama) {
  const salah = [];
  for (const d of ambilDiagram(fs.readFileSync(path.join(folder, nama), "utf8"))) {
    try {
      await muatMermaid().parse(d.isi);
    } catch (e) {
      salah.push(`${nama} baris ${d.baris}: diagram ${d.jenis || "kosong"} tidak bisa digambar. ${String(e.message).split("\n").slice(0, 2).join(" ").trim()}`);
    }
  }
  return salah;
}

// Mockup dibuka langsung di browser, jadi tidak boleh menjalankan apa pun atau mengambil isi dari internet.
const LARANGAN_MOCKUP = [
  [/<script\b/i, "berisi <script>"],
  [/<(iframe|object|embed|link|base)\b/i, "berisi elemen yang memuat isi lain"],
  [/<[^>]+\son[a-z]+\s*=/i, "berisi atribut on..."],
  [/javascript:/i, "berisi tautan javascript:"],
  [/<[^>]+\s(src|srcset|poster)\s*=\s*["']?\s*(?!data:)[^"'\s>]/i, "memakai gambar dari luar file. Pakai SVG atau data:"],
  [/<[^>]+\s(href|action|formaction)\s*=\s*["']?\s*(?!#)[^"'\s>]/i, "berisi tautan keluar. Pakai #"],
  [/@import|url\(\s*["']?\s*(?!data:|#)[^"')\s]/i, "mengambil gaya, huruf, atau gambar dari luar file"],
];
const salahMockup = (folder, nama) => {
  const isi = fs.readFileSync(path.join(folder, nama), "utf8");
  return LARANGAN_MOCKUP.filter(([pola]) => pola.test(isi)).map(([, alasan]) => `${nama} ${alasan}.`);
};

// Mengembalikan daftar masalah pada gambar. Daftar kosong berarti semuanya bisa ditampilkan.
export async function periksaGambar(akar, fitur, dokumen) {
  const folder = path.join(akar, FOLDER_FITUR, fitur);
  const salah = [];
  for (const nama of dokumen ?? [...dokumenMd(folder), ...daftarMockup(akar, fitur)]) {
    if (nama.endsWith(".md")) salah.push(...(await salahDiagram(folder, nama)));
    else if (nama.endsWith(".html")) salah.push(...salahMockup(folder, nama));
  }
  return salah;
}

// Gambar yang harus ada sebelum gerbang disetujui pertama kali. Mengembalikan kalimat untuk yang masih kurang.
export function gambarKurang(akar, fitur, gerbang, punyaLayar) {
  const baca = (nama) => fs.readFileSync(path.join(akar, FOLDER_FITUR, fitur, nama), "utf8");
  if (gerbang === 1) {
    const analisis = baca("analisis.md");
    if (/^\s*\**Dilewati\**:/im.test(analisis)) return [];
    const jenis = new Set(ambilDiagram(analisis).map((d) => d.jenis));
    return [
      jenis.has("usecase") ? null : "analisis.md belum punya diagram use case.",
      jenis.has("swimlane") || jenis.has("flowchart") ? null : "analisis.md belum punya diagram proses bisnis.",
    ].filter(Boolean);
  }
  if (gerbang === 2 && punyaLayar && !daftarMockup(akar, fitur).length && !/^\s*\**Mockup\**:\**\s*tidak perlu\s*,\s*\S/im.test(baca("rencana.md"))) {
    return ['Fitur ini punya layar, tetapi folder mockup masih kosong. Bila tampilannya memang tidak berubah, tulis "Mockup: tidak perlu, <alasan>" di rencana.md.'];
  }
  return [];
}
