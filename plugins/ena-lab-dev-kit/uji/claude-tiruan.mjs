#!/usr/bin/env node
// Pengganti perintah claude untuk test. Meniru sesi latar: menjalankan hook plugin, lalu mengikuti skenario sederhana.
// CLAUDE_TIRUAN menunjuk folder catatannya. File skenario.json di sana menentukan apa yang dikerjakan setiap PR.
import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const RUANG = process.env.CLAUDE_TIRUAN;
const SKRIP = path.join(import.meta.dirname, "..", "scripts");
const arg = process.argv.slice(2);
const fileSesi = (id) => path.join(RUANG, `${id}.sesi`);
// Seperti aslinya, sesi hanya terlihat dari akun yang memulainya.
const AKUN = process.env.CLAUDE_CONFIG_DIR ?? null;
const semua = () => fs.readdirSync(RUANG).filter((f) => f.endsWith(".sesi")).map((f) => JSON.parse(fs.readFileSync(path.join(RUANG, f), "utf8"))).filter((s) => s.akun === AKUN);
const simpan = (s) => {
  fs.writeFileSync(`${fileSesi(s.id)}.tmp`, JSON.stringify(s));
  fs.renameSync(`${fileSesi(s.id)}.tmp`, fileSesi(s.id));
};
const ubah = (id, isi) => simpan({ ...JSON.parse(fs.readFileSync(fileSesi(id), "utf8")), ...isi });

function hook(nama, isi, cwd) {
  const r = spawnSync(process.execPath, [path.join(SKRIP, nama)], { cwd, input: JSON.stringify({ cwd, ...isi }), encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: cwd } });
  return r.stdout.trim() ? JSON.parse(r.stdout) : {};
}
const tulis = (cwd, f, isi) => {
  fs.mkdirSync(path.dirname(path.join(cwd, f)), { recursive: true });
  fs.writeFileSync(path.join(cwd, f), isi);
};

// Satu giliran worker, dari perintah diterima sampai berhenti.
function kerja(id, prompt) {
  const s = JSON.parse(fs.readFileSync(fileSesi(id), "utf8"));
  const [, nama, teks] = prompt.match(/^\/(\S+)\s*(.*)$/);
  const [fitur, pr] = teks.split(" ");
  const catat = (t) => fs.appendFileSync(path.join(RUANG, "catatan.txt"), `${pr} ${t}\n`);
  const jawab = hook("jalankan-perintah.mjs", { session_id: s.sessionId, command_name: nama, command_args: teks }, s.cwd);
  if (jawab.decision === "block") {
    catat(`DITOLAK ${jawab.reason}`);
    return ubah(id, { state: "done" });
  }
  const konteks = jawab.hookSpecificOutput.additionalContext;
  // Pewawancara berhenti dengan pertanyaan, dan sesinya tetap bisa dibuka.
  if (nama.endsWith(":wawancara")) {
    fs.writeFileSync(path.join(RUANG, `wawancara-${fitur}.txt`), konteks);
    hook("rekam.mjs", { session_id: s.sessionId, hook_event_name: "Stop" }, s.cwd);
    return ubah(id, { state: "done" });
  }
  const lapor = (...a) => {
    const r = spawnSync(process.execPath, [path.join(SKRIP, "lapor.mjs"), ...a], { cwd: s.cwd, encoding: "utf8" });
    catat(`lapor ${a[0]}: ${r.stdout.trim().split("\n")[0]}`);
    return r;
  };
  const berhenti = () => {
    const stop = { session_id: s.sessionId, hook_event_name: "Stop" };
    hook("rekam.mjs", stop, s.cwd);
    const h = hook("jaga-selesai.mjs", stop, s.cwd);
    if (h.decision === "block") catat("ditahan karena belum melapor");
    if (h.decision === "block") hook("jaga-selesai.mjs", { ...stop, stop_hook_active: true }, s.cwd);
    ubah(id, { state: "done" });
  };
  const rencana = JSON.parse(fs.readFileSync(path.join(RUANG, "skenario.json"), "utf8"))[/^T-/.test(pr) ? "T" : pr] ?? {};
  if (rencana.mati && !fs.existsSync(path.join(RUANG, `${pr}.mati`))) {
    fs.writeFileSync(path.join(RUANG, `${pr}.mati`), "");
    return ubah(id, { state: "failed" });
  }
  for (const [f, isi] of Object.entries(rencana.file ?? {})) tulis(s.cwd, f, isi);
  if (rencana.tanya && !konteks.includes("JAWABAN PENGGUNA")) {
    lapor("simpan", `feat(${fitur}): ${pr}`);
    lapor("tanya", ...rencana.tanya);
    return berhenti();
  }
  if (rencana.diam) return berhenti();
  if (rencana.izin) {
    hook("catat-izin.mjs", { tool_name: "Bash", tool_input: { command: rencana.izin } }, s.cwd);
    return ubah(id, { state: "blocked", waitingFor: "permission prompt" });
  }
  const hasil = /^T-/.test(pr) ? `docs/temuan/${pr.toLowerCase()}` : `docs/fitur/${fitur}/pr/${pr.toLowerCase()}`;
  tulis(s.cwd, `${hasil}/hasil-uji.md`, `# Hasil uji ${pr}\n\n| Kriteria | Test | Hasil |\n| --- | --- | --- |\n| KP-1 | a | lulus |\n`);
  tulis(s.cwd, `${hasil}/hasil-review.md`, `# Hasil review ${pr}\n\n| Nomor | Jenis | Tingkat | Temuan dan dampaknya | Tempat | Status |\n| --- | --- | --- | --- | --- | --- |\n| R-1 | kebenaran | ${rencana.tingkat ?? "rendah"} | x | - | terbuka |\n`);
  lapor("putuskan", `Memakai cara paling sederhana untuk ${pr}`);
  lapor("simpan", `feat(${fitur}): ${pr}`);
  lapor("selesai");
  berhenti();
}

