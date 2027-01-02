// Mode koordinasi, dengan pengganti perintah claude yang meniru sesi latar.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { pegangKunci } from "../scripts/folder.mjs";
import { FITUR, PROFIL, SKRIP, URUTAN, baca, daftarPr, g, hook, isiGerbang1, pasangan, perintah, repo, sepertiGithub, setujui, siapDiInduk, skrip, tulis, wajibBerhasil } from "./bantu.mjs";

const D = `docs/fitur/${FITUR}`;
const LULUS = { lint: "node -e 0", test: "node -e 0" };
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));

function siapkanClaude(skenario = {}) {
  const ruang = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-claude-"));
  tulis(ruang, "skenario.json", JSON.stringify(skenario));
  Object.assign(process.env, { CLAUDE_TIRUAN: ruang, DEV_KIT_CLAUDE: path.join(import.meta.dirname, "claude-tiruan.mjs"), DEV_KIT_JEDA: "300", DEV_KIT_TANPA_LATAR: "1", DEV_KIT_TANPA_BROWSER: "1" });
  return ruang;
}
const koordinasi = (akar, ...a) => skrip(akar, "koordinasi.mjs", ...a);
const catatan = (akar) => JSON.parse(baca(akar, ".git/dev-kit/koordinasi.json"))[FITUR];
async function tunggu(akar, syarat, ruang) {
  for (let i = 0; i < 200; i++) {
    if (syarat(catatan(akar))) return catatan(akar);
    await tidur(200);
  }
  const f = (n) => (fs.existsSync(path.join(ruang, n)) ? baca(ruang, n) : "");
  assert.fail(`Tidak pernah sampai.\n${JSON.stringify(catatan(akar), null, 1)}\n${f("catatan.txt")}\n${f("galat.txt")}`);
}
function pakaiPerintah(akar, isi = LULUS) {
  const profil = JSON.parse(baca(akar, ".claude/dev-kit.json"));
  tulis(akar, ".claude/dev-kit.json", JSON.stringify({ ...profil, perintah: isi }));
  g(akar, "commit", "-qam", "perintah");
  if (g(akar, "remote")) g(akar, "push", "-q", "origin", "main");
}
function satuRepo(tabel, { perintah: isi = LULUS, remote = true } = {}) {
  const akar = repo({ remote, profil: { ...PROFIL, perintah: isi } });
  isiGerbang1(akar);
  wajibBerhasil(setujui(akar, 1));
  tulis(akar, `${D}/rencana.md`, `# Rencana\n\n${URUTAN}${tabel}`);
  wajibBerhasil(setujui(akar, 2));
  return akar;
}
const DUA = "| BE-1 | contoh | Satu | KP-1 | - | - | - |\n| BE-2 | contoh | Dua | KP-2 | BE-1 | - | - |\n";

test("worker BE dan FE berjalan bersamaan sampai semuanya di branch fitur", async () => {
  const { be, fe } = pasangan();
  pakaiPerintah(be);
  pakaiPerintah(fe);
  siapDiInduk(be, `${URUTAN}| BE-1 | contoh | Data | KP-1 | - | - | - |\n| BE-2 | contoh | Kirim | KP-2 | BE-1 | - | - |\n| FE-1 | frontend | Layar | KP-3 | - | BE-1 | - |\n`);
  const utama = [be, fe].map((r) => g(r, "rev-parse", "main"));
  const ruang = siapkanClaude({ "BE-1": { file: { "src/data.js": "1\n" } }, "BE-2": { file: { "src/kirim.js": "2\n" } }, "FE-1": { file: { "src/layar.js": "3\n" } } });
  const r = koordinasi(be, "mulai", FITUR);
  wajibBerhasil(r);
  assert.match(r.stdout, /MODE KOORDINASI MENYALA[\s\S]*Yang tetap hanya kamu: menggabungkan ke main/);
  assert.match(r.stdout, /BE-1 Data: worker mulai[\s\S]*FE-1 Layar: worker mulai/);
  await tunggu(be, (d) => ["BE-1", "BE-2", "FE-1"].every((id) => d.pr[id]?.keadaan === "selesai"), ruang);
  const cabang = `feat/${FITUR}`;
  assert.match(g(be, "ls-tree", "-r", "--name-only", cabang), /src\/data\.js\nsrc\/kirim\.js/);
  assert.match(g(fe, "ls-tree", "-r", "--name-only", `origin/${cabang}`), /src\/layar\.js/);
  // Branch utama tidak pernah disentuh.
  assert.deepEqual([be, fe].map((x) => g(x, "rev-parse", "main")), utama);
  const izin = JSON.parse(g(be, "show", `${cabang}:${D}/pr/be-1/persetujuan.json`));
  assert.equal(izin.otomatis, true);
  assert.match(izin.oleh, /Otomatis, atas izin Dewi/);
  assert.match(g(be, "show", `${cabang}:${D}/pr/be-2/keputusan.md`), /paling sederhana/);
  // BE-2 memakai lagi folder BE-1, karena bawaannya satu worker per repo.
  const d = catatan(be);
  assert.equal(d.pr["BE-1"].folder, d.pr["BE-2"].folder);
  // Gabungannya diperiksa pengguna, bukan worker.
  assert.match(skrip(be, "pantau.mjs").stdout, /Periksa gabungannya[\s\S]*BE-AKHIR[\s\S]*ena-lab-dev-kit:bangun/);
  assert.match(skrip(be, "cek-urutan.mjs", FITUR).stdout, /PR yang dikerjakan: BE-AKHIR/);
});

