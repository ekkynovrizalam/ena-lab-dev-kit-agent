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
const { catatWawancara, daftarWawancara, syaratTerbuka } = await import("../scripts/sesi-wawancara.mjs");
const { susunPapan } = await import("../scripts/papan.mjs");
const { ringkasKoordinasi } = await import("../scripts/ringkas-koordinasi.mjs");
const { susunTugas } = await import("../scripts/tugas.mjs");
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

test("sesi yang ditutup berbeda dari yang menunggu, tidak dihitung, dan bisa dilanjutkan", async () => {
  const lihat = () => {
    const { worker, perlu } = ringkasKoordinasi(be);
    return { w: worker.find((x) => x.fitur === FITUR), perlu: perlu.filter((x) => x.fitur === FITUR).length, tugas: susunTugas([{ id: "Fitur", fitur: FITUR, repo: "frontend", kolom: "proses" }], { worker, perlu })[0] };
  };
  const hidup = lihat();
  assert.deepEqual([hidup.w.keadaan, hidup.perlu, hidup.tugas.keadaan], ["menunggu", 1, "perlu"]);
  assert.match(hidup.w.lihat, /claude attach/);
  // claude stop dan /stop sama-sama memicu SessionEnd. Status di claude agents tetap "done", seperti aslinya.
  const { sesi, idLatar } = catatan(be)[FITUR];
  for (const reason of ["other", "prompt_input_exit"]) {
    hook("rekam.mjs", { hook_event_name: "SessionEnd", session_id: sesi, cwd: fe, reason });
    const mati = lihat();
    assert.deepEqual([mati.w.keadaan, mati.w.lihat, mati.w.idLatar, mati.perlu, mati.tugas.keadaan], ["ditutup", null, null, 0, "ditutup"]);
    assert.match(mati.tugas.berikut, /Lanjutkan wawancara/);
    assert.doesNotMatch(skrip(be, "kabar.mjs", "SATU", FITUR).stdout, /menunggu jawabanmu|claude attach/);
    // Dibuka lagi dengan claude attach, tanpa lewat dev-kit.
    hook("rekam.mjs", { hook_event_name: "SessionStart", session_id: sesi, cwd: fe, source: "resume" });
    assert.deepEqual([lihat().w.keadaan, lihat().perlu], ["menunggu", 1]);
  }
  hook("rekam.mjs", { hook_event_name: "SessionEnd", session_id: sesi, cwd: fe, reason: "other" });
  assert.equal(JSON.parse(baca(ruang, `${idLatar}.sesi`)).state, "done");
  assert.match(skrip(be, "wawancara.mjs", "--panel", FITUR).stdout, /DILANJUTKAN/);
  assert.match(panggilan().at(-1), new RegExp(`--resume ${sesi}`));
  await tunggu(be, FITUR, "menunggu");
  assert.equal(lihat().perlu, 1);
});

test("wawancara yang dibatalkan keluar dari daftar tanpa menghapus apa pun, dan berhenti hanya menyebutkan yang terbuka", async () => {
  const { idLatar, sesi } = catatan(be)[FITUR], ada = () => ringkasKoordinasi(be).worker.some((w) => w.fitur === FITUR);
  // Berhenti tidak menutup wawancara, karena pengguna bisa sedang menulis di sana.
  assert.match(ketik(be, "koordinasi", "berhenti"), new RegExp(`tidak ikut ditutup:\\n- ${FITUR}\\..*claude stop ${idLatar}`));
  assert.equal(keadaan(be, FITUR), "menunggu");
  const isi = baca(fe, `docs/fitur/${FITUR}/kebutuhan.md`), cabang = g(fe, "branch", "--show-current");
  assert.match(skrip(be, "wawancara.mjs", "--batal", "SATU", FITUR).stdout, /WAWANCARA DIBATALKAN: pengingat-tugas[\s\S]*Dokumennya tetap ada/);
  assert.equal(JSON.parse(baca(ruang, `${idLatar}.sesi`)).state, "stopped");
  assert.equal(ada(), false);
  assert.deepEqual([baca(fe, `docs/fitur/${FITUR}/kebutuhan.md`), g(fe, "branch", "--show-current")], [isi, cabang]);
  assert.doesNotMatch(ketik(be, "koordinasi", "berhenti"), /tidak ikut ditutup/);
  assert.match(semuaTeks(skrip(be, "wawancara.mjs", "--batal", "SATU", FITUR)), /Tidak ada wawancara pengingat-tugas yang berjalan/);
  // Dilanjutkan lagi dari percakapan yang sama.
  assert.match(skrip(be, "wawancara.mjs", "SATU", FITUR).stdout, /DILANJUTKAN/);
  assert.match(panggilan().at(-1), new RegExp(`--resume ${sesi}`));
  await tunggu(be, FITUR, "menunggu");
  assert.equal(ada(), true);
});

