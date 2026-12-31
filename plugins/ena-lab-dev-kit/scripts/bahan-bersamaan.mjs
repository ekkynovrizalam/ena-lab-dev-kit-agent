// Menyiapkan bahan supaya Claude bisa memeriksa di kode apakah sebuah PR aman dikerjakan bersamaan dengan PR lain.
// Yang disalin hanya rencana dan perubahan kode. Agent pemeriksanya hanya bisa membaca, dan tidak bisa membuka folder kerja lain.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { dasarPr, pekerjaanBranchIni } from "./alur.mjs";
import { catatanPeriksa } from "./catatan-periksa.mjs";
import { daftarFolder, folderCatatan, folderTambahan } from "./folder.mjs";
import { FOLDER_FITUR, abaikanDiGit, bacaProfil, berkasDokumen, filePerubahan, git, gitAtauNull, jalurNyata } from "./lib.mjs";
import { berkasPr } from "./urutan.mjs";

export const JUDUL_PERIKSA = "PERIKSA KODE DULU";
const asli = (p) => jalurNyata(p);
const aman = (f) => !berkasDokumen(f) && !/^\.env(\.|$)/.test(path.basename(f));

// Folder yang bisa dibaca agent dari tempat Claude dibuka. Folder Git milik folder kerja tambahan ada di luar jangkauannya.
export function folderBacaan(akar) {
  if (folderTambahan(akar)) abaikanDiGit(akar, "/.claude/dev-kit-diff/");
  const folder = folderTambahan(akar) ? path.join(akar, ".claude", "dev-kit-diff") : folderCatatan(akar);
  fs.mkdirSync(folder, { recursive: true });
  return folder;
}

function tulisDiff(akar, nama, isi) {
  if (!isi.trim()) return null;
  const file = path.join(folderBacaan(akar), nama);
  fs.writeFileSync(file, isi.endsWith("\n") ? isi : `${isi}\n`);
  return file;
}

// Semua perubahan di sebuah folder kerja, termasuk yang belum di-commit dan file baru.
function perubahan(jalur, fitur) {
  const profil = bacaProfil(jalur);
  const dasar = profil && dasarPr(jalur, profil, fitur)?.dasar;
  const file = dasar ? filePerubahan(jalur, dasar).filter(aman) : [];
  if (!file.length) return "";
  const terlacak = new Set(git(["ls-files", "-z"], jalur).split("\0"));
  const baru = file.filter((f) => !terlacak.has(f) && fs.existsSync(path.join(jalur, f)));
  const lama = file.filter((f) => !baru.includes(f));
  return [
    lama.length ? git(["diff", "--no-ext-diff", "--no-color", dasar, "--", ...lama.map((f) => `:(literal)${f}`)], jalur) : "",
    // git diff --no-index keluar dengan kode 1 bila ada perbedaan, jadi hasilnya dibaca langsung.
    ...baru.map((f) => spawnSync("git", ["diff", "--no-ext-diff", "--no-color", "--no-index", "--", "/dev/null", f], { cwd: jalur, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).stdout ?? ""),
  ].join("");
}

function rencana(akar, jalur, fitur) {
  const file = path.join(jalur, FOLDER_FITUR, fitur, "rencana.md");
  if (!fs.existsSync(file)) return "tidak ada";
  if (asli(jalur) === asli(akar)) return file;
  const salinan = path.join(folderBacaan(akar), `rencana-${fitur}.md`);
  fs.copyFileSync(file, salinan);
  return salinan;
}

// akar: folder tempat Claude dibuka. pr: { fitur, id, isi, jalur, asal }. lain: PR yang bisa dimulai tetapi belum dikerjakan.
// Mengembalikan keterangan untuk Claude, atau teks kosong bila tidak ada yang perlu dibandingkan.
export function siapkanBahan(akar, pr, { siap = [], selesai = [], hanyaBaru = false } = {}) {
  const nama = (fitur, id) => (fitur === pr.fitur ? id : `${fitur}/${id}`);
  const lain = daftarFolder(akar).map((f) => ({ ...f, ...pekerjaanBranchIni(f.jalur) }))
    .filter((p) => p.id && !(p.fitur === pr.fitur && (p.id === pr.id || selesai.includes(p.id))))
    .filter((p) => !hanyaBaru || !catatanPeriksa(akar, pr, p));
  const antre = siap.filter((p) => p.id !== pr.id && !lain.some((l) => l.fitur === pr.fitur && l.id === p.id));
  if (!lain.length && !antre.length) return "";
  const berkas = berkasPr(pr.jalur, pr.fitur);
  const tulisBerkas = (id) => (berkas.get(id)?.length ? berkas.get(id).join(", ") : "TIDAK DITULIS di rencana, perlu diperkirakan dari isi rencana dan kode");
  const tertinggal = pr.asal && gitAtauNull(["diff", "--no-ext-diff", "--no-color", `HEAD...${pr.asal}`, "--", ".", ":(exclude)docs"], akar);
  const awal = tertinggal ? tulisDiff(akar, "bersamaan-awal.patch", tertinggal) : null;
  return [
    `${JUDUL_PERIKSA}: ${pr.id} ${pr.isi}`,
    `Rencana: ${rencana(akar, pr.jalur, pr.fitur)}`,
    `File yang akan diubah ${pr.id}: ${tulisBerkas(pr.id)}`,
    "Dibandingkan dengan:",
    ...lain.map((p) => {
      const diff = tulisDiff(akar, `bersamaan-${p.fitur}-${p.id.toLowerCase()}.patch`, perubahan(p.jalur, p.fitur));
      return `- ${nama(p.fitur, p.id)}, sedang dikerjakan di folder ${path.basename(p.jalur)}. ${p.fitur === pr.fitur ? `File di rencana: ${tulisBerkas(p.id)}. ` : `Rencana: ${rencana(akar, p.jalur, p.fitur)}. `}${diff ? `Perubahannya sejauh ini: ${diff}` : "Belum ada kode yang berubah."}`;
    }),
    ...antre.map((p) => `- ${p.id} ${p.isi}, belum dimulai tetapi bisa dikerjakan bersamaan. File di rencana: ${tulisBerkas(p.id)}.`),
    ...(awal ? [`Kode di folder ini belum memuat semua isi titik awal ${pr.id}. Yang belum ada di sini: ${awal}`] : []),
  ].join("\n");
}