const TIGA = "| BE-1 | contoh | Satu | KP-1 | - | - | - |\n| BE-2 | contoh | Dua | KP-2 | - | - | - |\n| BE-3 | contoh | Tiga | KP-3 | - | - | - |\n";
const TABEL_FILE = "\n## Struktur file\n\n| File | PR |\n| --- | --- |\n| `src/satu.js` | BE-1, BE-2 |\n| `src/tiga.js` | BE-3 |\n";
function batasDua(akar) {
  const profil = JSON.parse(baca(akar, ".claude/dev-kit.json"));
  tulis(akar, ".claude/dev-kit.json", JSON.stringify({ ...profil, koordinasi: { workerPerRepo: 2 } }));
}

test("workerPerRepo 2: PR dengan file berbeda berjalan bersamaan, yang filenya sama menunggu", async () => {
  const akar = satuRepo(TIGA + TABEL_FILE);
  batasDua(akar);
  const ruang = siapkanClaude({
    "BE-1": { file: { "src/satu.js": "1\n" }, tanya: ["gagal", "--isi", "Lanjut", "--pilihan", "Ya", "--pilihan", "Tidak", "--boleh", "1"] },
    "BE-2": { file: { "src/satu.js": "2\n" } }, "BE-3": { file: { "src/tiga.js": "3\n" } },
  });
  const r = koordinasi(akar, "mulai", FITUR);
  wajibBerhasil(r);
  assert.match(r.stdout, /BE-1 Satu: worker mulai[\s\S]*BE-3 Tiga: worker mulai/);
  assert.doesNotMatch(r.stdout, /BE-2 Dua: worker mulai/);
  await tunggu(akar, (d) => d.pr["BE-3"]?.keadaan === "selesai" && d.pr["BE-1"].keadaan === "bertanya", ruang);
  assert.notEqual(catatan(akar).pr["BE-1"].folder, catatan(akar).pr["BE-3"].folder);
  koordinasi(akar, "putar", FITUR);
  assert.equal(catatan(akar).pr["BE-2"], undefined);
  wajibBerhasil(koordinasi(akar, "jawab", "T1", "1"));
  await tunggu(akar, (d) => ["BE-1", "BE-2"].every((id) => d.pr[id]?.keadaan === "selesai"), ruang);
  // Gabungan yang belakangan tetap memuat hasil yang lebih dulu.
  assert.match(g(akar, "ls-tree", "-r", "--name-only", `feat/${FITUR}`), /src\/satu\.js\nsrc\/tiga\.js/);
});

const BERTANYA = { "BE-1": { file: { "src/satu.js": "1\n" }, tanya: ["gagal", "--isi", "Lanjut", "--pilihan", "Ya", "--pilihan", "Tidak", "--boleh", "1"] }, "BE-2": { file: { "src/dua.js": "2\n" } } };
const dilanjutkan = (ruang) => baca(ruang, "panggilan.txt").split("\n").filter((b) => b.startsWith(`lanjut ${FITUR}-BE-1 `)).length;