test("hanya koordinator yang membuka sesi, dan permintaan izin tampil sebagai giliran pengguna", () => {
  const coba = (command, session_id) => hook("jaga-perintah.mjs", { tool_name: "Bash", cwd: fe, session_id, tool_input: { command } });
  assert.equal(coba(`node "/p/scripts/wawancara.mjs" SATU ${FITUR}`, "biasa"), "deny");
  assert.notEqual(coba(`node "/p/scripts/wawancara.mjs" SATU ${FITUR}`, "k1"), "deny");
  assert.equal(coba(`node "/p/scripts/wawancara.mjs" --batal SATU ${FITUR}`, "biasa"), "deny");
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
  // Selama Claude fitur pertama masih bekerja, folder tidak dipindah di bawahnya.
  assert.match(ketik(fe, "setujui", `1 ${LAIN}`, "w2"), /Claude untuk pengingat-tugas masih bekerja di folder ini/);
  assert.equal(g(fe, "branch", "--show-current"), `feat/${FITUR}`);
  hook("rekam.mjs", { hook_event_name: "Stop", session_id: "w1", cwd: fe });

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
  // Drafnya sudah ditulis di folder ini sebelum ada folder khusus, jadi diselesaikan di sini.
  fs.appendFileSync(path.join(fe, `docs/fitur/${LAMA}/kebutuhan.md`), "\nBerubah.\n");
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
  for (const n of ["persetujuan.json", "kebutuhan.md"]) tulis(fe, `docs/fitur/${LAMA}/${n}`, `${g(fe, "show", `feat/${LAIN}:docs/fitur/${LAMA}/${n}`)}\n`);
  assert.match(ketik(fe, "setujui", `2 ${LAMA}`, "w3"), /Gerbang 1 ganti-akun disetujui di branch feat\/susun-beranda/);
  fs.rmSync(path.join(fe, `docs/fitur/${LAMA}/persetujuan.json`));
  g(fe, "restore", `docs/fitur/${LAMA}/kebutuhan.md`);
  g(fe, "switch", "-q", `feat/${LAIN}`);
  assert.match(ketik(fe, "setujui", `2 ${LAMA}`, "w3"), /BERHASIL: Gerbang 2/);
  assert.match(ketik(fe, "setujui", `1 ${BARU}`, "w4"), /BERHASIL: Gerbang 1/);
});

test("fitur baru mendapat folder dan branch sendiri, dan folder utama tidak berubah", async () => {
  const sebelum = [be, fe].map((r) => g(r, "branch", "--show-current"));
  const r = skrip(be, "wawancara.mjs", "SATU", "fitur-baru");
  wajibBerhasil(r);
  assert.match(r.stdout, /-rencana-fitur-baru, branch feat\/fitur-baru\. Folder ini khusus/);
  assert.equal(fs.realpathSync(catatan(be)["fitur-baru"].folder), `${fs.realpathSync(be)}-rencana-fitur-baru`);
  const { nama } = JSON.parse(baca(be, ".claude/dev-kit.json")).repoTerkait[0];
  assert.match(semuaTeks(skrip(be, "wawancara.mjs", "SATU", "fitur-layar", "--repo", "salah")), /tidak ada di SATU/);
  wajibBerhasil(skrip(be, "wawancara.mjs", "SATU", "fitur-layar", "--repo", nama));
  const layar = catatan(be)["fitur-layar"].folder;
  assert.equal(fs.realpathSync(layar), `${fs.realpathSync(fe)}-rencana-fitur-layar`);
  // Dibuka lagi tanpa --repo tetap kembali ke folder yang sama.
  await tunggu(be, "fitur-layar", "menunggu");
  assert.match(skrip(be, "wawancara.mjs", "fitur-layar").stdout, /SUDAH TERBUKA/);
  await tunggu(be, "fitur-baru", "menunggu");
  assert.match(baca(ruang, "wawancara-fitur-layar.txt"), /Folder dan branch ini khusus untuk fitur ini/);
  assert.deepEqual([be, fe].map((x) => g(x, "branch", "--show-current")), sebelum);
});

