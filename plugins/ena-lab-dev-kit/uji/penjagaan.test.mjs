// Penjagaan dari catatan pilot: rincian celah, versi alat, dokumen fitur lain, persetujuan ulang, pesan commit, dan PR.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { ANALISIS, FITUR, PROFIL, SKRIP, baca, g, hook, isiGerbang1, isiGerbang2, pasangan, repo, setujui, skrip, tulis, wajibBerhasil } from "./bantu.mjs";

const D = `docs/fitur/${FITUR}`;
const KEPALA = "| Nomor | Jenis | Tingkat | Temuan dan dampaknya | Tempat | Status |\n| --- | --- | --- | --- | --- | --- |\n";
const AMAN = `${KEPALA}| R-1 | keamanan | tinggi | Hak akses di backend perlu diperketat, memakai Node.js | disampaikan di chat | terbuka |\n| R-2 | kebenaran | rendah | Teks | \`src/a.js:3\` | terbuka |\n| R-3 | keamanan | tinggi | Token | \`src/b.js:9\` | diperbaiki |\n`;
const ketik = (akar, g3, ...a) => skrip(akar, "setujui.mjs", String(g3), FITUR, ...a);

function siapGerbang3(remote = false) {
  const akar = repo({ remote });
  isiGerbang1(akar);
  wajibBerhasil(setujui(akar, 1));
  isiGerbang2(akar);
  wajibBerhasil(setujui(akar, 2));
  wajibBerhasil(skrip(akar, "cek-urutan.mjs", FITUR));
  tulis(akar, "src/b.js", "x\n");
  g(akar, "add", "src");
  g(akar, "commit", "-qm", "fix(tugas): perbaiki");
  tulis(akar, `${D}/hasil-uji.md`, "# Uji\n");
  tulis(akar, `${D}/hasil-review.md`, AMAN);
  return akar;
}

test("rincian celah yang masih terbuka ditolak saat ditulis dan di gerbang 3", () => {
  const akar = siapGerbang3();
  const tulisAgent = (content) => hook("jaga-file.mjs", { cwd: akar, tool_input: { file_path: `${D}/hasil-review.md`, content } });
  assert.equal(tulisAgent(AMAN), "lolos");
  for (const b of ["Bocor | `src/auth.js:20` | terbuka", "GET /api/users/:id tanpa izin | disampaikan di chat | terbuka", "Bocor di auth.dart | - | diterima karena lama"]) {
    const isi = `${KEPALA}| R-13 | keamanan | tinggi | ${b} |\n`;
    assert.equal(tulisAgent(isi), "deny", b);
    tulis(akar, `${D}/hasil-review.md`, isi);
    assert.match(ketik(akar, 3).stdout, /DITOLAK: hasil-review\.md memuat rincian celah .* R-13/);
  }
  tulis(akar, `${D}/hasil-review.md`, "| Nomor | Tingkat | Status |\n| --- | --- | --- |\n");
  assert.match(ketik(akar, 3).stdout, /BERHASIL[\s\S]*belum punya kolom Jenis/);
});

test("versi alat dibandingkan dengan CI dan file project", { skip: process.platform === "win32" }, () => {
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-bin-"));
  const alat = (nama, keluaran) => fs.writeFileSync(path.join(bin, nama), `#!/bin/sh\necho "${keluaran}"\n`, { mode: 0o755 });
  const cek = (akar) => spawnSync(process.execPath, [path.join(SKRIP, "cek-versi.mjs")], { cwd: akar, encoding: "utf8", env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } }).stdout;
  alat("flutter", "Flutter 3.47.3 • channel stable");
  alat("fvm", "Flutter 3.38.2 • channel stable");
  const akar = repo();
  assert.match(cek(akar), /tidak bisa dibandingkan/);
  const ci = (isi) => tulis(akar, ".github/workflows/ci.yml", isi);
  ci("env:\n  FLUTTER_VERSION: '3.38.2'\njobs:\n  a:\n    steps:\n      - with:\n          flutter-version: ${{ env.FLUTTER_VERSION }}\n");
  assert.match(cek(akar), /VERSI BERBEDA: flutter yang terpasang 3\.47\.3, sedangkan project memakai 3\.38\.2 di CI/);
  ci("steps:\n  - with:\n      flutter-version: 3.47.x\n");
  assert.match(cek(akar), /Versi flutter: 3\.47\.3, sesuai/);
  tulis(akar, ".fvmrc", '{"flutter": "3.38.2"}');
  assert.match(cek(akar), /BERBEDA.*3\.38\.2 di \.fvmrc/);
  ci("x: 1\n");
  tulis(akar, ".claude/dev-kit.json", JSON.stringify({ ...PROFIL, perintah: { test: "fvm flutter test" } }));
  assert.match(cek(akar), /Versi flutter: 3\.38\.2, sesuai/);
  fs.rmSync(path.join(akar, ".fvmrc"));
  tulis(akar, "pubspec.yaml", 'name: a\nenvironment:\n  sdk: ">=3.0.0 <4.0.0"\n  flutter: 3.40.0\n');
  assert.match(cek(akar), /BERBEDA.*3\.40\.0 di pubspec\.yaml/);
});

