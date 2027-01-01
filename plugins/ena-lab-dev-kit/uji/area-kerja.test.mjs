// Area kerja disiapkan dev-kit sendiri, hanya untuk project yang sudah dikenal di komputer ini.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { folderPlugin } from "../scripts/area-kerja.mjs";
import { kenalkanProyek } from "../scripts/proyek.mjs";
import { SKRIP, baca, g, hook, pasangan, repo, tulis } from "./bantu.mjs";

process.env.DEV_KIT_TANPA_BROWSER = "1";
const FILE = ".claude/settings.local.json";
const PLUGIN = fs.realpathSync.native(path.join(SKRIP, ".."));
const nyata = (p) => fs.realpathSync.native(p);
const area = (akar) => (fs.existsSync(path.join(akar, FILE)) ? JSON.parse(baca(akar, FILE)).permissions.additionalDirectories : null);
const ketik = (cwd, nama, args, sesi) => {
  const r = spawnSync("node", [path.join(SKRIP, "jalankan-perintah.mjs")], { cwd, encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: "" }, input: JSON.stringify({ command_name: `ena-lab-dev-kit:${nama}`, command_args: args, cwd, session_id: sesi }) });
  const h = JSON.parse(r.stdout);
  return h.reason ?? h.hookSpecificOutput.additionalContext;
};
const mulaiSesi = (cwd, sesi = "biasa") => hook("rekam.mjs", { hook_event_name: "SessionStart", session_id: sesi, cwd });

test("profil hasil clone belum memberi izin, project yang sudah dipakai mendapat repo pasangannya", () => {
  const { be, fe } = pasangan();
  mulaiSesi(be);
  assert.deepEqual(area(be), [PLUGIN]);
  kenalkanProyek(be);
  mulaiSesi(be);
  assert.deepEqual(area(be), [PLUGIN, nyata(fe)]);
  assert.equal(g(be, "status", "--porcelain", "--", ".claude"), "");
});

test("koordinator mendapat semua project dan folder worker, tanpa mengubah izin pengguna", () => {
  const { be, fe } = pasangan();
  const lain = repo();
  const pribadi = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-pribadi-"));
  tulis(be, FILE, JSON.stringify({ model: "x", permissions: { allow: ["Bash(ls)"], additionalDirectories: [pribadi] } }));
  assert.match(ketik(be, "koordinasi", `kenalkan LAIN ${lain}`, "k1"), /Area kerja sesi ini disiapkan/);
  for (const f of [pribadi, PLUGIN, nyata(fe), nyata(lain)]) assert.ok(area(be).includes(f), f);
  assert.equal(area(be).includes(nyata(be)), false);
  // Area kerja hanya untuk membaca dan menjalankan. Kode project lain tetap tidak bisa diubah, juga dari sesi biasa di folder ini.
  const ubah = (file_path, session_id) => hook("jaga-file.mjs", { cwd: be, session_id, tool_input: { file_path, content: "x" } });
  for (const sesi of ["k1", "biasa"]) assert.equal(ubah(path.join(lain, "src/a.js"), sesi), "deny");
  assert.equal(ubah(path.join(be, "src/a.js"), "biasa"), "lolos");
  const isi = JSON.parse(baca(be, FILE));
  assert.deepEqual([isi.model, isi.permissions.allow], ["x", ["Bash(ls)"]]);

  // Folder worker yang baru dibuat masuk setelah skripnya selesai, dan keluar lagi setelah foldernya dihapus.
  const kerja = `${lain}-2`;
  g(lain, "worktree", "add", "-q", "-b", "feat/x", kerja);
  const selesai = () => hook("rekam.mjs", { hook_event_name: "PostToolUse", session_id: "k1", cwd: be, tool_name: "Bash", tool_input: { command: 'node "/p/scripts/kabar.mjs"' } });
  selesai();
  assert.ok(area(be).includes(nyata(kerja)));
  g(lain, "worktree", "remove", "--force", kerja);
  selesai();
  assert.equal(area(be).some((f) => f.endsWith("-2")), false);
  // Project yang dilupakan keluar, izin pengguna tetap.
  ketik(be, "koordinasi", "lupakan LAIN", "k1");
  assert.equal(area(be).includes(nyata(lain)), false);
  assert.ok(area(be).includes(pribadi));
});

test("pengaturan yang dilacak Git atau rusak tidak disentuh, dan perintahnya tetap jalan", () => {
  const a = repo();
  tulis(a, FILE, "{}\n");
  g(a, "add", "-f", FILE);
  g(a, "commit", "-qm", "pengaturan");
  assert.match(ketik(a, "koordinasi", "", "k2"), /KOORDINATOR/);
  assert.equal(baca(a, FILE), "{}\n");
  const b = repo();
  tulis(b, FILE, "{rusak");
  assert.match(ketik(b, "koordinasi", "", "k3"), /KOORDINATOR/);
  assert.equal(baca(b, FILE), "{rusak");
});

test("folder plugin berlaku untuk semua versinya, dan skill tidak memakai alamat dengan ..", () => {
  const cache = path.join(path.sep, "x", "plugins", "cache", "ena-lab", "ena-lab-dev-kit");
  assert.equal(folderPlugin(path.join(cache, "0.20.0")), cache);
  assert.equal(folderPlugin(path.join(path.sep, "x", "plugin")), path.join(path.sep, "x", "plugin"));
  const skills = path.join(SKRIP, "..", "skills");
  for (const s of fs.readdirSync(skills)) assert.doesNotMatch(baca(skills, `${s}/SKILL.md`), /\$\{CLAUDE_\w+\}\/\.\./, s);
});
