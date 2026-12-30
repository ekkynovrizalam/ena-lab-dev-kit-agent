// Commit per PR sedikit, dan pekerjaan yang belum di-commit tidak hilang diam-diam.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { FITUR, g, isiGerbang1, isiGerbang2, perintah, repo, setujui, skrip, tulis, wajibBerhasil } from "./bantu.mjs";

const D = `docs/fitur/${FITUR}`;
const siapkan = () => {
  const akar = repo();
  isiGerbang1(akar);
  wajibBerhasil(setujui(akar, 1));
  isiGerbang2(akar);
  wajibBerhasil(setujui(akar, 2));
  wajibBerhasil(skrip(akar, "cek-urutan.mjs", FITUR));
  return akar;
};
const commit = (akar, pesan) => { g(akar, "add", "src"); g(akar, "commit", "-qm", pesan); };
const hasil = (akar) => { for (const n of ["hasil-uji.md", "hasil-review.md"]) tulis(akar, `${D}/pr/be-1/${n}`, "ok\n"); };
const catat = (akar, sifat) => wajibBerhasil(skrip(akar, "catat-temuan.mjs", "catat", FITUR, "--judul", `Coba ${sifat}`, "--jenis", "lain", "--sifat", sifat, "--asal", "branch-ini", "--ringkasan", "Perlu dirapikan"));

test("satu PR cukup tiga commit, dan dokumennya disimpan setujui 3", () => {
  const akar = siapkan();
  const awal = g(akar, "rev-parse", "HEAD");
  tulis(akar, "src/a.js", "1\n");
  tulis(akar, "src/b.js", "2\n");
  commit(akar, "feat(tugas): kode dan test");
  hasil(akar);
  catat(akar, "catat");
  tulis(akar, "src/a.js", "3\n");
  assert.match(skrip(akar, "siapkan-diff.mjs", FITUR).stdout, /Kode belum di-commit semua/); // Review berjalan tanpa commit.
  assert.match(setujui(akar, 3).stdout, /Kode belum di-commit: src\/a\.js/);
  commit(akar, "fix(tugas): perbaikan uji dan review");
  wajibBerhasil(setujui(akar, 3));
  assert.equal(g(akar, "rev-list", "--count", `${awal}..HEAD`), "3");
  assert.equal(g(akar, "status", "--porcelain"), "");
  assert.match(g(akar, "show", "--name-only", "--format=", "HEAD"), /hasil-review\.md[\s\S]*docs\/temuan\/T-/);
});

test("temuan wajib tetap bisa pindah branch tanpa commit dokumen lebih dulu", () => {
  const akar = siapkan();
  tulis(akar, "src/x.js", "1\n");
  hasil(akar);
  catat(akar, "wajib");
  assert.match(skrip(akar, "cek-urutan.mjs", FITUR).stdout, /kode yang belum di-commit: src\/x\.js/);
  commit(akar, "feat(tugas): kode");
  const r = skrip(akar, "cek-urutan.mjs", FITUR);
  wajibBerhasil(r);
  assert.match(r.stdout, /disimpan dulu di branch[\s\S]*TEMUAN YANG DIKERJAKAN/);
  assert.equal(g(akar, "status", "--porcelain"), "");
});

test("perubahan besar yang belum di-commit ditawarkan untuk disimpan di tengah", () => {
  const akar = siapkan();
  const langkah = (...a) => skrip(akar, "catat-langkah.mjs", FITUR, ...a).stdout;
  langkah("daftar", "satu", "dua", "tiga");
  tulis(akar, `${D}/catatan.md`, "x\n".repeat(900));
  tulis(akar, "src/x.js", "x\n".repeat(100));
  assert.doesNotMatch(langkah("selesai", "1"), /BANYAK YANG BELUM/);
  tulis(akar, "src/b.js", "x\n".repeat(350));
  assert.match(langkah("selesai", "2"), /BANYAK YANG BELUM DI-COMMIT: sekitar 450 baris/);
  assert.doesNotMatch(langkah("selesai", "3"), /BANYAK YANG BELUM/); // Setelah yang terakhir memang waktunya commit.
});

test("membuang perubahan yang belum di-commit harus ditanyakan dulu", () => {
  const akar = siapkan();
  tulis(akar, "src/a.js", "1\n");
  tulis(akar, "src/bersih.js", "1\n");
  commit(akar, "feat(tugas): kode");
  const aman = ["git restore src/a.js", "git checkout -- .", "git reset --hard", "git clean -fd", "git stash drop"];
  for (const c of aman) assert.equal(perintah(c, akar), "lolos", c); // Tidak ada yang bisa hilang.
  tulis(akar, "src/a.js", "2\n");
  tulis(akar, "src/baru.js", "1\n");
  const buang = [
    "git restore src/a.js", "git restore .", "git checkout -- src/a.js", "git checkout src/a.js", "git checkout .", "git checkout HEAD -- src/a.js",
    "git reset --hard", "git reset --hard HEAD~1", "git clean -fd", "git clean -xdf src", "git switch -f main", "cd src && git restore a.js", 'bash -c "git reset --hard"', `git -C ${akar} restore src`,
  ];
  for (const c of buang) assert.equal(perintah(c, akar), "ask", c);
  for (const c of ["git restore --staged src/a.js", "git restore src/bersih.js", "git checkout -b feat/lain-hal", "git clean -nd", "git stash push -m coba", "git reset src/a.js", "git diff src/a.js", 'echo "git reset --hard"', "git log -- src/a.js"]) {
    assert.equal(perintah(c, akar), "lolos", c);
  }
  g(akar, "stash", "-q");
  assert.equal(perintah("git stash drop", akar), "ask");
  assert.ok(fs.existsSync(path.join(akar, "src/a.js")));
});