test("dokumen fitur lain menahan gerbang 3 sampai dikeluarkan atau disertakan", () => {
  for (const pilihan of ["keluarkan", "sertakan"]) {
    const akar = siapGerbang3();
    tulis(akar, "docs/fitur/batasi-akses-menu/kebutuhan.md", "# Lain\n");
    g(akar, "add", "docs/fitur/batasi-akses-menu");
    g(akar, "commit", "-qm", "docs(menu): kebutuhan");
    assert.match(skrip(akar, "siapkan-diff.mjs", FITUR).stdout, /DOKUMEN FITUR LAIN[\s\S]*batasi-akses-menu: 1 file/);
    const tolak = ketik(akar, 3).stdout;
    assert.match(tolak, /DITOLAK: Branch ini juga membawa dokumen fitur lain:\n- batasi-akses-menu: 1 file/);
    if (pilihan === "sertakan") {
      assert.match(ketik(akar, 3, "sertakan", "salah-nama").stdout, /tidak membawa dokumen fitur salah-nama/);
      wajibBerhasil(ketik(akar, 3, "sertakan", "batasi-akses-menu"));
      assert.deepEqual(JSON.parse(baca(akar, `${D}/persetujuan.json`)).pr["BE-1"].dokumenLain, ["batasi-akses-menu"]);
      continue;
    }
    const cara = tolak.match(/git restore[^\n]+\ngit commit[^\n]+/)[0];
    assert.equal(spawnSync("bash", ["-c", cara], { cwd: akar }).status, 0);
    assert.equal(baca(akar, "docs/fitur/batasi-akses-menu/kebutuhan.md"), "# Lain\n");
    wajibBerhasil(ketik(akar, 3));
    assert.equal(g(akar, "diff", "--name-only", "main", "HEAD", "--", "docs/fitur/batasi-akses-menu"), "");
  }
});

test("dokumen fitur baru tidak di-commit ke branch milik fitur lain", () => {
  const akar = siapGerbang3();
  tulis(akar, "docs/fitur/menu/kebutuhan.md", "# Menu\n");
  tulis(akar, "docs/fitur/menu/analisis.md", ANALISIS);
  assert.match(skrip(akar, "setujui.mjs", "1", "menu").stdout, /dipakai fitur pengingat-tugas[\s\S]*git switch main/);
  g(akar, "switch", "-q", "main");
  wajibBerhasil(skrip(akar, "setujui.mjs", "1", "menu"));
  assert.equal(g(akar, "branch", "--show-current"), "feat/menu");
});

test("persetujuan ulang menampilkan bagian yang berubah dan baru dicatat setelah diketik lagi", () => {
  const akar = repo();
  isiGerbang1(akar);
  tulis(akar, `${D}/kebutuhan.md`, "# Kebutuhan\n\n## Aturan\n\nBatas 3 hari\n\n## Lain\n\nTetap\n");
  assert.match(ketik(akar, 1).stdout, /^BERHASIL|\nBERHASIL/);
  isiGerbang2(akar);
  assert.match(ketik(akar, 2).stdout, /BERHASIL/);
  const kepala = g(akar, "rev-parse", "HEAD");
  assert.match(ketik(akar, 1).stdout, /tidak berubah, jadi tidak ada yang perlu dicatat/);
  assert.equal(g(akar, "rev-parse", "HEAD"), kepala);

  const ubah = (n) => tulis(akar, `${D}/kebutuhan.md`, `# Kebutuhan\n\n## Aturan\n\nBatas ${n} hari\n\n## Lain\n\nTetap\n`);
  ubah(5);
  const tampil = ketik(akar, 1);
  assert.equal(tampil.status, 1);
  assert.match(tampil.stdout, /^BELUM DICATAT[\s\S]*Bagian "Aturan":\n    - Batas 3 hari\n    \+ Batas 5 hari/);
  assert.doesNotMatch(tampil.stdout, /Tetap|analisis\.md/);
  // Isi yang berubah lagi setelah ditampilkan harus ditampilkan lagi.
  ubah(6);
  assert.match(ketik(akar, 1).stdout, /BELUM DICATAT[\s\S]*Batas 6 hari/);
  assert.match(ketik(akar, 1).stdout, /BERHASIL[\s\S]*Gerbang 2 perlu disetujui ulang/);
  assert.match(ketik(akar, 2).stdout, /BERHASIL[\s\S]*Isi rencana\.md sama dengan persetujuan sebelumnya/);
  // Yang sudah ditampilkan saat tahapnya ditolak cukup disetujui sekali.
  ubah(7);
  assert.match(skrip(akar, "cek-gerbang.mjs", "2", FITUR).stdout, /Gerbang 1 .*perlu disetujui ulang[\s\S]*\+ Batas 7 hari/);
  assert.match(ketik(akar, 1).stdout, /BERHASIL/);
});

