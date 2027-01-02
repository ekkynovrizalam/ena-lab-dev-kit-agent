// Koordinator yang tidak terikat ke satu project: worker dibuat di repo yang benar dari folder mana pun.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { dasarKerja } from "../scripts/dasar-kerja.mjs";
import { ringkasKoordinasi } from "../scripts/ringkas-koordinasi.mjs";
import { catatWawancara, syaratTerbuka } from "../scripts/sesi-wawancara.mjs";
import { FITUR, SKRIP, URUTAN, baca, daftarPr, g, hook, isiGerbang1, pasangan, sepertiGithub, setujui, skrip, tulis, wajibBerhasil } from "./bantu.mjs";

const D = `docs/fitur/${FITUR}`;
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
const ruang = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-claude-"));
const luar = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-luar-"));
tulis(ruang, "skenario.json", JSON.stringify({ T: { file: { "src/celah.js": "1\n" } }, "FE-1": { file: { "src/layar.js": "1\n" } } }));
Object.assign(process.env, { CLAUDE_TIRUAN: ruang, DEV_KIT_CLAUDE: path.join(import.meta.dirname, "claude-tiruan.mjs"), DEV_KIT_JEDA: "300", DEV_KIT_TANPA_LATAR: "1", DEV_KIT_TANPA_BROWSER: "1" });

const ketik = (cwd, nama, args, { sesi = "s1", awal = "" } = {}) => {
  const r = spawnSync("node", [path.join(SKRIP, "jalankan-perintah.mjs")], { cwd, encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: awal }, input: JSON.stringify({ command_name: `ena-lab-dev-kit:${nama}`, command_args: args, cwd, session_id: sesi }) });
  const h = JSON.parse(r.stdout);
  return h.reason ?? h.hookSpecificOutput.additionalContext;
};
const catatan = (akar) => JSON.parse(baca(akar, ".git/dev-kit/koordinasi.json"))[FITUR];
async function tunggu(akar, id, keadaan) {
  for (let i = 0; i < 150 && catatan(akar).pr[id]?.keadaan !== keadaan; i++) await tidur(200);
  assert.equal(catatan(akar).pr[id]?.keadaan, keadaan, fs.existsSync(path.join(ruang, "catatan.txt")) ? `${baca(ruang, "catatan.txt")}${baca(ruang, "galat.txt")}` : "");
}

// Fitur yang hanya untuk frontend, dengan satu temuan yang diperbaiki di backend.
const { be, fe } = pasangan();
for (const r of [be, fe]) {
  tulis(r, ".claude/dev-kit.json", JSON.stringify({ ...JSON.parse(baca(r, ".claude/dev-kit.json")), ...(r === fe ? { nama: "frontend" } : {}), perintah: { lint: "node -e 0", test: "node -e 0" } }));
  g(r, "commit", "-qam", "perintah");
}
g(fe, "push", "-q", "origin", "main");
isiGerbang1(fe);
tulis(fe, `${D}/kebutuhan.md`, "# Kebutuhan\n\nLingkup: terpisah\n");
wajibBerhasil(setujui(fe, 1));
tulis(fe, `${D}/rencana.md`, `# Rencana\n\n${URUTAN}| FE-1 | frontend | Layar | KP-1 | - | - | - |\n| FE-2 | frontend | Lain | KP-1 | - | - | - |\n`);
tulis(fe, `${D}/mockup/01-daftar.html`, "<title>Daftar</title>\n");
wajibBerhasil(setujui(fe, 2));
const dicatat = skrip(fe, "catat-temuan.mjs", "catat", FITUR, "--judul", "Akses belum dibatasi", "--jenis", "keamanan", "--sifat", "wajib", "--asal", "branch-utama", "--ringkasan", "Rinciannya di percakapan", "--repo", "contoh");
wajibBerhasil(dicatat);
const T = dicatat.stdout.match(/T-[0-9a-f]{4}/)[0];

