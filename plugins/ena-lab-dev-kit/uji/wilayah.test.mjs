// Membaca di luar repo harus meminta izin pengguna.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { g, hook, tulis } from "./bantu.mjs";

// Rumah tiruan berisi dua repo yang bersebelahan, seperti ~/Repositories di laptop.
function rumah() {
  const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "devkit-rumah-")));
  const be = path.join(home, "Repositories", "be");
  const fe = path.join(home, "Repositories", "fe");
  for (const r of [be, fe]) {
    tulis(r, "src/a.js", "1\n");
    g(r, "init", "-q", "-b", "main");
  }
  const env = { HOME: home, USERPROFILE: home, TMPDIR: "/tmp-uji", TMP: "/tmp-uji", TEMP: "/tmp-uji", CLAUDE_PROJECT_DIR: be };
  const sh = (command, cwd = be) => hook("jaga-perintah.mjs", { tool_name: "Bash", cwd, tool_input: { command } }, env);
  const alat = (tool_name, tool_input) => hook("jaga-baca.mjs", { tool_name, cwd: be, tool_input }, env);
  return { home, be, fe, env, sh, alat };
}

test("perintah terminal yang membuka folder di luar repo meminta izin", () => {
  const { home, fe, sh } = rumah();
  for (const c of [
    `cd ${fe}; sed -n 434,470p lib/a.dart; git fetch -q 2>&1 | tail -1`,
    "ls ..", "cat ../fe/src/a.js", "ls ~", "ls ~/Repositories", 'ls "$HOME/Repositories"', "ls ${HOME}/Repositories",
    "find / -name rencana", `find ${home} -name SKILL.md`, "git -C ../fe log", `git --git-dir=${fe}/.git log`,
    "mdfind ena-lab-dev-kit", "cd", "bash -c 'ls ~/Repositories'", "echo $(cat ~/.ssh/config)", "echo x > ~/catatan.txt", "grep -r kode ../fe",
    "for d in ~/Repositories/*; do ls $d; done", "wc -l < ../fe/src/a.js", "cd src && cat ../../fe/src/a.js",
  ]) assert.equal(sh(c), "ask", c);
  assert.equal(sh("ls", fe), "ask");
});

test("perintah di dalam repo dan folder sistem tidak meminta izin", () => {
  const { be, sh } = rumah();
  for (const c of [
    "npm test", `cd ${be} && git status`, "cd src && cat ../src/a.js", "ls /usr/bin", "node x 2>/dev/null", "curl https://contoh.test/../a",
    "grep -rn '../fe' src", "grep '/api/tugas' src/a.js", 'echo "lihat ~/Repositories/fe"', "sed -n 's/a/b/p' src/a.js", "git diff HEAD~1 -- src",
    "git diff main...HEAD", "ls ./src/*",
  ]) assert.equal(sh(c), "lolos", c);
  assert.equal(sh("ls ..", path.join(be, "src")), "lolos");
});

test("pilihan dalam kurung kurawal diperiksa satu per satu", () => {
  const { fe, sh } = rumah();
  for (const c of ["wc -l src/{a,b}/*.js", "cat src/{a,b}.js ./{x,y/{p,q}}.md", "awk '{print $1}' src/a.js", "find src -name '*.js' -exec cat {} +"]) assert.equal(sh(c), "lolos", c);
  // Di bash, garis miring terbalik adalah tanda khusus, jadi alamat Windows ditulis dengan garis miring biasa.
  for (const c of [`cat {src,${fe.replaceAll("\\", "/")}/src}/a.js`, "cat ../{fe,be}/src/a.js", "ls {src,~/Repositories}", `cat ${"{a,b}".repeat(9)}/x ../fe/src/a.js`]) assert.equal(sh(c), "ask", c);
  for (const c of ["{git,push}", "git {merge,x}", "{ git merge x; }", "git merge {a,b}"]) assert.equal(sh(c), "deny", c);
});