test("dua fitur disetujui bergantian tanpa saling menunggu, lalu diserahkan dari foldernya", async () => {
  const { nama } = JSON.parse(baca(fe, ".claude/dev-kit.json")), DUA = "fitur-dua";
  const r = skrip(be, "wawancara.mjs", "SATU", DUA, "--repo", "frontend");
  wajibBerhasil(r);
  assert.doesNotMatch(r.stdout, /SATU FOLDER/);
  await tunggu(be, DUA, "menunggu");
  const folder = Object.fromEntries(["fitur-layar", DUA].map((f) => [f, catatan(be)[f].folder]));
  const utama = g(fe, "rev-parse", "HEAD"), cabang = g(fe, "branch", "--show-current");
  for (const [f, j] of Object.entries(folder)) {
    tulis(j, `docs/fitur/${f}/kebutuhan.md`, "# Kebutuhan\n\nLingkup: terpisah\n");
    tulis(j, `docs/fitur/${f}/analisis.md`, ANALISIS);
  }
  for (const [f, j] of Object.entries(folder)) assert.match(ketik(j, "setujui", `1 ${f}`, `s-${f}`), /BERHASIL: Gerbang 1/);
  for (const [f, j] of Object.entries(folder)) {
    tulis(j, `docs/fitur/${f}/rencana.md`, `# Rencana\n\n${URUTAN}| FE-1 | ${nama} | Layar | KP-1 | - | - | - |\nMockup: tidak perlu, uji\n`);
    assert.match(semuaTeks(skrip(j, "wawancara.mjs", "--lapor", f, "--isi", "x")), /Laporan dikirim setelah rencananya disetujui/);
    assert.match(ketik(j, "setujui", `2 ${f}`, `s-${f}`), /BERHASIL: Gerbang 2[\s\S]*LAPOR KE OM KOOR SEKARANG/);
    assert.equal(g(j, "branch", "--show-current"), `feat/${f}`);
    assert.equal(g(j, "ls-tree", "-r", "--name-only", "HEAD", "--", "docs/fitur").includes(Object.keys(folder).find((x) => x !== f)), false);
  }
  assert.deepEqual([g(fe, "rev-parse", "HEAD"), g(fe, "branch", "--show-current")], [utama, cabang]);
  // Diketik di folder utama, pengguna diarahkan ke folder fiturnya.
  const arah = ketik(fe, "bangun", DUA, "u1");
  assert.ok(arah.includes("disusun di foldernya sendiri") && arah.includes(`-rencana-${DUA}`), arah);
  // Papan membaca folder fitur itu, bukan folder utama yang belum memuat dokumennya.
  const induk = susunPapan(be, JSON.parse(baca(be, ".claude/dev-kit.json"))).kartu.find((k) => k.fitur === DUA && k.id === "Rencana");
  assert.deepEqual([induk?.status, fs.realpathSync(induk.letak)], ["Kebutuhan dan rencana disetujui", fs.realpathSync(folder[DUA])]);
  // Pewawancara melapor sendiri. Syarat di luar tabel PR menahan papan dan penyerahannya sampai pengguna memastikannya.
  const kartu = () => susunPapan(be, JSON.parse(baca(be, ".claude/dev-kit.json"))).kartu.find((k) => k.fitur === DUA && k.id === "FE-1");
  assert.ok(kartu().aksi.length > 0);
  assert.match(skrip(folder[DUA], "wawancara.mjs", "--lapor", DUA, "--isi", "Satu PR", "--syarat", "fitur-layar sudah rilis", "--syarat", "angka lama dicatat").stdout, /TERLAPOR: fitur-dua, dengan 2 syarat/);
  assert.deepEqual([kartu().aksi, kartu().status], [[], "Belum boleh dimulai sebelum: fitur-layar sudah rilis; angka lama dicatat"]);
  assert.match(skrip(be, "kabar.mjs", "SATU", DUA).stdout, /belum boleh dimulai sebelum: fitur-layar sudah rilis[\s\S]*Laporan pewawancara: Satu PR/);
  assert.match(semuaTeks(skrip(be, "tugaskan.mjs", "SATU", DUA)), /belum boleh dimulai[\s\S]*- angka lama dicatat[\s\S]*--syarat-terpenuhi/);
  assert.equal(syaratTerbuka(be, DUA).length, 2);
  // Hanya sesi koordinator yang menyerahkan, dan tanda itu tidak membuat fitur yang sudah disebut ditanya lagi.
  const jaga = (command, session_id) => hook("jaga-perintah.mjs", { tool_name: "Bash", cwd: fe, session_id, tool_input: { command } });
  hook("rekam.mjs", { hook_event_name: "UserPromptSubmit", session_id: "k1", cwd: be, prompt: `${DUA} syaratnya sudah terpenuhi` });
  assert.equal(jaga(`node "/p/scripts/tugaskan.mjs" SATU ${DUA} --syarat-terpenuhi`, "k1"), "lolos");
  assert.notEqual(jaga(`node "/p/scripts/wawancara.mjs" --lapor ${DUA} --isi "x"`, "biasa"), "deny");
  catatWawancara(be, DUA, { syaratTerpenuhi: new Date().toISOString() });
  assert.ok(kartu().aksi.length > 0);
  // Folder penyusun tidak memakai jatah folder worker.
  const { folderUntukPr } = await import("../scripts/folder-kerja.mjs");
  const { statusUrutan } = await import("../scripts/urutan.mjs");
  for (const [f, j] of Object.entries(folder)) {
    const pr = statusUrutan(j, JSON.parse(baca(j, ".claude/dev-kit.json")), f).pr[0];
    const kerja = folderUntukPr(j, f, pr);
    assert.match(g(kerja, "branch", "--show-current"), new RegExp(`^feat/${f}-fe-1$`));
    assert.ok(fs.existsSync(path.join(kerja, `docs/fitur/${f}/rencana.md`)));
  }
  // Yang belum digabung tidak dihapus.
  const tutup = ketik(fe, "paralel", "tutup", "u1");
  assert.match(tutup, new RegExp(`-rencana-${DUA} dibiarkan: branch feat/${DUA} belum digabung`));
  // Setelah digabung ke branch utama, foldernya boleh dihapus.
  const sini = g(fe, "branch", "--show-current");
  g(fe, "switch", "-q", "main");
  g(fe, "merge", "-q", "--no-edit", `feat/${DUA}`);
  assert.match(ketik(fe, "paralel", "tutup", "u1"), new RegExp(`-rencana-${DUA} dihapus`));
  assert.equal(fs.existsSync(folder[DUA]), false);
  // Kebutuhannya berubah: dibuka lagi di folder baru, di branch yang sama dan sudah disusulkan.
  const lagi = skrip(be, "wawancara.mjs", "SATU", DUA, "--tahap", "kebutuhan");
  wajibBerhasil(lagi);
  assert.match(lagi.stdout, new RegExp(`-rencana-${DUA}, branch feat/${DUA}\\.`));
  assert.equal(g(catatan(be)[DUA].folder, "rev-parse", "HEAD"), g(fe, "rev-parse", "main"));
  await tunggu(be, DUA, "menunggu");
  g(fe, "switch", "-q", sini);
});