test("hook commit-msg menolak pesan salah tempel dan tidak menimpa hook project", () => {
  const akar = repo();
  assert.match(skrip(akar, "pasang-hook.mjs").stdout, /dipasang/);
  assert.equal(skrip(akar, "pasang-hook.mjs").stdout, "");
  const commit = (pesan) => spawnSync("git", ["commit", "--allow-empty", "-m", pesan], { cwd: akar, encoding: "utf8" }).status;
  for (const p of ["Berikut pesan commit yang saya usulkan", "src/a.js\nsrc/b.js", "feat: tanpa scope", "feat(a):", `feat(a): ${"x".repeat(130)}`]) assert.notEqual(commit(p), 0, p);
  for (const p of ["feat(pengingat-tugas): kirim pengingat", "fix(api/tugas)!: ubah\n\nPenjelasan", "docs(pengingat-tugas): setujui gerbang 1 (Kebutuhan)", "Merge branch 'a'"]) assert.equal(commit(p), 0, p);

  const milikProject = repo();
  tulis(milikProject, ".git/hooks/commit-msg", "#!/bin/sh\nexit 0\n");
  assert.match(skrip(milikProject, "pasang-hook.mjs").stdout, /sudah ada/);
  assert.equal(baca(milikProject, ".git/hooks/commit-msg"), "#!/bin/sh\nexit 0\n");
  const husky = repo();
  g(husky, "config", "core.hooksPath", ".husky");
  assert.match(skrip(husky, "pasang-hook.mjs").stdout, /core\.hooksPath/);
  assert.equal(fs.existsSync(path.join(husky, ".husky")), false);
});

test("setujui 3 menyiapkan judul, deskripsi, tautan PR, dan langkah setelah merge", () => {
  const akar = siapGerbang3(true);
  const asli = g(akar, "remote", "get-url", "origin");
  g(akar, "remote", "set-url", "origin", "git@github.com-lab:lab/contoh.git");
  g(akar, "config", "url." + asli + ".insteadOf", "git@github.com-lab:lab/contoh.git");
  const hasil = ketik(akar, 3).stdout;
  assert.match(hasil, /Judul PR:\nfix\(pengingat-tugas\): semua \(BE-1\)/);
  assert.match(hasil, /Kriteria penerimaan\nKP-1/);
  assert.match(hasil, /git push -u origin feat\/pengingat-tugas/);
  assert.match(hasil, /semua PR fitur ini di repo ini selesai/);
});

test("awalan branch sama di semua repo, mengikuti project inti, dan branch lama tetap dikenali", () => {
  const { be, fe } = pasangan();
  const atur = (akar, isi) => tulis(akar, ".claude/dev-kit.json", JSON.stringify({ ...JSON.parse(baca(akar, ".claude/dev-kit.json")), ...isi }));
  const bash = (command, cwd) => hook("jaga-perintah.mjs", { tool_name: "Bash", cwd, tool_input: { command } });
  for (const c of ["git switch -c fitur/x", "git checkout -b feature/x-be-1", "git branch fitur/x", "git -C . switch -c feature/x", "git branch -m feature/x", "git switch -c feat/Tugas_Baru", "git switch -c coba", "git checkout -b feat/a/b"]) assert.equal(bash(c, fe), "deny", c);
  for (const c of ["git switch -c feat/x", "git switch fitur/x", "git switch -c fix/x", "git grep -c x src", "git diff -M main", "git stash push -m coba", "git branch", "git branch --list", "git branch 2>&1", "git branch -d fitur/x"]) assert.equal(bash(c, fe), "lolos", c);
  atur(be, { awalanBranch: "feature" });
  atur(fe, { awalanBranch: "feat" });
  assert.equal(bash("git switch -c feat/x", fe), "deny");
  assert.equal(bash("git switch -c feature/x", fe), "lolos");

  const akar = repo();
  isiGerbang1(akar);
  g(akar, "branch", `fitur/${FITUR}`);
  assert.match(ketik(akar, 1).stdout, /branch fitur\/pengingat-tugas sudah ada/);
});