test("folder tempat Claude dibuka yang berlaku, bukan folder yang sedang dibaca Claude", () => {
  assert.match(ketik(fe, "bangun", `${FITUR} ${T}`), /diperbaiki di repo contoh, dan kamu sedang di frontend[\s\S]*ena-lab-dev-kit:koordinasi T-/);
  // Claude dibuka di backend, tetapi sedang membaca frontend.
  const r = ketik(fe, "bangun", `${FITUR} ${T}`, { awal: be });
  assert.match(r, /TEMUAN YANG DIKERJAKAN/);
  g(be, "switch", "-q", "main");
  g(be, "branch", "-D", `fix/${T.toLowerCase()}`);
  g(be, "clean", "-fdq", "docs");
});

test("project dikenalkan sekali, dan Claude hanya bisa membuat worker dari sesi koordinator", () => {
  assert.match(ketik(luar, "koordinasi", `kenalkan INGRAM ${be}`), /Project INGRAM dikenal[\s\S]*KOORDINATOR UNTUK SEMUA PROJECT\n## INGRAM\nRepo: contoh di .*, frontend di /);
  assert.match(ketik(luar, "koordinasi", `kenalkan LAIN ${luar}`), /belum memakai dev-kit/);
  const coba = (command, sesi) => hook("jaga-perintah.mjs", { tool_name: "Bash", cwd: luar, session_id: sesi, tool_input: { command } });
  const perintah = `node "/p/scripts/tugaskan.mjs" INGRAM ${T} --arahan "Batasi ke pemilik data"`;
  const bilang = (prompt) => hook("rekam.mjs", { hook_event_name: "UserPromptSubmit", session_id: "s1", cwd: luar, prompt });
  assert.equal(coba(perintah, "sesi-lain"), "deny");
  assert.equal(coba(perintah, "s1"), "ask");
  bilang(`tolong kerjakan ${T}`);
  assert.equal(coba(perintah, "s1"), "lolos");
  assert.equal(coba(`node "/p/scripts/tugaskan.mjs" INGRAM ${FITUR}`, "s1"), "ask");
  assert.equal(coba(`${perintah} && rm -rf x`, "s1"), "deny");
  assert.equal(coba(`sh -c 'node /p/scripts/tugaskan.mjs ${T}'`, "s1"), "deny");
  // Claude tidak bisa mendaftarkan sesinya sendiri, dan koordinator tidak mengubah kode project.
  const tulisFile = (file_path, session_id = "s1") => hook("jaga-file.mjs", { cwd: luar, session_id, tool_input: { file_path, content: "{}" } });
  assert.equal(tulisFile(path.join(process.env.DEV_KIT_RUMAH, "sesi.json")), "deny");
  assert.equal(coba("echo '{}' > ~/.config/ena-lab-dev-kit/sesi.json", "x"), "deny");
  assert.equal(tulisFile(path.join(be, "src/a.js")), "deny");
  const bacaFile = (session_id) => hook("jaga-baca.mjs", { tool_name: "Read", cwd: luar, session_id, tool_input: { file_path: path.join(be, "src/a.js") } }, { TMPDIR: "/tidak-ada" });
  assert.equal(bacaFile("s1"), "lolos");
  // Yang sudah disebut tetap diingat di pesan berikutnya.
  bilang("bagaimana kabarnya");
  assert.equal(coba(perintah, "s1"), "lolos");
  // Nama fitur harus persis, dan kabar otomatis bukan ucapan pengguna.
  const serahkan = (...kata) => coba(`node "/p/scripts/tugaskan.mjs" ${kata.join(" ")}`, "s1");
  bilang(`bahas ${FITUR.replaceAll("-", " ")} dan ${FITUR}-baru`);
  bilang(`<task-notification>${FITUR} selesai</task-notification>`);
  assert.equal(serahkan("INGRAM", FITUR), "ask");
  // Nomor PR dipakai ulang di fitur lain, jadi tidak ikut diingat setelah pekerjaan lain disebut.
  bilang("kerjakan FE-1");
  bilang("kok bisa ditolak");
  assert.equal(serahkan("INGRAM", FITUR, "FE-1"), "lolos");
  assert.equal(serahkan("INGRAM", FITUR, "FE-2"), "ask");
  bilang("lanjutkan fitur-lain");
  assert.equal(serahkan("INGRAM", FITUR, "FE-1"), "ask");
  bilang(`Lanjutkan ${FITUR}.`);
  bilang("kok bisa ditolak");
  assert.equal(serahkan("INGRAM", FITUR), "lolos");
  assert.equal(serahkan("INGRAM", FITUR, "FE-2"), "lolos");
  // Mencari teks bukan membuat worker, tetapi menyalin atau meneruskan skripnya tetap ditolak.
  for (const c of ["grep -rn tugaskan scripts | head -5", "cat scripts/tugaskan.mjs 2>/dev/null", "git log -S tugaskan"]) assert.equal(coba(c, "sesi-lain"), "lolos", c);
  for (const c of ["cat tugaskan.mjs | node - x", "cat tugaskan.mjs > x.mjs", "echo $(node tugaskan.mjs x)", "grep -l tugaskan * | xargs node", "echo x; node tugaskan.mjs x"]) assert.equal(coba(c, "sesi-lain"), "deny", c);
  // Memeriksa worker dengan perintah susunan sendiri membuat pengguna ditanya, jadi diarahkan ke kabar.mjs.
  for (const c of ["CLAUDE_CONFIG_DIR=/x claude logs 2e9d830f 2>&1 | tail -c 2500", "date; claude agents --json", 'echo "$(claude logs 2e9d830f)"', "grep -v x /private/tmp/claude-501/p/s/tasks/bni1.output; echo y"]) {
    assert.equal(coba(c, "s1"), "deny", c);
    assert.notEqual(coba(c, "sesi-lain"), "deny", c);
  }
  assert.notEqual(coba("claude --version", "s1"), "deny");
  assert.match(skrip(luar, "kabar.mjs", "ingram").stdout, new RegExp(`${T} \\(contoh\\) Akses belum dibatasi`));
  assert.match(skrip(luar, "tugaskan.mjs", "SALAH", FITUR).stdout, /Project SALAH belum dikenal/);
});

test("temuan dikerjakan worker di repo yang benar, tanpa menyalakan PR lain", async () => {
  wajibBerhasil(skrip(luar, "kabar.mjs"));
  const r = skrip(luar, "tugaskan.mjs", "INGRAM", T, "--arahan", "Batasi ke pemilik data");
  wajibBerhasil(r);
  assert.match(r.stdout, /DISERAHKAN KE WORKER di repo contoh \(INGRAM\)[\s\S]*worker mulai bekerja/);
  await tunggu(be, T, "siap-manusia");
  const d = catatan(be);
  assert.deepEqual(Object.keys(d.pr), [T]);
  assert.equal(d.arahan[T], "Batasi ke pemilik data");
  // Permintaan awalnya sampai ke panel, tetapi tidak ke riwayat atau halaman papan, karena arahan bisa memuat rincian celah.
  const { minta } = ringkasKoordinasi(be).worker.find((w) => w.id === T);
  assert.deepEqual([minta.disebut, minta.arahan], [true, "Batasi ke pemilik data"]);
  assert.deepEqual(minta.dasar, { dokumen: [{ nama: `docs/temuan/${T}.md`, ket: "catatan temuan" }], ringkasan: "Rinciannya di percakapan" });
  assert.deepEqual(dasarKerja(FITUR, "FE-1", fe).dokumen.map((d) => path.basename(d.nama)), ["rencana.md", "kebutuhan.md", "mockup"]);
  const kejadian = baca(be, ".git/dev-kit/riwayat.jsonl").trim().split("\n").map((b) => JSON.parse(b)).filter((r) => r.pr === T);
  assert.ok(kejadian.some((r) => r.teks === "Diserahkan ke worker") && kejadian.some((r) => r.jenis === "commit" && /^[0-9a-f]{7} /.test(r.teks)));
  for (const f of ["riwayat.jsonl", "pantau.html"]) assert.doesNotMatch(baca(be, `.git/dev-kit/${f}`), /Batasi ke pemilik data/);
  // Yang selesai sejak terakhir ditanya disebut lebih dulu, sekali saja. Tidak ada lagi pemantauan berkala.
  const kabar = skrip(luar, "kabar.mjs").stdout;
  assert.match(skrip(luar, "kabar.mjs", "tunggu").stdout, /tidak lagi memantau/);
  assert.match(kabar, new RegExp(`YANG BARU SEJAK TERAKHIR DITANYA\\n## INGRAM[\\s\\S]*Gabungkan perbaikannya, ${FITUR} ${T}[\\s\\S]*KEADAAN SEKARANG`));
  const lagi = skrip(luar, "kabar.mjs").stdout;
  assert.match(lagi, /^KEADAAN SEKARANG/);
  assert.doesNotMatch(lagi, /YANG BARU/);
  const rinci = skrip(luar, "kabar.mjs", "INGRAM", T.toLowerCase()).stdout;
  assert.match(rinci, new RegExp(`## ${T}, ${FITUR} \\(INGRAM\\)[\\s\\S]*branch fix/${T.toLowerCase()}, belum ada di server\\nCommit terakhir:\\n  [0-9a-f]{7}`));
  assert.match(skrip(luar, "kabar.mjs", "INGRAM", "T-0000").stdout, /Tidak ada worker atau wawancara bernama T-0000/);
  assert.notEqual(d.pr[T].folder, be);
  const branch = `fix/${T.toLowerCase()}`;
  assert.match(g(be, "ls-tree", "-r", "--name-only", branch), new RegExp(`docs/temuan/${T}.md[\\s\\S]*docs/temuan/${T.toLowerCase()}/hasil-uji.md[\\s\\S]*src/celah.js`));
  const papan = skrip(be, "pantau.mjs").stdout;
  assert.match(papan, /Gabungkan perbaikannya[\s\S]*git merge --no-ff fix\/t-/);
  g(be, "merge", "-q", "--no-ff", branch, "-m", "chore(contoh): gabung");
  assert.match(skrip(be, "pantau.mjs").stdout, new RegExp(`${T} \\(contoh\\)[^\\n]*selesai dan sudah digabung`));
  assert.match(ketik(luar, "koordinasi", T), /DITOLAK: T-.*selesai/);
});

test("satu PR dari fitur yang dokumennya di frontend bisa dimulai dari folder mana pun", async () => {
  // Syarat mulai yang dilaporkan pewawancara menahan penyerahan sampai pengguna memastikannya.
  catatWawancara(be, FITUR, { folder: fe, selesai: new Date().toISOString(), syarat: ["fitur lain sudah rilis"] });
  assert.match(ketik(luar, "koordinasi", `ingram ${FITUR} fe-1`), /DITOLAK[\s\S]*belum boleh dimulai[\s\S]*- fitur lain sudah rilis/);
  assert.equal(catatan(be).pr["FE-1"], undefined);
  const r = ketik(luar, "koordinasi", `ingram ${FITUR} fe-1 --syarat-terpenuhi`);
  assert.deepEqual(syaratTerbuka(be, FITUR), []);
  catatWawancara(be, FITUR, null);
  assert.match(r, /hanya FE-1 \(INGRAM\)[\s\S]*FE-1 Layar: worker mulai/);
  await tunggu(be, "FE-1", "selesai");
  await tidur(1500);
  assert.equal(catatan(be).pr["FE-2"], undefined);
  assert.match(ketik(luar, "koordinasi", "berhenti"), /MODE KOORDINASI MATI/);
});

test("perbaikan temuan ke branch utama di GitHub langsung dibuatkan PR", async () => {
  const r = skrip(fe, "catat-temuan.mjs", "catat", FITUR, "--judul", "Batas halaman salah", "--jenis", "kebenaran", "--sifat", "catat", "--asal", "branch-utama", "--ringkasan", "Halaman terakhir kosong", "--repo", "contoh");
  wajibBerhasil(r);
  const id = r.stdout.match(/T-[0-9a-f]{4}/)[0];
  const server = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-remote-"));
  g(server, "init", "-q", "--bare");
  g(be, "remote", "add", "origin", server);
  g(be, "push", "-q", "origin", "main");
  sepertiGithub(be, "be");
  tulis(ruang, "skenario.json", JSON.stringify({ T: { file: { "src/halaman.js": "1\n" } } }));
  wajibBerhasil(skrip(luar, "tugaskan.mjs", "INGRAM", id));
  await tunggu(be, id, "siap-manusia");
  const [pr, ...lain] = daftarPr();
  assert.deepEqual([lain.length, pr.isDraft, pr.tujuan, pr.branch], [0, false, "main", `fix/${id.toLowerCase()}`]);
  assert.equal(pr.judul, `fix(${FITUR}): batas halaman salah (${id})`);
  assert.equal(catatan(be).pr[id].gabung, pr.url);
});
