// Diagram, mockup, dan halaman tinjau.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { ANALISIS, FITUR, PROFIL, RENCANA, SKRIP, g, isiGerbang1, isiGerbang2, repo, setujui, skrip, tulis, wajibBerhasil } from "./bantu.mjs";

const D = `docs/fitur/${FITUR}`;
const BERLAYAR = { ...PROFIL, adaLayar: true };
const MOCKUP = '<!doctype html><title>Daftar tugas</title><style>a{color:red}</style><a href="#x">Lihat</a>';
const cek = (akar, n) => skrip(akar, "cek-gerbang.mjs", String(n), FITUR);

test("gerbang 1 tidak mewajibkan diagram, tetapi menolak analisis kosong", () => {
  const akar = repo();
  isiGerbang1(akar);
  tulis(akar, `${D}/analisis.md`, "# Analisis\n\n## 1. Proses\n");
  assert.match(setujui(akar, 1).stdout, /analisis\.md masih kosong/);
  tulis(akar, `${D}/analisis.md`, "# Analisis\n\n## 1. Proses\n\nLaboran membuka daftar tugas.\n");
  wajibBerhasil(setujui(akar, 1));
  tulis(akar, `${D}/analisis.md`, "Dilewati: hanya mengganti tulisan tombol\n");
  wajibBerhasil(setujui(akar, 1));
});

test("diagram yang tidak bisa digambar ditolak dengan nomor barisnya", () => {
  const akar = repo();
  isiGerbang1(akar);
  tulis(akar, `${D}/analisis.md`, `${ANALISIS}\n\`\`\`mermaid\nflowchart TD\n  A[Kirim (ulang)] --> B\n\`\`\`\n`);
  assert.match(setujui(akar, 1).stdout, /analisis\.md baris 15: diagram flowchart tidak bisa digambar/);
  assert.equal(skrip(akar, "cek-gambar.mjs", FITUR).status, 1);
});

test("gerbang 2 meminta mockup bila ada layar, lalu menguncinya", () => {
  const akar = repo({ profil: BERLAYAR });
  isiGerbang1(akar);
  wajibBerhasil(setujui(akar, 1));
  isiGerbang2(akar);
  assert.match(setujui(akar, 2).stdout, /folder mockup masih kosong/);
  tulis(akar, `${D}/rencana.md`, `${RENCANA}Mockup: tidak perlu, tampilannya tetap\n`);
  wajibBerhasil(setujui(akar, 2));
  tulis(akar, `${D}/mockup/01-daftar.html`, MOCKUP);
  assert.match(cek(akar, 2).stdout, /01-daftar\.html berubah/);
  wajibBerhasil(setujui(akar, 2));
  wajibBerhasil(cek(akar, 2));
  assert.match(g(akar, "ls-files"), /mockup\/01-daftar\.html/);
  fs.rmSync(path.join(akar, D, "mockup/01-daftar.html"));
  assert.match(cek(akar, 2).stdout, /01-daftar\.html berubah/);
});

test("fitur yang sudah disetujui sebelum aturan gambar tidak ditahan", () => {
  const akar = repo({ profil: BERLAYAR });
  isiGerbang1(akar);
  isiGerbang2(akar);
  wajibBerhasil(setujui(akar, 1));
  tulis(akar, `${D}/rencana.md`, `${RENCANA}\nMockup: tidak perlu, uji\n`);
  wajibBerhasil(setujui(akar, 2));
  tulis(akar, `${D}/rencana.md`, "# Rencana lama tanpa mockup\n");
  wajibBerhasil(setujui(akar, 2));
  tulis(akar, `${D}/gambaran.md`, ANALISIS);
  wajibBerhasil(cek(akar, 2));
});

test("mockup tidak boleh menjalankan skrip atau mengambil isi dari luar", () => {
  const akar = repo();
  isiGerbang1(akar);
  for (const isi of [
    "<script>x</script>", '<img src="https://contoh.test/a.png">', "<img src=foto.png>", '<div onclick="x()">', '<a href="https://contoh.test">x</a>',
    "<style>@import 'x.css'</style>", "<style>a{background:url(//contoh.test/a)}</style>", '<iframe srcdoc="x"></iframe>',
  ]) {
    tulis(akar, `${D}/mockup/a.html`, isi);
    assert.equal(skrip(akar, "cek-gambar.mjs", FITUR).status, 1, isi);
  }
  tulis(akar, `${D}/mockup/a.html`, `${MOCKUP}<img src="data:image/png;base64,AA=="><svg><use href="#i"/></svg>`);
  wajibBerhasil(skrip(akar, "cek-gambar.mjs", FITUR));
  tulis(akar, `${D}/luar.html`, MOCKUP);
  assert.match(setujui(akar, 1).stdout, /bukan dokumen: luar\.html/);
});

test("halaman tinjau memuat semuanya, aman dari isi dokumen, dan tidak ikut di-commit", () => {
  const akar = repo();
  isiGerbang1(akar);
  tulis(akar, `${D}/kebutuhan.md`, "# Kebutuhan $& {{DATA}}\n</script><script>alert(1)</script>\n");
  tulis(akar, `${D}/mockup/01-daftar.html`, MOCKUP);
  const r = skrip(akar, "lihat.mjs", FITUR);
  wajibBerhasil(r);
  const html = fs.readFileSync(path.join(akar, ".git/dev-kit", `tinjau-${FITUR}.html`), "utf8");
  assert.equal(html.match(/<\/script/gi).length, 4);
  const data = JSON.parse(html.match(/<script id="data"[^>]*>(.*?)<\/script>/s)[1]);
  assert.deepEqual(data.dokumen.map((d) => d.nama), ["kebutuhan.md", "analisis.md"]);
  assert.match(data.dokumen[0].isi, /\$& \{\{DATA\}\}\n<\/script>/);
  assert.equal(data.mockup[0].judul, "Daftar tugas");
  assert.doesNotMatch(g(akar, "status", "--porcelain", "-uall"), /tinjau/);
});

test("contoh diagram dan mockup di template bisa ditampilkan", () => {
  const akar = repo();
  const skills = path.join(SKRIP, "..", "skills");
  tulis(akar, `${D}/a.md`, fs.readFileSync(path.join(skills, "analisis/template-analisis.md"), "utf8"));
  tulis(akar, `${D}/b.md`, fs.readFileSync(path.join(skills, "rencana/panduan-diagram.md"), "utf8"));
  tulis(akar, `${D}/mockup/a.html`, fs.readFileSync(path.join(skills, "rencana/template-mockup.html"), "utf8"));
  const r = skrip(akar, "cek-gambar.mjs", FITUR);
  wajibBerhasil(r);
  assert.match(r.stdout, /a\.md: flowchart\n.*b\.md: sequence/s);
});

test("perintah lihat berjalan lewat hook", () => {
  const akar = repo();
  isiGerbang1(akar);
  const r = spawnSync("node", [path.join(SKRIP, "jalankan-perintah.mjs")], {
    input: JSON.stringify({ cwd: akar, command_name: "ena-lab-dev-kit:lihat", command_args: FITUR }), encoding: "utf8", env: { ...process.env, DEV_KIT_TANPA_BROWSER: "1" },
  });
  assert.match(JSON.parse(r.stdout).hookSpecificOutput.additionalContext, /Halaman tinjau: file:/);
});
