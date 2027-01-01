// Mengenali PR yang sedang dikerjakan di sebuah branch, supaya pengguna tidak perlu menyebut namanya.
// Catatannya ada di folder Git setiap clone, dipakai bersama semua folder kerjanya, dan tidak ikut di-commit.
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { denganKunci, folderCatatan } from "./folder.mjs";
import { bacaJson, bacaPersetujuan, bacaProfil, berkasDokumen, dasarBranch, filePerubahan, gitAtauNull } from "./lib.mjs";

const BATAS_AMBIL = 15000;
export const branchUtama = (profil) => profil?.branchUtama?.[0] ?? "main";
export const branchSekarang = (akar) => gitAtauNull(["branch", "--show-current"], akar) || null;

const fileAktif = (akar) => path.join(folderCatatan(akar), "pr-aktif.json");

// Mengembalikan { branch: PR } untuk branch yang masih ada.
export function bacaAktif(akar, fitur) {
  const file = fileAktif(akar);
  const isi = fs.existsSync(file) ? bacaJson(file)[fitur] ?? {} : {};
  // Papan memanggil ini ratusan kali. Branch biasanya punya file sendiri, jadi git baru ditanya, sekali saja, bila filenya tidak ada.
  const letak = path.join(path.dirname(folderCatatan(akar)), "refs", "heads");
  let semua;
  const ada = (b) => fs.existsSync(path.join(letak, b)) || (semua ??= new Set((gitAtauNull(["for-each-ref", "--format=%(refname)", "refs/heads"], akar) ?? "").split(/\r?\n/))).has(`refs/heads/${b}`);
  return Object.fromEntries(Object.entries(isi).filter(([b]) => ada(b)));
}

// Dibaca dari catatannya, bukan dari docs/fitur, karena temuan bisa dikerjakan di repo yang tidak memuat dokumen fiturnya.
export function fiturTercatat(akar) {
  const file = fileAktif(akar);
  return fs.existsSync(file) ? Object.keys(bacaJson(file)) : [];
}

// Pekerjaan yang tercatat memakai branch ini, atau null. Branch-nya boleh sudah dihapus di komputer ini.
export function branchTercatat(akar, branch) {
  const file = fileAktif(akar);
  const ada = Object.entries(fs.existsSync(file) ? bacaJson(file) : {}).find(([, isi]) => Object.hasOwn(isi, branch));
  return ada ? { fitur: ada[0], id: ada[1][branch] } : null;
}

export function catatAktif(akar, fitur, branch, id) {
  denganKunci(akar, "pr-aktif", () => {
    const file = fileAktif(akar);
    const isi = fs.existsSync(file) ? bacaJson(file) : {};
    isi[fitur] = { ...bacaAktif(akar, fitur), [branch]: id };
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(`${file}.tmp`, `${JSON.stringify(isi, null, 2)}\n`);
    fs.renameSync(`${file}.tmp`, file);
  });
}

// Branch utama yang paling baru: milik server, kecuali yang lokal sudah memuatnya.
export function asalBranchUtama(akar, profil) {
  const utama = branchUtama(profil);
  const adaRef = (r) => gitAtauNull(["rev-parse", "--verify", r], akar) !== null;
  const lokalLebihBaru = adaRef(`refs/heads/${utama}`) && gitAtauNull(["merge-base", "--is-ancestor", `origin/${utama}`, utama], akar) !== null;
  return adaRef(`refs/remotes/origin/${utama}`) && !lokalLebihBaru ? `origin/${utama}` : utama;
}

export function adaKodeBaru(akar, profil) {
  const dasar = dasarBranch(akar, profil);
  return dasar !== null && filePerubahan(akar, dasar).some((f) => !berkasDokumen(f) && !f.startsWith(".claude/"));
}

// PR di branch sekarang. Bila belum tercatat, misalnya branch milik rekan, dilihat dari persetujuan yang dibawa branch itu.
export function prBranchIni(akar, fitur, milikSendiri) {
  const tercatat = bacaAktif(akar, fitur)[branchSekarang(akar)];
  const pr = milikSendiri.find((p) => p.id === tercatat);
  if (pr) return pr;
  const disetujui = bacaPersetujuan(akar, fitur).pr ?? {};
  const dariBranchIni = (p) => disetujui[p.id]?.kode && gitAtauNull(["merge-base", "--is-ancestor", disetujui[p.id].kode, "HEAD"], akar) !== null;
  const profil = bacaProfil(akar);
  return adaKodeBaru(akar, profil) ? milikSendiri.filter(dariBranchIni).at(-1) ?? null : null;
}

// Mengambil semua branch terbaru dari server, supaya PR yang digabung dan dokumen yang dikirim rekan langsung terbaca.
// Hanya memperbarui catatan origin, bukan branch atau file pengguna. Mengembalikan nama repo yang gagal dihubungi.
export async function ambilTerbaru(jalur) {
  const hasil = await Promise.all([...jalur].map(([nama, letak]) => new Promise((selesai) => {
    if (gitAtauNull(["remote", "get-url", "origin"], letak) === null) return selesai(null);
    execFile("git", ["fetch", "--quiet", "--no-tags", "origin"], {
      cwd: letak, timeout: BATAS_AMBIL, env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never" },
    }, (e) => selesai(e ? nama : null)).stdin?.end();
  })));
  return hasil.filter(Boolean);
}

export const catatanGagalAmbil = (gagal) =>
  gagal.length ? `Server tidak bisa dihubungi untuk ${gagal.join(", ")}, jadi statusnya memakai data terakhir di komputer ini.` : "";
