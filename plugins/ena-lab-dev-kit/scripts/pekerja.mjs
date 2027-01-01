// Menjalankan worker sebagai sesi latar Claude Code, dan membaca keadaannya.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Tolak } from "./lib.mjs";
import { folderUtama } from "./folder.mjs";

const PLUGIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLAUDE = () => process.env.DEV_KIT_CLAUDE || "claude";
// Penanda milik sesi yang sedang berjalan. Bila terbawa, worker dianggap anak sesi itu.
const PENANDA_SESI = /^(CLAUDECODE|AI_AGENT|CLAUDE_(PID|JOB_DIR|PROJECT_DIR|PLUGIN_ROOT|PLUGIN_DATA|ENV_FILE)|CLAUDE_CODE_(CHILD_.*|SESSION_.*|MESSAGING_.*|ENTRYPOINT))$/;

const lingkungan = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !PENANDA_SESI.test(k)));
const panggil = (arg, cwd) => spawnSync(CLAUDE(), arg, { cwd, env: lingkungan(), encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 60000, shell: process.platform === "win32" });

// Worker memakai akun Claude yang menyalakan modenya, juga bila dilanjutkan dari Herdr atau dari terminal dengan akun lain.
export const lingkunganKini = () => ({ PATH: process.env.PATH ?? null, CLAUDE_CONFIG_DIR: process.env.CLAUDE_CONFIG_DIR ?? null });
export function pakaiLingkungan(catatan) {
  for (const [k, v] of Object.entries(catatan ?? {})) {
    if (v === null) delete process.env[k];
    else process.env[k] = v;
  }
}

// Plugin yang dibuka dengan --plugin-dir tidak ikut terbawa ke sesi baru, jadi disebutkan lagi.
const dariCache = () => PLUGIN.split(path.sep).join("/").includes("/plugins/cache/");

// Perintah untuk membuka Claude dengan plugin yang sama seperti sesi ini.
export const perintahClaude = () => ["claude", ...(dariCache() ? [] : ["--plugin-dir", PLUGIN])];

function jelaskanGagal(r, folder) {
  if (r.error?.code === "ENOENT") return "Perintah claude tidak ditemukan di terminal ini.";
  const teks = `${r.stdout ?? ""}${r.stderr ?? ""}`.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "").trim();
  if (/not trusted/i.test(teks)) return `Folder repo ini belum dipercaya Claude Code. Jalankan sekali di terminal, pilih "Yes", lalu tutup:\ncd "${folderUtama(folder)}" && claude`;
  if (/unknown option.*(bg|background)/i.test(teks)) return "Claude Code di komputer ini belum punya sesi latar. Perbarui dengan: claude update";
  return teks.split("\n").slice(-3).join(" ") || "Claude berhenti tanpa pesan.";
}

export const perintahKerja = (fitur, id) => `/ena-lab-dev-kit:kerjakan ${fitur} ${id}`;

function jalankanLatar(arg, folder) {
  const r = panggil(arg, folder);
  const id = `${r.stdout ?? ""}`.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "").match(/backgrounded\s+\S+\s+([0-9a-f]{6,})/)?.[1];
  if (!id) throw new Tolak(jelaskanGagal(r, folder));
  return { idLatar: id, sesi: daftarSesi()?.find((s) => s.id === id)?.sessionId ?? null };
}

export function mulaiPekerja(folder, fitur, id, profil) {
  const { izin = "auto", model } = profil?.koordinasi ?? {};
  return jalankanLatar([
    "--bg", "--name", `${fitur}-${id}`, "--permission-mode", izin,
    ...(model ? ["--model", model] : []), ...(dariCache() ? [] : ["--plugin-dir", PLUGIN]), perintahKerja(fitur, id),
  ], folder);
}

// Percakapan lama dilanjutkan bila masih ada, supaya worker tidak membaca ulang semuanya.
export function lanjutkanPekerja(tugas, fitur, id, profil) {
  hentikanPekerja(tugas);
  if (tugas.sesi) {
    try {
      return jalankanLatar(["--bg", "--resume", tugas.sesi, perintahKerja(fitur, id)], tugas.folder);
    } catch { /* Percakapannya sudah dihapus, jadi dimulai dari catatan. */ }
  }
  return mulaiPekerja(tugas.folder, fitur, id, profil);
}

export const hentikanPekerja = (tugas) => (tugas.idLatar ? panggil(["stop", tugas.idLatar], tugas.folder).status === 0 : false);

// Pewawancara menulis dokumen di folder utama, sedangkan Claude Code menahan sesi latar di sana sampai pindah ke folder lain.
// Penahan itu dimatikan hanya untuk sesi ini, tanpa mengubah pengaturan project. Worker tidak memerlukannya, karena foldernya sudah terpisah.
const TANPA_PINDAH = JSON.stringify({ worktree: { bgIsolation: "none" } });
const tulisDiTempat = () => ["--settings", process.platform === "win32" ? `"${TANPA_PINDAH.replaceAll('"', '\\"')}"` : TANPA_PINDAH];

// Sesi pewawancara memakai pengaturan yang sama dengan worker. Percakapan lama dilanjutkan bila masih ada.
export function bukaWawancara(folder, fitur, tahap, profil, lama = null) {
  const perintah = `/ena-lab-dev-kit:wawancara ${fitur}${tahap ? ` ${tahap}` : ""}`;
  if (lama) hentikanPekerja({ ...lama, folder });
  if (lama?.sesi) {
    try {
      return jalankanLatar(["--bg", ...tulisDiTempat(), "--resume", lama.sesi, perintah], folder);
    } catch { /* Percakapannya sudah dihapus. Drafnya tetap ada, jadi dimulai dari sana. */ }
  }
  const { izin = "auto", model } = profil?.koordinasi ?? {};
  return jalankanLatar(["--bg", ...tulisDiTempat(), "--name", `wawancara-${fitur}`, "--permission-mode", izin, ...(model ? ["--model", model] : []), ...(dariCache() ? [] : ["--plugin-dir", PLUGIN]), perintah], folder);
}

// Tulisan terakhir di layar sesi, tanpa kode warna dan gerak kursor. Kosong bila sesinya tidak bisa dibaca.
export function layarSesi(idLatar, maks = 25) {
  const r = panggil(["logs", idLatar], process.cwd());
  if (r.status !== 0) return [];
  const teks = r.stdout.replace(/\x1b\][^\x07\x1b]*(\x07|\x1b\\)/g, "").replace(/\x1b\[\d*C/g, " ").replace(/\x1b\[[\d;]*[HfABEF]/g, "\n").replace(/\x1b(\[[0-9;?<>=]*[A-Za-z]|[()][A-Z0-9]|[=>78])/g, "");
  const baris = teks.split(/[\r\n]+/).map((b) => b.replace(/[\x00-\x08\x0b-\x1f]/g, "").trimEnd()).filter((b) => /[\p{L}\p{N}]/u.test(b));
  return baris.filter((b, i) => b !== baris[i - 1]).slice(-maks);
}

// Mengembalikan null bila daftarnya tidak bisa dibaca, supaya worker tidak dikira mati.
export function daftarSesi() {
  const r = panggil(["agents", "--json", "--all"], process.cwd());
  try {
    const isi = JSON.parse(r.stdout);
    return Array.isArray(isi) ? isi : null;
  } catch {
    return null;
  }
}
