// Alat bantu untuk semua file test.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const SKRIP = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "scripts");
export const FITUR = "pengingat-tugas";
export const PROFIL = {
  nama: "contoh", adaLayar: false, branchUtama: ["main"], folderTest: ["test/**", "**/*.test.js"],
  perintah: { test: "npm test", lint: "npm run lint" }, keamanan: { asvs: 2 },
};

export const ANALISIS = [
  "# Analisis", "```mermaid", "usecase", "actor Laboran", 'Laboran --> Lihat("Melihat tugas")', "```", "", "```mermaid", "swimlane LR", "subgraph a [Laboran]", "A[Mulai]", "end", "```", "",
].join("\n");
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
export const isiGerbang2 = (akar) => tulis(akar, `docs/fitur/${FITUR}/rencana.md`, "# Rencana\n");
export const setujui = (akar, n) => skrip(akar, "setujui.mjs", String(n), FITUR);
export const wajibBerhasil = (r) => assert.equal(r.status, 0, r.stdout + r.stderr);
