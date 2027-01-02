// Kebutuhan sampai rencana dikerjakan di sesi pewawancara yang dibuka koordinator, di repo fiturnya dan tanpa pindah branch.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { ANALISIS, FITUR, SKRIP, URUTAN, baca, g, hook, pasangan, skrip, tulis, wajibBerhasil } from "./bantu.mjs";

const ruang = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-claude-"));
tulis(ruang, "skenario.json", "{}");
Object.assign(process.env, { CLAUDE_TIRUAN: ruang, DEV_KIT_CLAUDE: path.join(import.meta.dirname, "claude-tiruan.mjs"), DEV_KIT_JEDA: "300", DEV_KIT_TANPA_LATAR: "1", DEV_KIT_TANPA_BROWSER: "1" });
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
const ketik = (cwd, nama, args, sesi = "k1") => {
  const r = spawnSync("node", [path.join(SKRIP, "jalankan-perintah.mjs")], { cwd, encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: "" }, input: JSON.stringify({ command_name: `ena-lab-dev-kit:${nama}`, command_args: args, cwd, session_id: sesi }) });
  const h = JSON.parse(r.stdout);
  return h.reason ?? h.hookSpecificOutput.additionalContext;
};
const semuaTeks = (r) => `${r.stdout}${r.stderr}`;
const catatan = (pusat) => JSON.parse(baca(pusat, ".git/dev-kit/wawancara.json"));
const panggilan = () => baca(ruang, "panggilan.txt").trim().split("\n");
const { daftarWawancara } = await import("../scripts/sesi-wawancara.mjs");
const keadaan = (pusat, fitur) => daftarWawancara(pusat).find((w) => w.fitur === fitur)?.keadaan;
async function tunggu(pusat, fitur, harap) {
  for (let i = 0; i < 100 && keadaan(pusat, fitur) !== harap; i++) await tidur(150);
  const galat = ["catatan.txt", "galat.txt"].filter((f) => fs.existsSync(path.join(ruang, f))).map((f) => baca(ruang, f)).join("");
  assert.equal(keadaan(pusat, fitur), harap, galat || undefined);
}

const { be, fe } = pasangan();
const LAIN = "susun-beranda";

test("sesi dibuka di repo fiturnya, melanjutkan draf, dan tidak dibuka dua kali", async () => {
  ketik(be, "koordinasi", `kenalkan SATU ${be}`);
  tulis(fe, `docs/fitur/${FITUR}/kebutuhan.md`, "# Kebutuhan\n\nLingkup: terpisah\n\n[PERLU DIJAWAB: ukuran, pengguna]\n");
  const r = skrip(be, "wawancara.mjs", "SATU", FITUR, "--arahan", "Hanya untuk dosen");
  wajibBerhasil(r);
  assert.match(r.stdout, /SESI WAWANCARA DIBUKA: pengingat-tugas \(SATU\)[\s\S]*branch main[\s\S]*klik "Wawancara pengingat-tugas"[\s\S]*claude attach [0-9a-f]{8}/);
  await tunggu(be, FITUR, "menunggu");
  const isi = baca(ruang, `wawancara-${FITUR}.txt`);
  assert.match(isi, /SESI WAWANCARA: pengingat-tugas, tahap kebutuhan[\s\S]*Hanya untuk dosen[\s\S]*PETUNJUK TAHAP KEBUTUHAN[\s\S]*=== template-kebutuhan\.md ===/);
  assert.doesNotMatch(isi, /\$ARGUMENTS|\$\{CLAUDE|<nama-fitur>/);
  assert.equal(fs.realpathSync(catatan(be)[FITUR].folder), fs.realpathSync(fe));
  assert.equal(g(fe, "branch", "--show-current"), "main");

  assert.match(skrip(be, "wawancara.mjs", FITUR).stdout, /SUDAH TERBUKA/);
  assert.equal(panggilan().length, 1);
  // Sesi ini menulis di folder utama, jadi penahan sesi latar dimatikan tanpa menyentuh pengaturan project.
  assert.match(panggilan()[0], /--settings \{"worktree":\{"bgIsolation":"none"\}\}/);
  assert.equal(g(fe, "status", "--porcelain", "--", ".claude"), "");
  assert.match(skrip(be, "kabar.mjs", "SATU", FITUR).stdout, /## Wawancara, pengingat-tugas \(SATU\)[\s\S]*Folder: .*branch main[\s\S]*Menjalankan test\n  \| Semua lulus$/m);
  assert.match(skrip(be, "kabar.mjs", "SATU").stdout, /Wawancara menunggu jawabanmu, pengingat-tugas/);
});

test("sesi yang mati dilanjutkan dari percakapan lamanya", async () => {
  const { idLatar, sesi } = catatan(be)[FITUR];
  const file = path.join(ruang, `${idLatar}.sesi`);
  fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(fs.readFileSync(file, "utf8")), state: "stopped" }));
  assert.match(skrip(be, "wawancara.mjs", "--panel", FITUR).stdout, /DILANJUTKAN/);
  assert.match(panggilan().at(-1), new RegExp(`^lanjut .*bgIsolation.*--resume ${sesi}`));
  await tunggu(be, FITUR, "menunggu");
});

