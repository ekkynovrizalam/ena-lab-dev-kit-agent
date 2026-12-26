// Skrip gerbang harus berjalan saat pengguna mengetik perintah, tanpa bergantung pada izin agent.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { FITUR, SKRIP, g, isiGerbang1, isiGerbang2, perintah, repo, tulis } from "./bantu.mjs";

const ketik = (cwd, nama, args = "") => {
  const r = spawnSync("node", [path.join(SKRIP, "jalankan-perintah.mjs")], {
    input: JSON.stringify({ hook_event_name: "UserPromptExpansion", cwd, command_name: `ena-lab-dev-kit:${nama}`, command_args: args }),
    encoding: "utf8",
  });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout ? JSON.parse(r.stdout) : null;
};

test("setujui yang diketik pengguna mencatat persetujuan dan menampilkan hasilnya", () => {
  const akar = repo();
  isiGerbang1(akar);
  const h = ketik(akar, "setujui", `1 ${FITUR}`);
  assert.match(h.systemMessage, /BERHASIL: Gerbang 1/);
  assert.match(h.hookSpecificOutput.additionalContext, /HASIL SKRIP ena-lab-dev-kit:setujui[^]*BERHASIL/);
  assert.match(g(akar, "log", "-1", "--format=%s"), /setujui gerbang 1/);
});

test("tahap dihentikan bila gerbangnya belum disetujui atau namanya kurang", () => {
  const akar = repo();
  isiGerbang1(akar);
  isiGerbang2(akar);
  assert.match(ketik(akar, "rencana", FITUR).reason, /Gerbang 1 .*belum disetujui/);
  assert.equal(ketik(akar, "setujui").decision, "block");
  assert.equal(ketik(akar, "sambungkan").decision, "block");
  assert.equal(ketik(akar, "setujui", `1 ${FITUR}; rm -rf x`).decision, "block");
  ketik(akar, "setujui", `1 ${FITUR}`);
  assert.match(ketik(akar, "rencana", `${FITUR} Revisi "bagian" (1) saja`).hookSpecificOutput.additionalContext, /Gerbang 1 .*disetujui Dewi/);
  for (const t of ["bangun", "uji", "review"]) assert.match(ketik(akar, t, FITUR).reason, /Gerbang 2/);
  ketik(akar, "setujui", `2 ${FITUR}`);
  assert.match(ketik(akar, "review", FITUR).reason, /Belum ada perubahan kode/);
  tulis(akar, "src/b.js", "x\n");
  assert.match(ketik(akar, "review", FITUR).hookSpecificOutput.additionalContext, /File diff: /);
  assert.doesNotMatch(ketik(akar, "kebutuhan", FITUR).hookSpecificOutput.additionalContext, /DITOLAK/);
});

test("agent tidak bisa memanggil hook persetujuan sendiri", () => {
  assert.equal(perintah("echo '{}' | node /x/scripts/jalankan-perintah.mjs"), "deny");
});

test("skill tidak menjalankan skrip lewat baris yang tunduk pada izin agent", () => {
  const skills = path.join(SKRIP, "..", "skills");
  for (const n of fs.readdirSync(skills)) assert.doesNotMatch(fs.readFileSync(path.join(skills, n, "SKILL.md"), "utf8"), /^\s*!`/m, n);
});