test("jawaban menunggu putaran yang sedang berjalan, dan workernya dilanjutkan sekali saja", async () => {
  const akar = satuRepo(DUA);
  const ruang = siapkanClaude(BERTANYA);
  wajibBerhasil(koordinasi(akar, "mulai", FITUR));
  await tunggu(akar, (d) => d.pr["BE-1"].keadaan === "bertanya", ruang);
  await tidur(1500);
  // Test ini berperan sebagai putaran lain yang sedang berjalan.
  const lepas = pegangKunci(akar, "putar");
  const jalankan = (...a) => new Promise((r) => spawn(process.execPath, [path.join(SKRIP, "koordinasi.mjs"), ...a], { cwd: akar, stdio: "ignore" }).on("close", r));
  const jawaban = jalankan("jawab", "T1", "1");
  await tidur(1500);
  try {
    assert.equal(catatan(akar).tanya[0].jawaban, undefined);
    assert.equal(dilanjutkan(ruang), 0);
  } finally {
    lepas();
  }
  assert.deepEqual(await Promise.all([jawaban, jalankan("putar", FITUR), jalankan("putar", FITUR)]), [0, 0, 0]);
  await tunggu(akar, (d) => d.pr["BE-1"].keadaan === "selesai", ruang);
  assert.equal(dilanjutkan(ruang), 1);
});

test("laporan selesai yang datang cepat tidak tertimpa, dan catatan yang telanjur salah dibetulkan", async () => {
  const akar = satuRepo(DUA);
  const ruang = siapkanClaude(BERTANYA);
  wajibBerhasil(koordinasi(akar, "mulai", FITUR));
  await tunggu(akar, (d) => d.pr["BE-1"].keadaan === "bertanya", ruang);
  await tidur(1500);
  tulis(ruang, "cepat", "");
  wajibBerhasil(koordinasi(akar, "jawab", "T1", "1"));
  assert.equal(catatan(akar).pr["BE-1"].keadaan, "selesai");
  await tunggu(akar, (d) => d.pr["BE-1"].ditutup && d.pr["BE-2"]?.ditutup, ruang);
  // Catatan dari versi lama: sudah digabung, tetapi masih tertulis jalan.
  const file = ".git/dev-kit/koordinasi.json", isi = JSON.parse(baca(akar, file));
  Object.assign(isi[FITUR].pr["BE-1"], { keadaan: "jalan", ditutup: false });
  tulis(akar, file, JSON.stringify(isi));
  const sebelum = dilanjutkan(ruang);
  wajibBerhasil(koordinasi(akar, "putar", FITUR));
  const t = catatan(akar).pr["BE-1"];
  assert.deepEqual([t.keadaan, t.ditutup, dilanjutkan(ruang)], ["selesai", true, sebelum]);
});

for (const remote of [false, true]) test(`hasil worker lain yang masuk saat test berjalan tidak tertimpa, ${remote ? "dengan" : "tanpa"} server`, async () => {
  // Perintah test ini meniru worker lain: sekali saja, ia memajukan branch fitur.
  const luar = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-geser-"));
  const cabang = `refs/heads/feat/${FITUR}`;
  tulis(luar, "geser.mjs", `import { execFileSync } from "node:child_process";
import fs from "node:fs";
const g = (...a) => execFileSync("git", a, { encoding: "utf8" }).trim();
const tanda = new URL("./sudah", import.meta.url);
if (!fs.existsSync(tanda)) {
  fs.writeFileSync(tanda, "");
  const isi = g("rev-parse", "HEAD:src/a.js");
  const pohon = execFileSync("git", ["mktree"], { encoding: "utf8", input: g("ls-tree", "${cabang}") + "\\n100644 blob " + isi + "\\tlain.txt\\n" }).trim();
  const baru = g("commit-tree", pohon, "-p", "${cabang}", "-m", "hasil worker lain");
  g(...(${remote} ? ["push", "-q", "origin", baru + ":${cabang}"] : ["update-ref", "${cabang}", baru]));
}
`);
  const akar = satuRepo(DUA, { remote, perintah: { lint: "node -e 0", test: `node "${path.join(luar, "geser.mjs").split(path.sep).join("/")}"` } });
  const ruang = siapkanClaude({ "BE-1": { file: { "src/data.js": "1\n" } } });
  wajibBerhasil(koordinasi(akar, "mulai", FITUR));
  await tunggu(akar, () => fs.existsSync(path.join(ruang, "catatan.txt")) && /lapor selesai/.test(baca(ruang, "catatan.txt")), ruang);
  assert.match(baca(ruang, "catatan.txt"), /lapor selesai: DITOLAK: (Branch .* baru saja berubah oleh worker lain|Server menolak kiriman ke feat)/);
  await tunggu(akar, (d) => d.pr["BE-1"].keadaan === "selesai" || /ditahan/.test(baca(ruang, "catatan.txt")), ruang);
  const ulang = skrip(catatan(akar).pr["BE-1"].folder, "lapor.mjs", "selesai");
  wajibBerhasil(ulang);
  const riwayat = g(akar, "log", "--format=%s", cabang);
  assert.match(riwayat, /hasil worker lain/);
  assert.match(riwayat, /Merge BE-1/);
  assert.match(g(akar, "ls-tree", "-r", "--name-only", cabang), /lain\.txt[\s\S]*src\/data\.js/);
});