const nilai = (n) => (arg.includes(n) ? arg[arg.indexOf(n) + 1] : null);
if (arg[0] === "-p" && arg[1] === "/usage") {
  const nanti = (jam, isi) => new Date(Date.now() + jam * 3600000).toLocaleString("en-US", isi);
  const pukul = { hour: "numeric", minute: "2-digit" };
  console.log(`You are currently using your subscription to power your Claude Code usage\n\nCurrent session (2x): 14% used · resets ${nanti(1.2, pukul)}\nCurrent week (all models, up to 2x): 16% used · resets ${nanti(110, { month: "short", day: "numeric", year: "numeric", ...pukul })}\nCurrent week (Fable): 0% used\n\nWhat's contributing to your limits usage?\n25% of your usage came from subagents`);
} else if (arg[0] === "agents") console.log(JSON.stringify(semua()));
else if (arg[0] === "logs") console.log("\x1b[2J\x1b[38;2;1;2;3mMenjalankan\x1b[1Ctest\x1b[m\r\n\x1b[5;1H────\r\nMenjalankan test\r\nSemua lulus");
else if (arg[0] === "stop") ubah(arg[1], { state: "stopped" });
else if (arg[0] === "__kerja") kerja(arg[1], arg[2]);
else if (arg.includes("--bg")) {
  if (fs.existsSync(path.join(RUANG, "tolak-folder"))) {
    console.error("Workspace not trusted. Run `claude` in this folder once and accept the trust prompt.");
    process.exit(1);
  }
  const lama = nilai("--resume") && semua().find((s) => s.sessionId === nilai("--resume"));
  const s = { ...(lama || { id: randomUUID().slice(0, 8), cwd: process.cwd(), kind: "background", akun: AKUN, sessionId: randomUUID(), name: nilai("--name") }), state: "working" };
  simpan(s);
  fs.appendFileSync(path.join(RUANG, "panggilan.txt"), `${lama ? "lanjut" : "mulai"} ${s.name} ${arg.join(" ")}\n`);
  // File cepat meniru worker yang melapor selesai sebelum perintah pembukanya kembali.
  if (lama && fs.existsSync(path.join(RUANG, "cepat"))) kerja(s.id, arg.at(-1));
  else spawn(process.execPath, [import.meta.filename, "__kerja", s.id, arg.at(-1)], { cwd: s.cwd, detached: true, stdio: ["ignore", "ignore", fs.openSync(path.join(RUANG, "galat.txt"), "a")] }).unref();
  console.log(`backgrounded · ${s.id} · ${s.name}`);
}