test("pola sed bukan jalur, dan folder sementara milik sesi sendiri boleh dipakai", () => {
  const { home, be, env, sh } = rumah();
  assert.equal(sh(`sed -i '' "s#'../../a#'../../../a#" src/a.js`), "lolos");
  assert.equal(sh("sed -i '' s/a/b/ ../fe/src/a.js"), "ask");
  const milik = (command, id) => hook("jaga-perintah.mjs", { tool_name: "Bash", cwd: be, session_id: id, tool_input: { command } }, env);
  const bantu = `python3 ${home}/.claude/jobs/30c653a3/tmp/ubah.py`;
  assert.equal(milik(bantu, "30c653a3-6132-44fb-9aa6-7dd6c841308f"), "lolos");
  assert.equal(milik(bantu, "aaaaaaaa-6132-44fb-9aa6-7dd6c841308f"), "ask");
});

test("membaca skrip persetujuan boleh, menjalankannya tidak", () => {
  const { sh } = rumah();
  for (const c of ["sed -n 1,20p scripts/setujui.mjs", "sed -n '5p;9p' scripts/koordinasi.mjs"]) assert.equal(sh(c), "lolos", c);
  for (const c of ["node scripts/setujui.mjs 1 x", "sed -n '1w x' scripts/setujui.mjs", "sed -i s/a/b/ scripts/setujui.mjs", "sed -n 1p scripts/a.js; node scripts/setujui.mjs 1 x", "sed -n 1p a > docs/fitur/x/persetujuan.json"]) assert.equal(sh(c), "deny", c);
});

test("larangan commit tetap menang atas permintaan izin", () => {
  const { sh } = rumah();
  assert.equal(sh("cd ../fe && git commit -m x"), "deny");
});

test("Read, Glob, dan Grep di luar repo meminta izin, termasuk lewat symlink", () => {
  const { home, be, fe, alat } = rumah();
  fs.symlinkSync(fe, path.join(be, "tautan"));
  assert.equal(alat("Read", { file_path: path.join(fe, "src/a.js") }), "ask");
  assert.equal(alat("Read", { file_path: path.join(be, "tautan/src/a.js") }), "ask");
  assert.equal(alat("Grep", { pattern: "x", path: home }), "ask");
  assert.equal(alat("Glob", { pattern: "~/Repositories/**/*.dart" }), "ask");
  assert.equal(alat("Read", { file_path: path.join(be, "src/a.js") }), "lolos");
  assert.equal(alat("Grep", { pattern: "../x" }), "lolos");
  assert.equal(alat("Glob", { pattern: "src/**" }), "lolos");
  assert.equal(alat("Read", { file_path: path.join(home, ".claude/plugins/a/SKILL.md") }), "lolos");
  assert.equal(alat("Read", { file_path: path.join(home, ".claude/projects/lain/x.jsonl") }), "ask");
});

test("folder yang ditambahkan pengguna boleh dibaca, tetapi pengaturan bersama tidak memberi izin", () => {
  const { home, be, fe, sh, alat } = rumah();
  const isi = JSON.stringify({ permissions: { additionalDirectories: ["../fe"] } });
  tulis(be, ".claude/settings.json", isi);
  tulis(be, ".claude/dev-kit.json", JSON.stringify({ repoTerkait: [{ nama: "fe", jalur: "../fe" }] }));
  assert.equal(sh("cat ../fe/src/a.js"), "ask");
  tulis(be, ".claude/settings.local.json", isi);
  assert.equal(sh("cat ../fe/src/a.js"), "lolos");
  assert.equal(alat("Read", { file_path: path.join(fe, "src/a.js") }), "lolos");
  assert.equal(sh("ls .."), "ask");
  assert.equal(alat("Grep", { pattern: "x", path: home }), "ask");
});

test("folder pengaturan Claude milik akun lain dikenali lewat CLAUDE_CONFIG_DIR", () => {
  const { home, be, fe, env } = rumah();
  const akun = path.join(home, ".claude-akun2");
  const bacaFile = (file_path) => hook("jaga-baca.mjs", { tool_name: "Read", cwd: be, tool_input: { file_path } }, { ...env, CLAUDE_CONFIG_DIR: akun });
  assert.equal(bacaFile(path.join(akun, "projects", be.replace(/[^A-Za-z0-9]/g, "-"), "memory/MEMORY.md")), "lolos");
  assert.equal(bacaFile(path.join(home, ".claude/plugins/a.md")), "ask");
  assert.equal(bacaFile(path.join(fe, "src/a.js")), "ask");
  tulis(akun, "settings.json", JSON.stringify({ permissions: { additionalDirectories: [fe] } }));
  assert.equal(bacaFile(path.join(fe, "src/a.js")), "lolos");
});