test("workerPerRepo 2: PR yang filenya tidak tertulis di rencana tetap antre", () => {
  const akar = satuRepo(TIGA);
  batasDua(akar);
  siapkanClaude({ "BE-1": { diam: true } });
  wajibBerhasil(koordinasi(akar, "mulai", FITUR));
  assert.deepEqual(Object.keys(catatan(akar).pr), ["BE-1"]);
});

test("hal krusial berhenti sampai pengguna menjawab, dan penolakan tidak bisa dilewati", async () => {
  const akar = satuRepo(DUA);
  const paket = JSON.stringify({ dependencies: { "left-pad": "1.0.0" } });
  const tanya = ["biaya", "--isi", "Perlu left-pad", "--pilihan", "Pasang", "--pilihan", "Tulis sendiri", "--boleh", "1", "--saran", "2"];
  const ruang = siapkanClaude({ "BE-1": { file: { "src/data.js": "1\n", "package.json": paket }, tanya } });
  wajibBerhasil(koordinasi(akar, "mulai", FITUR));
  await tunggu(akar, (d) => d.pr["BE-1"].keadaan === "bertanya", ruang);
  assert.match(baca(ruang, "catatan.txt"), /lapor simpan: DITOLAK: Ada perubahan yang harus diputuskan/);
  // Worker tidak bisa melewati pemeriksaan itu dengan commit langsung.
  for (const c of ["git commit -m x", "git push"]) assert.equal(perintah(c, catatan(akar).pr["BE-1"].folder), "deny", c);
  const papan = skrip(akar, "pantau.mjs").stdout;
  assert.match(papan, /Perlu kamu jawab \(1\)\n- T1 Biaya atau library baru[\s\S]*2\. Tulis sendiri \(disarankan\)/);
  assert.match(baca(akar, ".git/dev-kit/pantau.html"), /Perlu kamu jawab[\s\S]*left-pad/);
  assert.match(koordinasi(akar, "jawab", "T1").stdout, /DITOLAK: Tulis nomor pertanyaan/);
  assert.match(koordinasi(akar, "jawab", "9").stdout, /Pilihan 9 tidak ada/);
  // Memilih yang tidak mengizinkan: perubahan yang sama tetap ditolak skrip.
  wajibBerhasil(koordinasi(akar, "jawab", "2"));
  await tunggu(akar, () => /lapor selesai/.test(baca(ruang, "catatan.txt")), ruang);
  assert.equal(catatan(akar).pr["BE-1"].keadaan, "jalan");
  assert.match(baca(ruang, "panggilan.txt"), /lanjut .*--resume/);
  assert.equal(g(akar, "log", "--format=%s", `feat/${FITUR}`).includes("BE-1"), false);
});

