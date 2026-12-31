// Fitur yang dikerjakan di dua repo: BE sebagai induk, FE sebagai pasangan.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { FITUR, baca, g, hook, isiGerbang1, isiGerbang2, pasangan, perintah, repo, setujui, siapDiInduk, skrip, tulis, wajibBerhasil } from "./bantu.mjs";

const D = `docs/fitur/${FITUR}`;
const sambungkan = (akar) => skrip(akar, "sambungkan.mjs", FITUR);
const cek = (akar, n = 2) => skrip(akar, "cek-gerbang.mjs", String(n), FITUR);

test("fitur bersama wajib punya kontrak di gerbang 2", () => {
  const { be } = pasangan();
  isiGerbang1(be);
  tulis(be, `${D}/kebutuhan.md`, "**Lingkup:** bersama\n");
  wajibBerhasil(setujui(be, 1));
  isiGerbang2(be);
  assert.match(setujui(be, 2).stdout, /kontrak\.md belum ada/);
  tulis(be, `${D}/kontrak.md`, "# Kontrak\n");
  assert.match(setujui(be, 2).stdout, /folder mockup masih kosong/);
  tulis(be, `${D}/mockup/01-daftar.html`, "<title>Daftar</title>\n");
  assert.match(setujui(be, 2).stdout, /terbawa otomatis/);
  assert.match(cek(be).stdout, /Punya layar: ya[\s\S]*Lingkup: bersama[\s\S]*Repo terkait: frontend/);
  tulis(be, `${D}/kontrak.md`, "# Kontrak lain\n");
  assert.match(cek(be).stdout, /kontrak\.md berubah/);
});

test("sambungkan menunggu gerbang 2, lalu menyalin dan meng-commit dokumen saja", () => {
  const { be, fe } = pasangan();
  assert.match(sambungkan(fe).stdout, /tidak ada di backend/);
  isiGerbang1(be);
  wajibBerhasil(setujui(be, 1));
  assert.match(sambungkan(fe).stdout, /Di backend: Gerbang 2 \(Rencana\) belum disetujui/);
  siapDiInduk(be);
  tulis(be, `${D}/hasil-uji.md`, "milik BE");
  g(be, "add", "-A");
  g(be, "commit", "-qm", "uji");
  tulis(fe, "src/a.js", "2\n");
  const r = sambungkan(fe);
  wajibBerhasil(r);
  assert.match(r.stdout, /sudah dikirim/);
  assert.match(g(fe, "ls-tree", "-r", "--name-only", "HEAD"), /mockup\/01-daftar\.html/);
  assert.equal(g(fe, "branch", "--show-current"), `feat/${FITUR}`);
  assert.deepEqual(g(fe, "show", "--format=", "--name-only", "HEAD").split("\n").sort(), [
    "TRACKER.md", `${D}/analisis.md`, `${D}/kebutuhan.md`, `${D}/kontrak.md`, `${D}/mockup/01-daftar.html`, `${D}/persetujuan.json`, `${D}/rencana.md`, `${D}/sumber.json`,
  ]);
  wajibBerhasil(cek(fe));
  assert.match(baca(fe, "TRACKER.md"), /\(di backend\)/);
  assert.match(sambungkan(fe).stdout, /sudah sama/);
});

test("salinan yang diubah ditolak, dan gerbang 1 dan 2 hanya disetujui di induk", () => {
  const { be, fe } = pasangan();
  siapDiInduk(be);
  wajibBerhasil(sambungkan(fe));
  assert.match(setujui(fe, 2).stdout, /Gerbang 2 disetujui di project inti backend, di folder .*Buka Claude di sana/);
  tulis(fe, `${D}/rencana.md`, "diubah\n");
  assert.match(cek(fe).stdout, /rencana\.md berubah[\s\S]*sambungkan/);
  wajibBerhasil(sambungkan(fe));
  wajibBerhasil(cek(fe));
});

test("rencana yang disetujui ulang di induk menghentikan pasangan sampai disambungkan lagi", () => {
  const { be, fe } = pasangan();
  siapDiInduk(be);
  wajibBerhasil(sambungkan(fe));
  tulis(fe, "src/b.js", "x\n");
  tulis(fe, `${D}/hasil-uji.md`, "ok");
  tulis(fe, `${D}/hasil-review.md`, "ok");
  g(fe, "add", "src");
  g(fe, "commit", "-qm", "kode");
  wajibBerhasil(setujui(fe, 3, "FE-1"));
  wajibBerhasil(cek(fe, 3));
  tulis(be, `${D}/kontrak.md`, "# Kontrak 2\n");
  assert.match(sambungkan(fe).stdout, /sudah sama/); // revisi yang belum disetujui belum berlaku
  wajibBerhasil(setujui(be, 2));
  assert.match(cek(fe).stdout, /disetujui ulang setelah disalin/);
  assert.match(setujui(fe, 3, "FE-1").stdout, /disetujui ulang setelah disalin/);
  assert.match(sambungkan(fe).stdout, /Gerbang 3 di repo ini perlu disetujui ulang/);
  assert.equal(baca(fe, `${D}/kontrak.md`), "# Kontrak 2\n");
  assert.equal(baca(fe, `${D}/hasil-uji.md`), "ok");
  assert.equal(cek(fe, 3).status, 1);
});