test("bangun ditahan bila folder dipegang Claude lain untuk fitur lain yang sedang menunggu", () => {
  hook("rekam.mjs", { hook_event_name: "Stop", session_id: "s-lain", cwd: be });
  ketik(be, "kebutuhan", "fitur-tangan", "s-lain");
  hook("rekam.mjs", { hook_event_name: "Stop", session_id: "s-lain", cwd: be });
  assert.match(ketik(be, "bangun", FITUR, "s-bangun"), /masih terbuka di folder ini \(fitur-tangan[\s\S]*paralel/);
  assert.doesNotMatch(ketik(be, "bangun", FITUR, "s-bangun"), /masih terbuka di folder ini/);
});

test("setiap perintah yang punya skrip terdaftar di hook", () => {
  const isi = baca(SKRIP, "jalankan-perintah.mjs"), awal = isi.indexOf("const PERINTAH = {");
  const perintah = [...isi.slice(awal, isi.indexOf("\n};", awal)).matchAll(/^ {2}(\w+): \(/gm)].map((m) => m[1]);
  const { matcher } = JSON.parse(baca(path.join(SKRIP, ".."), "hooks/hooks.json")).hooks.UserPromptExpansion[0];
  assert.ok(perintah.includes("wawancara") && perintah.length > 10);
  for (const p of perintah) assert.match(`ena-lab-dev-kit:${p}`, new RegExp(matcher), p);
});