test("jawaban yang mengizinkan membuat worker selesai, lalu PR berikutnya dimulai", async () => {
  const akar = satuRepo(DUA);
  const paket = JSON.stringify({ dependencies: { "left-pad": "1.0.0" } });
  const ruang = siapkanClaude({ "BE-1": { file: { "package.json": paket }, tanya: ["biaya", "--isi", "Perlu left-pad", "--pilihan", "Pasang", "--pilihan", "Jangan", "--boleh", "1"] }, "BE-2": { mati: true, file: { "src/dua.js": "2\n" } } });
  wajibBerhasil(koordinasi(akar, "mulai", FITUR));
  await tunggu(akar, (d) => d.pr["BE-1"].keadaan === "bertanya", ruang);
  wajibBerhasil(koordinasi(akar, "jawab", "T1", "1"));
  await tunggu(akar, (d) => d.pr["BE-2"]?.keadaan === "jalan", ruang);
  // Worker yang mati dilanjutkan oleh pemantau.
  for (let i = 0; i < 50 && !fs.existsSync(path.join(ruang, "BE-2.mati")); i++) await tidur(100);
  await tidur(300);
  koordinasi(akar, "putar", FITUR);
  await tunggu(akar, (d) => d.pr["BE-2"].keadaan === "selesai", ruang);
  assert.match(koordinasi(akar, "berhenti").stdout, /MODE KOORDINASI MATI/);
  assert.equal(catatan(akar).aktif, false);
});

test("worker kembali ke PR-nya setelah pertanyaan tentang temuan yang menahan dijawab", async () => {
  const akar = satuRepo(DUA);
  const ruang = siapkanClaude({ "BE-1": { file: { "src/data.js": "1\n" }, tanya: ["keamanan", "--isi", "Turunkan temuannya", "--pilihan", "Ya", "--pilihan", "Tidak", "--boleh", "1"] } });
  wajibBerhasil(koordinasi(akar, "mulai", FITUR));
  await tunggu(akar, (d) => d.pr["BE-1"].keadaan === "bertanya", ruang);
  const { folder } = catatan(akar).pr["BE-1"];
  wajibBerhasil(skrip(folder, "catat-temuan.mjs", "catat", FITUR, "--judul", "Celah baru", "--jenis", "keamanan", "--sifat", "wajib", "--asal", "branch-ini", "--ringkasan", "Dibuka oleh PR ini"));
  const branch = g(folder, "branch", "--show-current");
  wajibBerhasil(koordinasi(akar, "jawab", "T1", "1"));
  await tunggu(akar, () => /lapor selesai/.test(baca(ruang, "catatan.txt")), ruang);
  const isi = baca(ruang, "catatan.txt");
  assert.doesNotMatch(isi, /^BE-1 DITOLAK/m);
  assert.equal(g(folder, "branch", "--show-current"), branch);
  // Selama sifatnya masih wajib, bagiannya tetap tidak digabung.
  assert.match(isi, /lapor selesai: DITOLAK: Masih ada temuan yang wajib/);
  assert.equal(g(akar, "log", "--format=%s", `feat/${FITUR}`).includes("BE-1"), false);
});

test("masalah lama di branch utama tidak menahan worker, dan tetap tampil menahan PR akhir", async () => {
  const akar = satuRepo(DUA);
  const ruang = siapkanClaude({ "BE-1": { file: { "src/data.js": "1\n" } }, "BE-2": { file: { "src/dua.js": "2\n" } } });
  const r = skrip(akar, "catat-temuan.mjs", "catat", FITUR, "--judul", "Celah lama", "--jenis", "keamanan", "--sifat", "wajib", "--asal", "branch-utama", "--ringkasan", "Sudah ada sebelum fitur ini");
  wajibBerhasil(r);
  const id = r.stdout.match(/T-[0-9a-f]{4}/)[0];
  wajibBerhasil(koordinasi(akar, "mulai", FITUR));
  await tunggu(akar, (d) => ["BE-1", "BE-2"].every((x) => d.pr[x]?.keadaan === "selesai"), ruang);
  assert.match(skrip(akar, "pantau.mjs").stdout, new RegExp(`Periksa gabungannya[\\s\\S]*Ditahan temuan wajib yang belum selesai: ${id}`));
});