test("pasangan memakai versi yang disetujui, di branch mana pun project inti berada", () => {
  const { be, fe } = pasangan();
  siapDiInduk(be);
  g(be, "switch", "-q", "main");
  wajibBerhasil(skrip(fe, "sinkron.mjs", FITUR));
  assert.equal(baca(fe, `${D}/kontrak.md`), "# Kontrak\n");
  g(be, "switch", "-q", `feat/${FITUR}`);
  tulis(be, `${D}/kontrak.md`, "# Belum disetujui\n");
  assert.match(skrip(fe, "sinkron.mjs", FITUR).stdout, /kontrak\.md sedang direvisi di backend/);
  wajibBerhasil(setujui(be, 2));
  g(be, "switch", "-q", "main");
  assert.match(cek(fe).stdout, /disetujui ulang setelah disalin/);
  wajibBerhasil(skrip(fe, "sinkron.mjs", FITUR));
  assert.equal(baca(fe, `${D}/kontrak.md`), "# Belum disetujui\n");
  // Branch lama yang masih menyimpan versi sebelumnya tidak mengalahkan versi terbaru.
  g(be, "branch", "lama", `feat/${FITUR}~1`);
  assert.equal(skrip(fe, "sinkron.mjs", FITUR).stdout, "");
});

test("dokumen fitur yang sama tidak bisa dibuat di dua tempat", () => {
  const { be, fe } = pasangan();
  const cekSumber = (akar, nama, fitur = FITUR) => skrip(akar, "cek-sumber.mjs", nama, fitur).stdout;
  siapDiInduk(be);
  g(be, "switch", "-q", "main");
  for (const p of ["kebutuhan", "analisis", "rencana"]) assert.match(cekSumber(fe, p), new RegExp(`hanya ditulis di project inti backend[\\s\\S]*dev-kit:${p} `));
  assert.match(cekSumber(be, "kebutuhan"), /sudah ada di branch feat\/pengingat-tugas/);
  assert.match(cek(be).stdout, /ada di branch feat\/pengingat-tugas[\s\S]*git switch/);
  assert.match(cekSumber(fe, "kebutuhan", "fitur-baru"), /^Kamu di contoh/);
  tulis(fe, "docs/fitur/khusus-fe/kebutuhan.md", "# FE\n");
  assert.match(cekSumber(be, "kebutuhan", "khusus-fe"), /sudah dikerjakan terpisah di frontend/);
});

test("fitur terpisah di repo pasangan tidak ditimpa", () => {
  const { be, fe } = pasangan();
  siapDiInduk(be);
  isiGerbang1(fe);
  wajibBerhasil(setujui(fe, 1));
  assert.match(sambungkan(fe).stdout, /dikerjakan terpisah/);
  assert.equal(baca(fe, `${D}/kebutuhan.md`), "# Kebutuhan\n");
});

test("project inti yang tidak ada di komputer dilaporkan, dan letaknya bisa diganti", () => {
  const { be, fe } = pasangan();
  siapDiInduk(be);
  const pindah = `${be}-pindah`;
  fs.renameSync(be, pindah);
  assert.match(sambungkan(fe).stdout, /tidak ditemukan/);
  assert.match(skrip(fe, "cek-profil.mjs").stdout, /repo terkait backend tidak ditemukan/);
  tulis(fe, ".claude/dev-kit.local.json", JSON.stringify({ repoTerkait: { backend: pindah } }));
  wajibBerhasil(sambungkan(fe));
});

test("agent tidak bisa mengubah repo terkait atau menjalankan sambungkan", () => {
  const { be, fe } = pasangan();
  const tulisDari = (cwd, file_path) => hook("jaga-file.mjs", { cwd, agent_type: "", tool_input: { file_path } });
  assert.equal(tulisDari(be, path.join(fe, "src/a.js")), "deny");
  assert.equal(tulisDari(be, "src/a.js"), "lolos");
  assert.equal(perintah('node "/x/scripts/sambungkan.mjs" a'), "deny");
  assert.equal(perintah('claude -p "/ena-lab-dev-kit:sambungkan a"'), "deny");
});

// Mac dan Windows menganggap keduanya folder yang sama, jadi pengamannya juga harus begitu.
test("jalur dengan huruf besar-kecil berbeda tidak meloloskan pengaman", (t) => {
  const { be, fe } = pasangan();
  const besar = (akar) => path.join(path.dirname(akar), path.basename(akar).toUpperCase());
  if (!fs.existsSync(besar(fe))) return t.skip("huruf besar-kecil dibedakan di sini");
  isiGerbang1(be);
  const tulisKe = (file_path) => hook("jaga-file.mjs", { cwd: be, tool_input: { file_path } });
  assert.equal(tulisKe(path.join(besar(fe), "src/a.js")), "deny");
  assert.equal(tulisKe(path.join(besar(be), "src/a.js")), "lolos");
  assert.equal(perintah(`rm "${besar(be)}/${D}/analisis.md"`, be), "ask");
  assert.equal(perintah(`cat "${besar(be)}/src/a.js"`, be), "lolos");
});

test("file otomatis dari Finder dan Explorer tidak menahan gerbang dan tidak ikut di-commit", () => {
  const { be, fe } = pasangan();
  const kotori = (akar) => {
    for (const f of [`${D}/.DS_Store`, `${D}/gambar/Thumbs.db`, `${D}/._kebutuhan.md`, "src/.DS_Store"]) tulis(akar, f, "x");
  };
  kotori(be);
  siapDiInduk(be);
  wajibBerhasil(sambungkan(fe));
  kotori(fe);
  tulis(fe, "src/b.js", "x\n");
  g(fe, "add", "src/b.js");
  g(fe, "commit", "-qm", "kode");
  assert.match(skrip(fe, "siapkan-diff.mjs", FITUR).stdout, /Semua kode sudah di-commit/);
  tulis(fe, `${D}/hasil-uji.md`, "ok");
  tulis(fe, `${D}/hasil-review.md`, "ok");
  wajibBerhasil(setujui(fe, 3, "FE-1"));
  wajibBerhasil(cek(fe, 3));
  for (const r of [be, fe]) assert.doesNotMatch(g(r, "ls-files"), /DS_Store|Thumbs|\._/);
});