test("hanya koordinator yang membuka sesi, dan permintaan izin tampil sebagai giliran pengguna", () => {
  const coba = (command, session_id) => hook("jaga-perintah.mjs", { tool_name: "Bash", cwd: fe, session_id, tool_input: { command } });
  assert.equal(coba(`node "/p/scripts/wawancara.mjs" SATU ${FITUR}`, "biasa"), "deny");
  assert.notEqual(coba(`node "/p/scripts/wawancara.mjs" SATU ${FITUR}`, "k1"), "deny");
  assert.notEqual(coba(`node "/p/scripts/wawancara.mjs" --baca ${FITUR} --tahap analisis`, "biasa"), "deny");
  assert.equal(coba("cat scripts/wawancara.mjs README.md", "biasa"), "lolos");
  const { sesi } = catatan(be)[FITUR];
  hook("rekam.mjs", { hook_event_name: "UserPromptSubmit", session_id: sesi, cwd: fe, prompt: "ya" });
  assert.equal(keadaan(be, FITUR), "menyiapkan");
  hook("catat-izin.mjs", { tool_name: "Bash", tool_input: { command: "x" }, session_id: sesi, cwd: fe });
  assert.equal(keadaan(be, FITUR), "menunggu");
});

test("dua wawancara di satu folder: gerbang 1 yang kedua menunggu rencana yang pertama", async () => {
  for (const f of [FITUR, LAIN]) {
    tulis(fe, `docs/fitur/${f}/kebutuhan.md`, "# Kebutuhan\n\nLingkup: terpisah\n");
    tulis(fe, `docs/fitur/${f}/analisis.md`, ANALISIS);
  }
  assert.match(semuaTeks(skrip(fe, "wawancara.mjs", "--baca", FITUR, "--tahap", "rencana")), /Gerbang 1 belum disetujui/);
  wajibBerhasil(skrip(be, "wawancara.mjs", "SATU", LAIN));
  await tunggu(be, LAIN, "menunggu");
  assert.match(ketik(fe, "setujui", `1 ${FITUR}`, "w1"), /BERHASIL: Gerbang 1/);
  assert.equal(g(fe, "branch", "--show-current"), `feat/${FITUR}`);
  assert.match(ketik(fe, "setujui", `1 ${LAIN}`, "w2"), /masih dipakai menyusun rencana pengingat-tugas/);
  assert.match(skrip(fe, "wawancara.mjs", "--baca", FITUR).stdout, /tahap rencana[\s\S]*=== template-rencana\.md ===/);
  // Keluaran hook yang terlalu panjang dipotong Claude Code, jadi petunjuknya dibaca lewat skrip.
  const lewatHook = ketik(fe, "wawancara", FITUR, "w1");
  assert.match(lewatHook, /tahap rencana[\s\S]*Petunjuk tahap ini panjang[\s\S]*--baca pengingat-tugas --tahap rencana/);
  assert.ok(lewatHook.length < 10000);
  tulis(fe, `docs/fitur/${FITUR}/rencana.md`, `# Rencana\n\n${URUTAN}| FE-1 | ${JSON.parse(baca(fe, ".claude/dev-kit.json")).nama} | Layar | KP-1 | - | - | - |\n`);
  tulis(fe, `docs/fitur/${FITUR}/mockup/01-a.html`, "<title>A</title>\n");
  assert.match(ketik(fe, "setujui", `2 ${FITUR}`, "w1"), /BERHASIL: Gerbang 2/);
  assert.equal(keadaan(be, FITUR), "selesai");

  // Pengaturan pribadi yang belum di-commit tidak menahan, dan draf fitur kedua ikut terbawa.
  tulis(fe, ".claude/settings.json", "{}\n");
  assert.match(ketik(fe, "setujui", `1 ${LAIN}`, "w2"), /dikembalikan dari feat\/pengingat-tugas ke main[\s\S]*BERHASIL: Gerbang 1/);
  assert.equal(g(fe, "branch", "--show-current"), `feat/${LAIN}`);
  assert.equal(g(fe, "ls-tree", "-r", "--name-only", "HEAD", "--", `docs/fitur/${FITUR}`), "");
  assert.match(g(fe, "ls-tree", "-r", "--name-only", `feat/${FITUR}`, "--", "docs/fitur"), /pengingat-tugas\/rencana\.md/);
  // Folder sudah berpindah, tetapi wawancara pertama tetap tercatat selesai.
  assert.equal(keadaan(be, FITUR), "selesai");
});