test("test yang gagal, temuan tinggi, dan worker yang diam tidak digabung", async () => {
  const akar = satuRepo(DUA);
  const ruang = siapkanClaude({ "BE-1": { tingkat: "Tinggi", file: { "src/a1.js": "1\n" } } });
  wajibBerhasil(koordinasi(akar, "mulai", FITUR));
  await tunggu(akar, () => fs.existsSync(path.join(ruang, "catatan.txt")) && /ditahan/.test(baca(ruang, "catatan.txt")), ruang);
  const folder = catatan(akar).pr["BE-1"].folder;
  assert.match(skrip(folder, "lapor.mjs", "selesai").stdout, /temuan kritis atau tinggi yang terbuka: R-1/);
  const review = `${D}/pr/be-1/hasil-review.md`;
  tulis(folder, review, baca(folder, review).replace("terbuka", "diperbaiki"));
  tulis(folder, ".claude/dev-kit.json", JSON.stringify({ ...PROFIL, perintah: { test: "node -e \"console.log('merah');process.exit(1)\"" } }));
  assert.match(skrip(folder, "lapor.mjs", "simpan", "feat(tugas): longgar").stdout, /\[aturan\] \.claude\/dev-kit\.json berubah/);
  g(folder, "checkout", "-q", ".claude/dev-kit.json");
  g(akar, "switch", "-q", "main");
  assert.equal(g(akar, "log", "--format=%s", `feat/${FITUR}`).includes("BE-1"), false);
});

test("di luar mode koordinasi semuanya tetap seperti semula", () => {
  const akar = satuRepo(DUA);
  wajibBerhasil(skrip(akar, "cek-urutan.mjs", FITUR));
  assert.match(skrip(akar, "lapor.mjs", "simpan", "feat(a): b").stdout, /hanya untuk worker di mode koordinasi/);
  assert.match(koordinasi(akar, "periksa", FITUR, "BE-1").stdout, /dipakai koordinator/);
  for (const c of ["git commit -m x", "git push"]) assert.equal(perintah(c, akar), "lolos", c);
  for (const c of ["git merge main", "node x/koordinasi.mjs jawab T1 1", "claude --bg '/ena-lab-dev-kit:jawab T1 1'", "echo '{}' > .git/dev-kit/koordinasi.json", "sed -i s/a/b/ .git/dev-kit/koordinasi.json"]) assert.equal(perintah(c, akar), "deny", c);
  assert.equal(perintah("cat .git/dev-kit/koordinasi.json", akar), "lolos");
  assert.equal(perintah('node "/p/scripts/lapor.mjs" selesai', akar), "lolos");
  assert.equal(hook("jaga-file.mjs", { cwd: akar, tool_input: { file_path: path.join(akar, ".git/dev-kit/koordinasi.json"), content: "{}" } }), "deny");
});

test("mode ditolak sebelum rencana disetujui, dan folder yang belum dipercaya dijelaskan", () => {
  const akar = repo({ profil: { ...PROFIL, perintah: LULUS } });
  isiGerbang1(akar);
  assert.match(koordinasi(akar, "mulai", FITUR).stdout, /DITOLAK: Gerbang 1[\s\S]*Worker baru boleh jalan/);
  const siap = satuRepo(DUA);
  const ruang = siapkanClaude();
  tulis(ruang, "tolak-folder", "");
  const r = koordinasi(siap, "mulai", FITUR);
  assert.match(r.stdout, /belum dipercaya Claude Code[\s\S]*&& claude/);
  fs.rmSync(path.join(ruang, "tolak-folder"));
  assert.match(koordinasi(siap, "mulai", FITUR).stdout, /worker mulai bekerja/);
});

test("file pribadi tidak disalin dev-kit, worker menunggu sampai ada", () => {
  const akar = satuRepo(DUA);
  siapkanClaude();
  tulis(akar, ".git/info/exclude", ".env\n");
  tulis(akar, ".env", "A=1\n");
  const r = koordinasi(akar, "mulai", FITUR);
  assert.match(r.stdout, /file pribadinya belum ada[\s\S]*cp /);
  const { folder } = catatan(akar).pr["BE-1"];
  assert.equal(fs.existsSync(path.join(folder, ".env")), false);
  fs.copyFileSync(path.join(akar, ".env"), path.join(folder, ".env"));
  assert.match(koordinasi(akar, "mulai", FITUR).stdout, /BE-1 Satu: worker mulai bekerja/);
});

