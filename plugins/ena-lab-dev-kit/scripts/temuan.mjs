// Temuan di luar rencana PR yang sedang dikerjakan. Satu file per temuan di docs/temuan/, dengan nama yang sama di semua branch.
// Salinannya disimpan di folder Git, supaya tidak hilang saat pindah atau menghapus branch.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { adalahAkhir, pakaiKumpul, refPengumpul } from "./alur.mjs";
import { daftarFolder, folderCatatan, samaRepo } from "./folder.mjs";
import { adaRincian } from "./celah.mjs";
import { FOLDER_TEMUAN, Tolak, abaikanDiGit, bacaProfil, git, gitAtauNull } from "./lib.mjs";
import { namaDiPeta, repoTerkait } from "./pasangan.mjs";
import { bacaAktif, branchSekarang, branchUtama } from "./pr-aktif.mjs";

export const FILE_DAFTAR = "TEMUAN.md";
const TANDA = "<!-- Dibuat otomatis oleh ena-lab-dev-kit dari semua branch. Perubahan manual akan tertimpa. -->";
const KOLOM = ["id", "judul", "jenis", "sifat", "asal", "fitur", "pr", "repo", "branch", "ditemukan", "diperbarui", "status"];
export const PILIHAN = {
  jenis: ["kebenaran", "keamanan", "struktur", "layar", "rencana", "lain"],
  sifat: ["wajib", "catat"],
  asal: ["branch-ini", "branch-utama"],
  status: ["terbuka", "selesai", "batal"],
};
const POLA_ID = /^T-[0-9a-f]{4}$/;
export const adalahTemuan = (id) => /^T-[0-9a-f]{4}$/i.test(id ?? "");
export const rapikanId = (id) => `T-${id.slice(2).toLowerCase()}`;
const fileTemuan = (id) => `${FOLDER_TEMUAN}/${id}.md`;
export const folderHasilTemuan = (id) => `${FOLDER_TEMUAN}/${id.toLowerCase()}`;
const folderSalinan = (akar) => path.join(folderCatatan(akar), "temuan");
const satuBaris = (t) => String(t ?? "").replace(/\s+/g, " ").trim();

function urai(teks) {
  const m = teks.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return null;
  const t = Object.fromEntries(m[1].split("\n").map((b) => [b.slice(0, b.indexOf(":")).trim(), b.slice(b.indexOf(":") + 1).trim()]));
  return POLA_ID.test(t.id ?? "") ? { ...t, ringkasan: m[2].trim() } : null;
}
const susun = (t) => `---\n${KOLOM.map((k) => `${k}: ${satuBaris(t[k])}`).join("\n")}\n---\n\n${t.ringkasan}\n`;

// Semua versi temuan di satu repo: salinan lokal, file yang terbuka, dan setiap branch.
function versiDiRepo(akar) {
  const teks = [];
  for (const folder of [folderSalinan(akar), path.join(akar, FOLDER_TEMUAN)]) {
    if (fs.existsSync(folder)) for (const f of fs.readdirSync(folder)) if (f.endsWith(".md")) teks.push(fs.readFileSync(path.join(folder, f), "utf8"));
  }
  const ref = (gitAtauNull(["for-each-ref", "--format=%(refname)", "refs/heads", "refs/remotes/origin"], akar) ?? "").split("\n").filter(Boolean);
  const pohon = spawnSync("git", ["cat-file", "--batch-check=%(objecttype) %(objectname)"], { cwd: akar, input: `${ref.map((r) => `${r}:${FOLDER_TEMUAN}`).join("\n")}\n`, encoding: "utf8" }).stdout;
  const isiFile = new Set([...new Set([...pohon.matchAll(/^tree (\w+)$/gm)].map((m) => m[1]))]
    .flatMap((p) => git(["ls-tree", p], akar).split("\n").filter((b) => /^100\d+ blob .*\.md$/.test(b)).map((b) => b.split(/\s+/)[2])));
  for (const o of isiFile) teks.push(git(["cat-file", "blob", o], akar));
  return teks.map(urai).filter(Boolean);
}

