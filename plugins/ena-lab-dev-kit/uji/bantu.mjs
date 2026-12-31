// Alat bantu untuk semua file test.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Daftar project dan panel Herdr ditulis di folder sementara, bukan di rumah pengguna.
process.env.DEV_KIT_RUMAH = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-rumah-"));
process.env.HERDR_APP_HOME = path.join(process.env.DEV_KIT_RUMAH, "tanpa-herdr");
// Test bisa dijalankan dari Claude di Herdr. Penanda terminal dan akunnya tidak boleh ikut terbaca.
delete process.env.HC_TERMINAL_ID;
delete process.env.CLAUDE_CONFIG_DIR;
export const SKRIP = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "scripts");
export const FITUR = "pengingat-tugas";
export const PROFIL = {
  nama: "contoh", adaLayar: false, branchUtama: ["main"], folderTest: ["test/**", "**/*.test.js"],
  perintah: { test: "npm test", lint: "npm run lint" }, keamanan: { asvs: 2 },
};

export const ANALISIS = [
  "# Analisis", "```mermaid", "usecase", "actor Laboran", 'Laboran --> Lihat("Melihat tugas")', "```", "", "```mermaid", "swimlane LR", "subgraph a [Laboran]", "A[Mulai]", "end", "```", "",
].join("\n");
export const URUTAN = "| PR | Repo | Isi | Kriteria | Mulai setelah | Gabung setelah | Sakelar |\n| --- | --- | --- | --- | --- | --- | --- |\n";
export const RENCANA = `# Rencana\n\n${URUTAN}| BE-1 | contoh | Semua | KP-1 | - | - | - |\n`;
export const g = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
export const tulis = (akar, f, isi) => {
  const p = path.join(akar, f);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, isi);
};
export const baca = (akar, f) => fs.readFileSync(path.join(akar, f), "utf8");
export const skrip = (cwd, nama, ...a) => spawnSync("node", [path.join(SKRIP, nama), ...a], { cwd, encoding: "utf8" });
export const hook = (nama, masukan, env = {}) => {
  const r = spawnSync("node", [path.join(SKRIP, nama)], {
    input: JSON.stringify(masukan), encoding: "utf8", env: { ...process.env, DEV_KIT_TANPA_BROWSER: "1", CLAUDE_PROJECT_DIR: "", CLAUDE_CONFIG_DIR: "", ...env },
  });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.permissionDecision : "lolos";
};
export const perintah = (command, cwd = os.tmpdir()) => hook("jaga-perintah.mjs", { tool_name: "Bash", cwd, tool_input: { command } });

export function repo({ profil = PROFIL, remote = false } = {}) {
  const akar = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "devkit-")));
  g(akar, "init", "-q", "-b", "main");
  g(akar, "config", "user.name", "Dewi");
  g(akar, "config", "user.email", "dewi@contoh.test");
  g(akar, "config", "commit.gpgsign", "false");
  tulis(akar, ".claude/dev-kit.json", JSON.stringify(profil));
  tulis(akar, "src/a.js", "1\n");
  g(akar, "add", "-A");
  g(akar, "commit", "-qm", "awal");
  if (remote) {
    const r = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-remote-"));
    g(r, "init", "-q", "--bare");
    g(akar, "remote", "add", "origin", r);
    g(akar, "push", "-q", "origin", "main");
  }
  return akar;
}
export const isiGerbang1 = (akar) => {
  tulis(akar, `docs/fitur/${FITUR}/kebutuhan.md`, "# Kebutuhan\n");
  tulis(akar, `docs/fitur/${FITUR}/analisis.md`, ANALISIS);
};
export const isiGerbang2 = (akar) => tulis(akar, `docs/fitur/${FITUR}/rencana.md`, RENCANA);
// Persetujuan ulang menampilkan perubahannya dulu, jadi perintahnya diketik sekali lagi.
export const setujui = (akar, n, ...pr) => {
  const ketik = () => skrip(akar, "setujui.mjs", String(n), FITUR, ...pr);
  const r = ketik();
  return r.stdout.startsWith("BELUM DICATAT") ? ketik() : r;
};
// Test tidak pernah memanggil gh yang asli. Origin tampak seperti GitHub, tetapi Git tetap memakai folder sementaranya.
process.env.DEV_KIT_GH = path.join(path.dirname(fileURLToPath(import.meta.url)), "gh-tiruan.mjs");
process.env.GH_TIRUAN = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-gh-"));
export const daftarPr = () => JSON.parse(baca(process.env.GH_TIRUAN, "pr.json"));
export function sepertiGithub(akar, nama) {
  const alamat = `https://github.com/contoh/${nama}.git`;
  g(akar, "config", `url.${g(akar, "remote", "get-url", "origin")}.insteadOf`, alamat);
  g(akar, "remote", "set-url", "origin", alamat);
}
export const wajibBerhasil = (r) => assert.equal(r.status, 0, r.stdout + r.stderr);

// BE sebagai induk dan FE sebagai pasangan.
export function pasangan() {
  const be = repo();
  const fe = repo({ remote: true });
  const profil = (akar, isi) => {
    tulis(akar, ".claude/dev-kit.json", JSON.stringify({ ...PROFIL, ...isi }));
    g(akar, "commit", "-qam", "profil");
  };
  profil(be, { repoTerkait: [{ nama: "frontend", jalur: path.relative(be, fe) }] });
  profil(fe, { adaLayar: true, repoTerkait: [{ nama: "backend", jalur: path.relative(fe, be), induk: true }] });
  g(fe, "push", "-q", "origin", "main");
  return { be, fe };
}

const D = `docs/fitur/${FITUR}`;
const BERSAMA = `${RENCANA}| FE-1 | frontend | Layar | KP-1 | - | - | - |\n`;
export function siapDiInduk(be, rencana = BERSAMA) {
  isiGerbang1(be);
  tulis(be, `${D}/kebutuhan.md`, "# Kebutuhan\n\nLingkup: bersama\n");
  wajibBerhasil(setujui(be, 1));
  tulis(be, `${D}/rencana.md`, rencana);
  tulis(be, `${D}/kontrak.md`, "# Kontrak\n");
  tulis(be, `${D}/mockup/01-daftar.html`, "<title>Daftar</title>\n");
  wajibBerhasil(setujui(be, 2));
}

// Fitur yang rencananya disetujui sebelum ada branch pengumpul, jadi setiap PR langsung ke branch utama.
export function caraLama(akar) {
  const file = `${D}/persetujuan.json`;
  const { alur, ...isi } = JSON.parse(baca(akar, file));
  assert.equal(alur, "kumpul");
  tulis(akar, file, `${JSON.stringify(isi, null, 2)}\n`);
  g(akar, "commit", "-qm", "docs(tugas): cara lama", "--", file);
}