test("worker ditolak dengan alasan, bukan menunggu izin, dan izin yang tertahan tampil di papan", async () => {
  const akar = satuRepo(DUA);
  siapkanClaude({ "BE-1": { izin: "npm ci" } });
  wajibBerhasil(koordinasi(akar, "mulai", FITUR));
  const { folder } = catatan(akar).pr["BE-1"];
  const bacaLuar = (cwd) => hook("jaga-perintah.mjs", { tool_name: "Bash", cwd, tool_input: { command: "ls ~/Documents" } });
  assert.equal(bacaLuar(folder), "deny");
  assert.equal(bacaLuar(akar), "ask");
  for (let i = 0; i < 40 && !catatan(akar).pr["BE-1"].izin; i++) await tidur(250);
  await tidur(500);
  koordinasi(akar, "putar", FITUR);
  assert.match(skrip(akar, "pantau.mjs").stdout, /Worker menunggu di sesinya[\s\S]*meminta izin menjalankan Bash: npm ci/);
  // Alat lain yang selesai tidak menghapusnya. Setelah alat yang diizinkan selesai, tandanya hilang tanpa disegarkan.
  const selesai = (command) => hook("rekam.mjs", { hook_event_name: "PostToolUse", session_id: catatan(akar).pr["BE-1"].sesi, cwd: folder, tool_name: "Bash", tool_input: { command } });
  selesai("ls");
  assert.equal(catatan(akar).pr["BE-1"].izin, "Bash: npm ci");
  selesai("npm ci");
  assert.equal(catatan(akar).pr["BE-1"].perluDilihat, null);
});

test("sesi worker dicari di akun yang memulainya, dan yang hilang dilanjutkan sebelum dibuka", async () => {
  const akar = satuRepo(DUA);
  const ruang = siapkanClaude({ "BE-1": { izin: "npm ci" } });
  const akun = path.join(ruang, "akun-dua");
  try {
    process.env.CLAUDE_CONFIG_DIR = akun;
    wajibBerhasil(koordinasi(akar, "mulai", FITUR));
    for (let i = 0; i < 40 && !catatan(akar).pr["BE-1"].izin; i++) await tidur(250);
    await tidur(500);
    const { idLatar } = catatan(akar).pr["BE-1"];
    // Terminal lain memakai akun bawaan. Worker tidak dikira mati, dan perintahnya menyebut akunnya.
    delete process.env.CLAUDE_CONFIG_DIR;
    assert.match(koordinasi(akar, "mulai", FITUR).stdout, /tetap memakai akun Claude yang memulainya/);
    assert.equal(catatan(akar).pr["BE-1"].idLatar, idLatar);
    assert.match(skrip(akar, "pantau.mjs").stdout, new RegExp(`CLAUDE_CONFIG_DIR=.*akun-dua.* claude attach ${idLatar}`));
    assert.equal(fs.readFileSync(path.join(ruang, "panggilan.txt"), "utf8").trim().split("\n").length, 1);
    // Sesinya hilang, misalnya setelah laptop dimatikan.
    fs.rmSync(path.join(ruang, `${idLatar}.sesi`));
    wajibBerhasil(koordinasi(akar, "sinkron", FITUR));
    const baru = catatan(akar).pr["BE-1"];
    assert.notEqual(baru.idLatar, idLatar);
    assert.equal(JSON.parse(baca(ruang, `${baru.idLatar}.sesi`)).akun, akun);
  } finally {
    delete process.env.CLAUDE_CONFIG_DIR;
  }
});