export function daftarRepo(akar, profil) {
  const inti = repoTerkait(akar, profil).find((r) => r.induk && r.ada);
  const pusat = inti ? { jalur: inti.jalur, profil: bacaProfil(inti.jalur) ?? { nama: inti.nama } } : { jalur: akar, profil };
  const jalur = new Map([[pusat.profil.nama, pusat.jalur], ...repoTerkait(pusat.jalur, pusat.profil).filter((r) => r.ada).map((r) => [r.nama, r.jalur])]);
  const sendiri = [...jalur].find(([, p]) => samaRepo(p, akar))?.[0] ?? profil.nama;
  jalur.set(sendiri, akar);
  return { sendiri, jalur };
}

const versiDiRef = (akar, ref, id) => {
  const isi = gitAtauNull(["show", `${ref}:${fileTemuan(id)}`], akar);
  return isi ? urai(isi) : null;
};

// Selesai berarti perbaikannya sudah sampai di tempat yang membutuhkannya, bukan sekadar ditandai di branch perbaikan.
function sudahSampai(t, akar, repo) {
  const target = repo.jalur.get(t.repo);
  if (!target) return false;
  const diSini = t.repo === repo.sendiri && t.asal === "branch-ini";
  const utama = branchUtama(bacaProfil(target));
  const adaAsal = diSini && gitAtauNull(["rev-parse", "--verify", `refs/heads/${t.branch}`], akar) !== null;
  const diPerbaikan = bacaAktif(akar, t.fitur)[branchSekarang(akar)] === t.id;
  const ref = [...(adaAsal ? [t.branch] : diSini && !diPerbaikan ? ["HEAD"] : []), ...(diSini && pakaiKumpul(akar, t.fitur) ? refPengumpul(akar, t.fitur) : []), utama, `origin/${utama}`];
  return ref.some((r) => versiDiRef(target, r, t.id)?.status === "selesai");
}

// Satu entri per temuan, memakai versi yang terakhir diperbarui dari semua branch di semua repo.
export function semuaTemuan(akar, profil) {
  const repo = daftarRepo(akar, profil);
  const terbaru = new Map();
  for (const letak of repo.jalur.values()) {
    for (const t of versiDiRepo(letak).map((x) => ({ ...x, repo: namaDiPeta(repo.jalur, x.repo) }))) if (!terbaru.has(t.id) || t.diperbarui > terbaru.get(t.id).diperbarui) terbaru.set(t.id, t);
  }
  const daftar = [...terbaru.values()].map((t) => ({ ...t, beres: t.status === "batal" || (t.status === "selesai" && sudahSampai(t, akar, repo)) }));
  return { ...repo, daftar: daftar.sort((a, b) => a.ditemukan.localeCompare(b.ditemukan)) };
}

const wajibTerbuka = (t, fitur) => t.sifat === "wajib" && !t.beres && t.fitur === fitur;

// Masalah lama di branch utama tidak menahan PR yang hanya digabung ke branch fitur. Ia menahan PR akhir, dari bagian mana pun ditemukan.
export const temuanMenahan = (akar, daftar, fitur, pr) => daftar.filter((t) => wajibTerbuka(t, fitur)
  && (t.asal === "branch-utama" && pakaiKumpul(akar, fitur) ? adalahAkhir(pr) : [pr ?? "-", "-"].includes(t.pr)));

// Yang belum menahan PR ini, tetapi harus selesai sebelum PR akhir.
export const temuanMenahanRilis = (akar, daftar, fitur, pr) => (pakaiKumpul(akar, fitur) && !adalahAkhir(pr)
  ? daftar.filter((t) => wajibTerbuka(t, fitur) && t.asal === "branch-utama") : []);

