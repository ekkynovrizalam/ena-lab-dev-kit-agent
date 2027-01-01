// Papan proses, pencatatan langkah, dan pemulihan setelah crash.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { FITUR, SKRIP, baca, g, pasangan, repo, setujui, siapDiInduk, skrip, tulis, wajibBerhasil } from "./bantu.mjs";

const env = { ...process.env, DEV_KIT_TANPA_BROWSER: "1", DEV_KIT_TANPA_LATAR: "1", CLAUDE_PROJECT_DIR: "" };
const jalan = (cwd, nama, isi) => spawnSync("node", [path.join(SKRIP, nama)], { cwd, encoding: "utf8", env, input: JSON.stringify({ cwd, ...isi }) }).stdout;
const ketik = (cwd, nama, sesi, args = FITUR) => {
  const h = JSON.parse(jalan(cwd, "jalankan-perintah.mjs", { command_name: `ena-lab-dev-kit:${nama}`, command_args: args, session_id: sesi }));
  return h.reason ?? h.hookSpecificOutput.additionalContext;
};
const kejadian = (cwd, hook_event_name, session_id, lain = {}) => jalan(cwd, "rekam.mjs", { hook_event_name, session_id, ...lain });
const pantau = (cwd) => spawnSync("node", [path.join(SKRIP, "pantau.mjs")], { cwd, encoding: "utf8", env }).stdout;
const langkah = (cwd, ...a) => spawnSync("node", [path.join(SKRIP, "catat-langkah.mjs"), FITUR, ...a], { cwd, encoding: "utf8", env });
const ubahSesi = (cwd, id, isi) => {
  const f = `.git/dev-kit/sesi/${id}.json`;
  tulis(cwd, f, JSON.stringify({ ...JSON.parse(baca(cwd, f)), ...isi }));
};

test("papan memuat pekerjaan kedua repo, dan langkahnya bertahan setelah sesi terputus", () => {
  const { be, fe } = pasangan();
  siapDiInduk(be);
  ketik(be, "bangun", "s1");
  assert.match(langkah(be, "mulai", "1").stdout, /Daftar langkahnya belum dibuat/);
  wajibBerhasil(langkah(be, "daftar", "Migrasi", "Layar <b>", "Uji"));
  langkah(be, "mulai", "1");
  langkah(be, "selesai", "1");
  assert.equal(langkah(be, "mulai", "2").stdout, "✓ 1. Migrasi\n✱ 2. Layar <b>\n○ 3. Uji\n");
  assert.match(langkah(be, "daftar", "Migrasi", "Layar <b>", "Uji").stdout, /✓ 1[^]*✱ 2[^]*○ 3/);
  tulis(be, "src/setengah.js", "x\n");
  kejadian(be, "PostToolUse", "s1", { tool_input: { file_path: path.join(be, "src/setengah.js"), command: "rahasia" } });
  assert.match(pantau(fe), /Sedang berjalan \(1\)\n- pengingat-tugas \[contoh, frontend\]: tahap kerjakan, 0 dari 2 PR selesai[^]*  - Diproses: pengingat-tugas BE-1 .*langkah selesai 1 dari 3\. Claude sedang bekerja[^]*  - Antre: pengingat-tugas FE-1/);

  kejadian(be, "SessionEnd", "s1");
  assert.match(pantau(fe), /TERPUTUS: Sesi ditutup saat masih bekerja/);
  for (const akar of [be, fe]) {
    const html = baca(akar, ".git/dev-kit/pantau.html");
    assert.match(html, /1 pekerjaan terputus/);
    assert.match(html, /Layar &lt;b&gt;/);
    assert.doesNotMatch(html, /Layar <b>|\{\{[A-Z]+\}\}/);
  }
  wajibBerhasil(skrip(be, "perbarui-status.mjs", FITUR));
  assert.match(baca(be, `docs/fitur/${FITUR}/status.md`), /\*\*Terputus:\*\* BE-1[^]*## Langkah BE-1/);

  const lanjut = ketik(be, "bangun", "s2");
  assert.match(lanjut, /PEKERJAAN SEBELUMNYA TERPUTUS di tahap bangun[^]*src\/setengah\.js[^]*\?\? src\/setengah\.js[^]*✱ 2\. Layar/);
  assert.doesNotMatch(pantau(be), /TERPUTUS/);
  assert.doesNotMatch(baca(be, ".git/dev-kit/sesi/s1.json") + baca(be, ".git/dev-kit/riwayat.jsonl"), /rahasia/);
});

test("sesi dibedakan antara menunggu pengguna, gagal, mati mendadak, dan sesi lain yang masih jalan", async () => {
  const { be } = pasangan();
  siapDiInduk(be);
  ketik(be, "bangun", "s1");
  assert.match(ketik(be, "bangun", "s2"), /Claude di terminal lain masih bekerja di folder ini/);
  assert.match(ketik(be, "bangun", "s2"), /sesi Claude lain mungkin masih mengerjakan ini/);
  kejadian(be, "Stop", "s2");
  assert.match(pantau(be), /Menunggu kamu sejak/);
  kejadian(be, "SessionEnd", "s2");
  assert.doesNotMatch(pantau(be), /TERPUTUS/);
  assert.doesNotMatch(ketik(be, "uji", "s3"), /TERPUTUS|sesi Claude lain/);
  kejadian(be, "StopFailure", "s3");
  kejadian(be, "SessionEnd", "s3");
  assert.match(pantau(be), /Tahap uji.*TERPUTUS: Claude berhenti karena kesalahan/);
  kejadian(be, "UserPromptSubmit", "s3");
  assert.match(pantau(be), /Claude sedang bekerja/);

  const mati = spawn("node", ["-e", ""]);
  await new Promise((selesai) => mati.on("exit", selesai));
  ubahSesi(be, "s3", { proses: mati.pid, prosesPasti: false });
  assert.doesNotMatch(pantau(be), /TERPUTUS/);
  ubahSesi(be, "s3", { prosesPasti: true });
  assert.match(pantau(be), /TERPUTUS: Claude mati mendadak/);
  for (const id of ["s1", "s2"]) fs.rmSync(path.join(be, `.git/dev-kit/sesi/${id}.json`));
  ubahSesi(be, "s3", { prosesPasti: false, terakhir: "2026-01-01T00:00:00.000Z" });
  assert.match(pantau(be), /TERPUTUS: Tidak ada kabar sejak/);
});

test("catatan yang rusak dan sesi tanpa dev-kit tidak mengganggu", () => {
  const { be } = pasangan();
  assert.match(pantau(repo()), /Belum ada fitur/);
  siapDiInduk(be);
  kejadian(be, "PostToolUse", "bukan-dev-kit");
  assert.equal(fs.existsSync(path.join(be, ".git/dev-kit/sesi")), false);
  ketik(be, "bangun", "s1");
  for (const f of ["kemajuan.json", "sesi/s1.json"]) tulis(be, `.git/dev-kit/${f}`, "{ rusak");
  fs.appendFileSync(path.join(be, ".git/dev-kit/riwayat.jsonl"), "{ terpotong");
  assert.match(ketik(be, "bangun", "s2"), /PR yang dikerjakan: BE-1/);
  tulis(be, `docs/fitur/${FITUR}/kontrak.md`, "# Berubah\n");
  assert.match(pantau(be), /Diproses: [^\n]*Rencana \(contoh\): Gerbang 2 \(Rencana\) perlu disetujui ulang/);
  wajibBerhasil(setujui(be, 2));
  assert.equal(g(be, "status", "--porcelain"), "");
});