test("satu PR per repo: worker BE mulai walau dokumennya baru ada di branch fitur, lalu berhenti di gerbang 3", async () => {
  const { be, fe } = pasangan();
  sepertiGithub(fe, "fe");
  pakaiPerintah(be);
  pakaiPerintah(fe);
  siapDiInduk(be, `${URUTAN}| BE-1 | contoh | Data | KP-1 | - | - | - |\n| FE-1 | frontend | Layar | KP-3 | - | BE-1 | - |\n`);
  const ruang = siapkanClaude({ "BE-1": { file: { "src/data.js": "1\n" } }, "FE-1": { file: { "src/layar.js": "3\n" } } });
  assert.match(koordinasi(be, "mulai", FITUR).stdout, /BE-1 Data: worker mulai[\s\S]*FE-1 Layar: worker mulai/);
  await tunggu(be, (d) => ["BE-1", "FE-1"].every((id) => d.pr[id]?.keadaan === "siap-manusia"), ruang);
  assert.match(skrip(be, "pantau.mjs").stdout, /BE-1 \(contoh\) Data: Lolos uji dan review, menunggu setujui 3/);
  // BE tidak punya server, jadi hanya FE yang dibuatkan PR.
  const [pr, ...lain] = daftarPr();
  assert.deepEqual([lain.length, pr.isDraft, pr.tujuan], [0, true, "main"]);
  assert.match(pr.judul, /^feat\(pengingat-tugas\): layar \(FE-1\)$/);
  assert.match(pr.isi, /Jangan digabung sebelum gerbang 3 disetujui/);
  assert.match(skrip(be, "pantau.mjs").stdout, /PR-nya sudah dibuat: https:\/\/github\.com\/contoh\/fe\/pull\/1/);
  const { folder } = catatan(be).pr["BE-1"];
  assert.match(g(folder, "diff", "--name-only", "main...HEAD"), /src\/data\.js/);
  // Pengguna menyetujui di folder worker. Setelah digabung ke branch utama, FE tidak lagi menunggu.
  const r = skrip(folder, "setujui.mjs", "3", FITUR);
  wajibBerhasil(r);
  const papan = skrip(be, "pantau.mjs").stdout;
  assert.match(papan, /Perlu kamu jawab \(1\)\n- Menunggu gerbang 3, \S+ FE-1/);
  assert.match(papan, /BE-1 \(contoh\) Data: sudah kamu setujui, belum digabung/);
  g(be, "switch", "-q", "main");
  g(be, "merge", "-q", "--no-ff", g(folder, "branch", "--show-current"), "-m", "chore(contoh): gabung BE-1");
  assert.match(skrip(be, "pantau.mjs").stdout, /1 dari 2 PR selesai/);
  const setujuFe = skrip(catatan(be).pr["FE-1"].folder, "setujui.mjs", "3", FITUR);
  wajibBerhasil(setujuFe);
  assert.match(setujuFe.stdout, /PR-nya sudah ada: \S+\/pull\/1[\s\S]*gh pr ready \S+\/pull\/1/);
  assert.doesNotMatch(setujuFe.stdout, /Buat pull request/);
});

test("PR yang sudah punya branch diteruskan worker di foldernya, asalkan sedang tidak dipakai", async () => {
  const akar = satuRepo("| BE-1 | contoh | Satu | KP-1 | - | - | - |\n| BE-2 | contoh | Dua | KP-2 | - | - | - |\n");
  const ruang = siapkanClaude({ "BE-1": { file: { "src/data.js": "1\n" } } });
  wajibBerhasil(skrip(akar, "paralel.mjs", FITUR, "BE-1"));
  const folder = `${akar}-2`;
  assert.equal(g(folder, "branch", "--show-current"), `feat/${FITUR}-be-1`);
  tulis(folder, "src/belum.js", "1\n");
  assert.match(koordinasi(akar, "mulai", FITUR, "BE-1").stdout, /DITOLAK: BE-1 sudah dimulai[\s\S]*1 file yang belum di-commit/);
  fs.rmSync(path.join(folder, "src/belum.js"));
  tulis(akar, ".git/dev-kit/sesi/lain.json", JSON.stringify({ id: "lain", folder, fitur: FITUR, pr: "BE-1", tahap: "bangun", keadaan: "menunggu", terakhir: new Date().toISOString() }));
  assert.match(koordinasi(akar, "mulai", FITUR, "BE-1").stdout, /DITOLAK[\s\S]*Claude masih terbuka di folder/);
  fs.rmSync(path.join(akar, ".git/dev-kit/sesi/lain.json"));
  const r = koordinasi(akar, "serahkan", FITUR, "BE-1");
  wajibBerhasil(r);
  assert.match(r.stdout, /BE-1 Satu: worker mulai bekerja/);
  const d = await tunggu(akar, (x) => x.pr["BE-1"]?.keadaan === "selesai", ruang);
  assert.equal(d.pr["BE-1"].folder, folder);
  await tidur(1000);
  // Hanya yang disebut. PR lain tidak ikut dimulai.
  assert.deepEqual(Object.keys(catatan(akar).pr), ["BE-1"]);
  koordinasi(akar, "berhenti");
});