export function tulisTemuan(akar, t) {
  for (const k of Object.keys(PILIHAN)) if (!PILIHAN[k].includes(t[k])) throw new Tolak(`${k} harus salah satu dari: ${PILIHAN[k].join(", ")}`);
  if (!satuBaris(t.judul) || !t.ringkasan?.trim()) throw new Tolak("Judul dan ringkasan temuan wajib diisi.");
  if (t.jenis === "keamanan" && t.status !== "selesai" && adaRincian(`${t.judul} ${t.ringkasan}`)) {
    throw new Tolak("Temuan keamanan yang masih terbuka ditulis ringkasannya saja, tanpa nama file, nomor baris, endpoint, atau kode. Rinciannya disampaikan di chat.");
  }
  const isi = susun({ ...t, diperbarui: new Date().toISOString() });
  // Temuan yang diperbaiki dari branch utama hanya ditulis di branch perbaikannya, supaya tidak bentrok saat kedua branch digabung.
  const diBranchLain = t.sifat === "wajib" && t.asal === "branch-utama" && t.repo === daftarRepo(akar, bacaProfil(akar)).sendiri && bacaAktif(akar, t.fitur)[branchSekarang(akar)] !== t.id;
  for (const folder of [folderSalinan(akar), ...(diBranchLain ? [] : [path.join(akar, FOLDER_TEMUAN)])]) {
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, `${t.id}.md`), isi);
  }
}

export function temuanBaru(akar, isi) {
  const pada = new Date().toISOString();
  const t = { ...isi, id: `T-${randomBytes(2).toString("hex")}`, branch: branchSekarang(akar) ?? "-", ditemukan: pada, status: "terbuka" };
  tulisTemuan(akar, t);
  return t;
}

export function keadaan(t) {
  if (t.beres) return t.status === "batal" ? "Dibatalkan" : "Selesai";
  if (t.status === "selesai") return "Sudah diperbaiki, belum digabung";
  if (t.sifat === "wajib" && t.asal === "branch-utama") return `Wajib sebelum ${t.fitur} masuk branch utama`;
  return t.sifat === "wajib" ? `Wajib sebelum ${t.pr === "-" ? "gerbang 3" : `${t.pr} digabung`}` : "Dicatat, tidak menahan";
}

// Daftar gabungan dengan isi yang sama di setiap repo. Tidak di-commit, karena selalu dihitung ulang dari semua branch.
export function perbaruiDaftar(akar, profil) {
  const { jalur, daftar } = semuaTemuan(akar, profil);
  const sel = (x) => satuBaris(x).replaceAll("|", "/");
  const tabel = (isi) => (isi.length ? ["| Nomor | Temuan | Jenis | Diperbaiki di | Ditemukan saat | Keadaan |", "| --- | --- | --- | --- | --- | --- |",
    ...isi.map((t) => `| ${t.id} | ${sel(t.judul)} | ${t.jenis} | ${sel(t.repo)} | ${sel(t.fitur)} ${t.pr} | ${keadaan(t)} |`)] : ["Tidak ada."]);
  const terbuka = daftar.filter((t) => !t.beres);
  const isi = [TANDA, "# Daftar temuan", "", "Gabungan dari semua branch di semua repo. Rinciannya ada di `docs/temuan/<nomor>.md`.", "",
    "## Wajib diselesaikan dulu", "", ...tabel(terbuka.filter((t) => t.sifat === "wajib")), "", "## Dicatat untuk nanti", "", ...tabel(terbuka.filter((t) => t.sifat === "catat")), "",
    "## Selesai", "", ...tabel(daftar.filter((t) => t.beres)), ""].join("\n");
  for (const letak of [...jalur.values()].flatMap((l) => daftarFolder(l).map((f) => f.jalur))) {
    const file = path.join(letak, FILE_DAFTAR);
    const lama = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
    if ((lama === null && !daftar.length) || lama === isi || (lama !== null && !lama.startsWith(TANDA))) continue;
    abaikanDiGit(letak, `/${FILE_DAFTAR}`);
    fs.writeFileSync(file, isi);
  }
  return daftar;
}