test("fitur lama yang diubah di branch fitur lain: dua persetujuannya tetap di satu branch", async () => {
  // LAMA sudah ada di branch utama, dan kebutuhannya diubah di branch LAIN yang rencananya sudah disetujui.
  const LAMA = "ganti-akun", BARU = "naik-versi", nama = JSON.parse(baca(fe, ".claude/dev-kit.json")).nama;
  const rencana = (f) => { tulis(fe, `docs/fitur/${f}/rencana.md`, `# Rencana\n\n${URUTAN}| FE-1 | ${nama} | Layar | KP-1 | - | - | - |\nMockup: tidak perlu, uji\n`); };
  const isi = (f) => { tulis(fe, `docs/fitur/${f}/kebutuhan.md`, "# Kebutuhan\n\nLingkup: terpisah\n"); tulis(fe, `docs/fitur/${f}/analisis.md`, ANALISIS); };
  rencana(LAIN);
  assert.match(ketik(fe, "setujui", `2 ${LAIN}`, "w2"), /BERHASIL: Gerbang 2/);
  g(fe, "switch", "-q", "main");
  isi(LAMA);
  g(fe, "add", `docs/fitur/${LAMA}`);
  g(fe, "commit", "-qm", "docs(ganti-akun): lama");
  g(fe, "switch", "-q", `feat/${LAIN}`);
  g(fe, "merge", "-q", "--no-edit", "main");
  isi(BARU);
  wajibBerhasil(skrip(be, "wawancara.mjs", "SATU", LAMA));
  await tunggu(be, LAMA, "menunggu");
  assert.match(skrip(be, "wawancara.mjs", "SATU", BARU).stdout, /SATU FOLDER dengan wawancara ganti-akun/);
  await tunggu(be, BARU, "menunggu");
  assert.match(ketik(fe, "setujui", `1 ${LAMA}`, "w3"), /BERHASIL: Gerbang 1/);
  assert.equal(catatan(be)[LAMA].cabang, `feat/${LAIN}`);
  assert.match(ketik(fe, "setujui", `1 ${BARU}`, "w4"), /Selesaikan dulu sampai setujui 2 untuk ganti-akun/);
  assert.equal(g(fe, "branch", "--show-current"), `feat/${LAIN}`);
  // Folder yang dipindah dengan cara lain juga tidak menerima gerbang 2.
  rencana(LAMA);
  g(fe, "switch", "-qc", "feat/lain-lagi", "main");
  tulis(fe, `docs/fitur/${LAMA}/persetujuan.json`, g(fe, "show", `feat/${LAIN}:docs/fitur/${LAMA}/persetujuan.json`));
  assert.match(ketik(fe, "setujui", `2 ${LAMA}`, "w3"), /Gerbang 1 ganti-akun disetujui di branch feat\/susun-beranda/);
  fs.rmSync(path.join(fe, `docs/fitur/${LAMA}/persetujuan.json`));
  g(fe, "switch", "-q", `feat/${LAIN}`);
  assert.match(ketik(fe, "setujui", `2 ${LAMA}`, "w3"), /BERHASIL: Gerbang 2/);
  assert.match(ketik(fe, "setujui", `1 ${BARU}`, "w4"), /BERHASIL: Gerbang 1/);
});

test("fitur baru dibuka di project inti, atau di repo yang disebut", async () => {
  wajibBerhasil(skrip(be, "wawancara.mjs", "SATU", "fitur-baru"));
  assert.equal(fs.realpathSync(catatan(be)["fitur-baru"].folder), fs.realpathSync(be));
  const { nama } = JSON.parse(baca(be, ".claude/dev-kit.json")).repoTerkait[0];
  assert.match(semuaTeks(skrip(be, "wawancara.mjs", "SATU", "fitur-layar", "--repo", "salah")), /tidak ada di SATU/);
  wajibBerhasil(skrip(be, "wawancara.mjs", "SATU", "fitur-layar", "--repo", nama));
  assert.equal(fs.realpathSync(catatan(be)["fitur-layar"].folder), fs.realpathSync(fe));
  // Dibuka lagi tanpa --repo tetap kembali ke folder yang sama.
  await tunggu(be, "fitur-layar", "menunggu");
  assert.match(skrip(be, "wawancara.mjs", "fitur-layar").stdout, /SUDAH TERBUKA/);
  await tunggu(be, "fitur-baru", "menunggu");
});

test("setiap perintah yang punya skrip terdaftar di hook", () => {
  const isi = baca(SKRIP, "jalankan-perintah.mjs"), awal = isi.indexOf("const PERINTAH = {");
  const perintah = [...isi.slice(awal, isi.indexOf("\n};", awal)).matchAll(/^ {2}(\w+): \(/gm)].map((m) => m[1]);
  const { matcher } = JSON.parse(baca(path.join(SKRIP, ".."), "hooks/hooks.json")).hooks.UserPromptExpansion[0];
  assert.ok(perintah.includes("wawancara") && perintah.length > 10);
  for (const p of perintah) assert.match(`ena-lab-dev-kit:${p}`, new RegExp(matcher), p);
});
