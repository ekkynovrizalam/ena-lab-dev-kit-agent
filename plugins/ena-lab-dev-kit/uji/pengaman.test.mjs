// Jalankan dari folder plugin: node --test uji/pengaman.test.mjs
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SKRIP = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "scripts");
const FITUR = "pengingat-tugas";
const PROFIL = {
  nama: "contoh", adaLayar: false, branchUtama: ["main"], folderTest: ["test/**", "**/*.test.js"],
  perintah: { test: "npm test", lint: "npm run lint" }, keamanan: { asvs: 2 },
};

const g = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const tulis = (akar, f, isi) => {
  const p = path.join(akar, f);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, isi);
};
const baca = (akar, f) => fs.readFileSync(path.join(akar, f), "utf8");
const skrip = (cwd, nama, ...a) => spawnSync("node", [path.join(SKRIP, nama), ...a], { cwd, encoding: "utf8" });
const hook = (nama, masukan) => {
  const r = spawnSync("node", [path.join(SKRIP, nama)], { input: JSON.stringify(masukan), encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.permissionDecision : "lolos";
};
const perintah = (command, cwd = os.tmpdir()) => hook("jaga-perintah.mjs", { tool_name: "Bash", cwd, tool_input: { command } });

function repo({ profil = PROFIL, remote = false } = {}) {
  const akar = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "devkit-")));
  g(akar, "init", "-q", "-b", "main");
  g(akar, "config", "user.name", "Dewi");
  g(akar, "config", "user.email", "dewi@contoh.test");
  g(akar, "config", "commit.gpgsign", "false");
  tulis(akar, ".claude/dev-kit.json", JSON.stringify(profil));
  tulis(akar, "src/a.js", "1\n");
  g(akar, "add", "-A");
  g(akar, "commit", "-qm", "awal");
  if (remote) {
    const r = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-remote-"));
    g(r, "init", "-q", "--bare");
    g(akar, "remote", "add", "origin", r);
    g(akar, "push", "-q", "origin", "main");
  }
  return akar;
}
const isiGerbang1 = (akar) => {
  tulis(akar, `docs/fitur/${FITUR}/kebutuhan.md`, "# Kebutuhan\n");
  tulis(akar, `docs/fitur/${FITUR}/analisis.md`, "# Analisis\n");
};
const isiGerbang2 = (akar) => tulis(akar, `docs/fitur/${FITUR}/rencana.md`, "# Rencana\n");
const setujui = (akar, n) => skrip(akar, "setujui.mjs", String(n), FITUR);
const wajibBerhasil = (r) => assert.equal(r.status, 0, r.stdout + r.stderr);

test("commit, push, tag, dan merge oleh agent diblokir dalam berbagai bentuk", () => {
  for (const c of [
    "git commit -m x", "git push", "git -C . push origin main", "git -c user.name=x commit -m y", "GIT_DIR=.git git commit",
    "npm test && git commit -am x", "npm test; git push", "(git push)", "{ git push; }", "echo a | xargs git push",
    "/usr/bin/git push", "git.exe push", "C:\\Git\\bin\\git.exe push", "sudo git push", "env A=1 git push", "bash -c 'git push'", 'sh -c "cd x && git commit -m y"',
    'eval "git push"', "eval git push", "echo $(git push)", 'echo "`git push`"', "git \\\n  push", "git tag v1", "git tag --sort=x v1", "git tag -d v1", "git tag -f v1", "git tag -a v1 -m x", "git merge main",
    "git rebase main", "git cherry-pick a", "git revert a", "git pull", "git -c alias.x=commit x", "git config alias.x commit",
    "gh pr merge 1", "gh release create v1", "gh api -X PUT repos/a/b/pulls/1/merge", "gh api repos/a/b/contents/x -X PUT -f a=b",
    "npm version patch", `node -e "require('child_process').execSync('git commit -m x')"`, `python3 -c "import subprocess; subprocess.run(['git','push'])"`,
    "bash <<EOF\ngit push\nEOF", "cat <<EOF\n$(git push)\nEOF", "if true; then git push; fi", "cmd /c git push", "timeout 5 git commit",
  ]) assert.equal(perintah(c), "deny", c);
});

test("perintah baca dan perintah kerja biasa tetap boleh", () => {
  for (const c of [
    "git status", "git diff main...HEAD", "git log --grep commit", "git log --oneline -5", "git tag", "git tag -l 'v*'", "git tag --sort=-creatordate | head -3", "git tag --sort -creatordate", "git tag 2>&1 | head", "git add src", "git switch -c fitur/x",
    "git stash", "git fetch", "git pull --ff-only", "git merge --abort", "npm test", "flutter test", 'grep -r "git push" docs', 'echo "jalankan git commit -m x"',
    "cat > catatan.md <<'EOF'\ngit commit -m x\nEOF", "gh pr view 1", "gh api repos/a/b/pulls", "ls .git", "npm run lint 2>&1 | tail -5", "node cek.js", "git show HEAD:src/a.js",
    `cat docs/fitur/x/persetujuan.json`, "git config user.name", "# git push", "git merge-base HEAD main",
  ]) assert.equal(perintah(c), "lolos", c);
});

test("alias git yang mengarah ke commit ikut diblokir", () => {
  const akar = repo();
  g(akar, "config", "alias.ci", "commit -a");
  g(akar, "config", "alias.kirim", "!git push");
  g(akar, "config", "alias.st", "status");
  assert.equal(perintah("git ci -m x", akar), "deny");
  assert.equal(perintah("git kirim", akar), "deny");
  assert.equal(perintah("git st", akar), "lolos");
});

test("agent tidak bisa mencatat persetujuan sendiri", () => {
  for (const c of [
    `node "/x/skills/setujui/../../scripts/setujui.mjs" 1 a`, "echo '{}' > docs/fitur/a/persetujuan.json", "sed -i s/a/b/ docs/fitur/a/persetujuan.json",
    "cp a.json docs/fitur/a/persetujuan.json", "cat a >> docs/fitur/a/persetujuan.json",
    'claude -p "/ena-lab-dev-kit:setujui 1 a"', 'echo "/ena-lab-dev-kit:setujui 1 a" | claude -p',
  ]) assert.equal(perintah(c), "deny", c);
  assert.equal(hook("jaga-file.mjs", { cwd: os.tmpdir(), tool_input: { file_path: "docs/fitur/a/persetujuan.json" } }), "deny");
});

test("test-writer hanya bisa menulis di folder test", () => {
  const akar = repo();
  const coba = (file_path, agent_type = "ena-lab-dev-kit:test-writer") => hook("jaga-file.mjs", { cwd: akar, agent_type, tool_input: { file_path } });
  assert.equal(coba("test/a.test.js"), "lolos");
  assert.equal(coba(path.join(akar, "test/dalam/b.js")), "lolos");
  assert.equal(coba("src/a.test.js"), "lolos");
  assert.equal(coba("src/a.js"), "deny");
  assert.equal(coba("test/../src/a.js"), "deny");
  assert.equal(coba("/tmp/x.js"), "deny");
  assert.equal(coba("src/a.js", undefined), "deny");
  assert.equal(coba("src/a.js", ""), "lolos");
  fs.symlinkSync(path.join(akar, "src"), path.join(akar, "test-link"));
  fs.mkdirSync(path.join(akar, "test"), { recursive: true });
  fs.symlinkSync(path.join(akar, "src"), path.join(akar, "test/link"));
  assert.equal(coba("test/link/a.js"), "deny");
});

test("test-writer ditolak bila folderTest belum diisi", () => {
  const akar = repo({ profil: { ...PROFIL, folderTest: [] } });
  assert.equal(hook("jaga-file.mjs", { cwd: akar, agent_type: "ena-lab-dev-kit:test-writer", tool_input: { file_path: "test/a.js" } }), "deny");
});

test("setujui gerbang 1 membuat branch, meng-commit dokumen saja, dan mengirimnya", () => {
  const akar = repo({ remote: true });
  isiGerbang1(akar);
  tulis(akar, "src/a.js", "2\n");
  tulis(akar, "src/baru.js", "x\n");
  const r = setujui(akar, 1);
  wajibBerhasil(r);
  assert.equal(g(akar, "branch", "--show-current"), `fitur/${FITUR}`);
  assert.deepEqual(g(akar, "show", "--format=", "--name-only", "HEAD").split("\n").sort(), [
    "TRACKER.md", `docs/fitur/${FITUR}/analisis.md`, `docs/fitur/${FITUR}/kebutuhan.md`, `docs/fitur/${FITUR}/persetujuan.json`,
  ]);
  assert.match(r.stdout, /sudah dikirim/);
  assert.equal(g(akar, "rev-parse", "HEAD"), g(akar, "rev-parse", `origin/fitur/${FITUR}`));
  assert.match(g(akar, "status", "--porcelain"), /src\/a\.js[\s\S]*src\/baru\.js/);
  assert.match(baca(akar, "TRACKER.md"), /\| pengingat-tugas \| Dewi \| Disetujui Dewi, \d{4}-\d\d-\d\d \|/);
});

test("setujui menolak bila kode sudah di-stage atau ada file bukan dokumen", () => {
  const akar = repo();
  isiGerbang1(akar);
  tulis(akar, "src/a.js", "2\n");
  g(akar, "add", "src/a.js");
  const awal = g(akar, "rev-parse", "HEAD");
  assert.match(setujui(akar, 1).stdout, /DITOLAK: Ada file lain/);
  g(akar, "reset", "-q");
  tulis(akar, `docs/fitur/${FITUR}/hapus.js`, "x");
  assert.match(setujui(akar, 1).stdout, /bukan dokumen: hapus\.js/);
  assert.equal(g(akar, "rev-parse", "HEAD"), awal);
  assert.equal(fs.existsSync(path.join(akar, "TRACKER.md")), false);
});

test("commit yang gagal mengembalikan catatan persetujuan", () => {
  const akar = repo();
  isiGerbang1(akar);
  tulis(akar, ".git/hooks/pre-commit", "#!/bin/sh\nexit 1\n");
  fs.chmodSync(path.join(akar, ".git/hooks/pre-commit"), 0o755);
  assert.equal(setujui(akar, 1).status, 1);
  assert.equal(fs.existsSync(path.join(akar, `docs/fitur/${FITUR}/persetujuan.json`)), false);
  assert.equal(g(akar, "diff", "--cached", "--name-only"), "");
});

test("setujui menolak dokumen kosong, pertanyaan terbuka, urutan salah, dan orang yang tidak terdaftar", () => {
  let akar = repo();
  assert.match(setujui(akar, 1).stdout, /tidak ada/);
  isiGerbang1(akar);
  tulis(akar, `docs/fitur/${FITUR}/analisis.md`, "  \n");
  assert.match(setujui(akar, 1).stdout, /analisis\.md belum ada atau masih kosong/);
  tulis(akar, `docs/fitur/${FITUR}/analisis.md`, "[PERLU DIJAWAB: siapa?]");
  assert.match(setujui(akar, 1).stdout, /pertanyaan terbuka/);
  isiGerbang1(akar);
  isiGerbang2(akar);
  assert.match(setujui(akar, 2).stdout, /Gerbang 1 \(Kebutuhan\) belum disetujui/);
  assert.match(setujui(akar, 4).stdout, /belum tersedia/);
  akar = repo({ profil: { ...PROFIL, penyetuju: { 1: ["lain@contoh.test"] } } });
  isiGerbang1(akar);
  assert.match(setujui(akar, 1).stdout, /tidak terdaftar/);
});

test("alur penuh sampai gerbang 3, lalu kode berubah", () => {
  const akar = repo({ remote: true });
  isiGerbang1(akar);
  wajibBerhasil(setujui(akar, 1));
  assert.equal(skrip(akar, "cek-gerbang.mjs", "2", FITUR).status, 1);
  isiGerbang2(akar);
  wajibBerhasil(setujui(akar, 2));
  wajibBerhasil(skrip(akar, "cek-gerbang.mjs", "2", FITUR));
  tulis(akar, "src/a.js", "3\n");
  tulis(akar, "src/baru.js", "x\n");
  const d = skrip(akar, "siapkan-diff.mjs", FITUR);
  wajibBerhasil(d);
  assert.match(d.stdout, /src\/a\.js[\s\S]*belum masuk diff[\s\S]*src\/baru\.js[\s\S]*belum di-commit/);
  tulis(akar, `docs/fitur/${FITUR}/hasil-uji.md`, "ok");
  tulis(akar, `docs/fitur/${FITUR}/hasil-review.md`, "ok");
  assert.match(setujui(akar, 3).stdout, /Kode belum di-commit/);
  g(akar, "add", "src");
  g(akar, "commit", "-qm", "kode oleh manusia");
  const r = setujui(akar, 3);
  wajibBerhasil(r);
  assert.match(r.stdout, /juga membawa commit kode/);
  assert.notEqual(g(akar, "rev-parse", "HEAD"), g(akar, "rev-parse", `origin/fitur/${FITUR}`));
  wajibBerhasil(skrip(akar, "cek-gerbang.mjs", "3", FITUR));
  tulis(akar, "src/a.js", "4\n");
  assert.match(skrip(akar, "cek-gerbang.mjs", "3", FITUR).stdout, /kode berubah: src\/a\.js/);
});

test("fitur yang dipecah: PR kedua di branch baru memakai gerbang 1 dan 2 yang sama", () => {
  const akar = repo({ remote: true });
  isiGerbang1(akar);
  wajibBerhasil(setujui(akar, 1));
  isiGerbang2(akar);
  wajibBerhasil(setujui(akar, 2));
  const kerjakan = (file) => {
    tulis(akar, file, "x\n");
    tulis(akar, `docs/fitur/${FITUR}/hasil-uji.md`, file);
    tulis(akar, `docs/fitur/${FITUR}/hasil-review.md`, file);
    g(akar, "add", "src");
    g(akar, "commit", "-qm", file);
    wajibBerhasil(setujui(akar, 3));
  };
  kerjakan("src/satu.js");
  g(akar, "switch", "-q", "main");
  g(akar, "merge", "-q", "--squash", `fitur/${FITUR}`);
  g(akar, "commit", "-qm", "PR 1");
  g(akar, "push", "-q", "origin", "main");
  g(akar, "switch", "-qc", `fitur/${FITUR}-2`);
  wajibBerhasil(skrip(akar, "cek-gerbang.mjs", "2", FITUR));
  kerjakan("src/dua.js");
  const d = skrip(akar, "siapkan-diff.mjs", FITUR).stdout;
  assert.match(d, /src\/dua\.js/);
  assert.doesNotMatch(d, /src\/satu\.js/);
});

test("kebutuhan yang berubah membuka ulang gerbang berikutnya", () => {
  const akar = repo();
  isiGerbang1(akar);
  wajibBerhasil(setujui(akar, 1));
  isiGerbang2(akar);
  wajibBerhasil(setujui(akar, 2));
  tulis(akar, `docs/fitur/${FITUR}/kebutuhan.md`, "# Kebutuhan\r\n");
  wajibBerhasil(skrip(akar, "cek-gerbang.mjs", "2", FITUR)); // hanya akhir baris yang berbeda
  tulis(akar, `docs/fitur/${FITUR}/kebutuhan.md`, "# Kebutuhan baru\n");
  assert.match(skrip(akar, "cek-gerbang.mjs", "2", FITUR).stdout, /kebutuhan\.md berubah/);
  const r = setujui(akar, 1);
  wajibBerhasil(r);
  assert.match(r.stdout, /Gerbang 2 perlu disetujui ulang/);
  assert.match(skrip(akar, "cek-gerbang.mjs", "2", FITUR).stdout, /Gerbang 2 \(Rencana\) belum disetujui/);
  assert.match(baca(akar, "TRACKER.md"), /Perlu disetujui ulang/);
});

test("tracker mempertahankan baris dan catatan yang sudah ada", () => {
  const akar = repo();
  tulis(akar, "TRACKER.md", "# Tracker\n\n| Fitur | Pemilik | 1. Kebutuhan | 2. Rencana | 3. Review | 4. Rilis | Catatan berikutnya |\n| --- | --- | --- | --- | --- | --- | --- |\n| lain | Budi |  |  |  |  | tunggu data |\n\nTeks penutup.\n");
  isiGerbang1(akar);
  wajibBerhasil(setujui(akar, 1));
  const t = baca(akar, "TRACKER.md");
  assert.match(t, /\| lain \| Budi \|.*tunggu data \|\n\| pengingat-tugas \|.*\n\nTeks penutup\./);
});

const baris = (n) => Array.from({ length: n }, (_, i) => `const a${i} = ${i};`).join("\n");
const profilKecil = { ...PROFIL, ukuranFile: { maks: 10, khusus: { "test/**": 20 }, kecuali: ["src/data.js"] } };

test("file baru yang melewati batas ditolak, sedangkan pengecualian lolos", () => {
  const akar = repo({ profil: profilKecil });
  g(akar, "switch", "-qc", "fitur/x");
  tulis(akar, "src/pas.js", `${baris(10)}\n\n\n`);
  tulis(akar, "test/a.js", baris(20));
  tulis(akar, "src/data.js", baris(50));
  tulis(akar, "src/model.g.dart", baris(50));
  tulis(akar, "src/catatan.md", baris(50));
  wajibBerhasil(skrip(akar, "cek-ukuran.mjs"));
  tulis(akar, "src/besar.js", baris(11));
  const r = skrip(akar, "cek-ukuran.mjs");
  assert.equal(r.status, 1);
  assert.match(r.stdout, /src\/besar\.js: 11 baris, melewati batas 10/);
  assert.doesNotMatch(r.stdout, /pas|data|model|catatan/);
});

test("file lama yang besar boleh mengecil atau pindah, tetapi tidak boleh bertambah", () => {
  const akar = repo({ profil: profilKecil });
  tulis(akar, "src/lama.js", baris(30));
  g(akar, "add", "-A");
  g(akar, "commit", "-qm", "lama");
  g(akar, "switch", "-qc", "fitur/x");
  assert.match(skrip(akar, "cek-ukuran.mjs", "--semua").stdout, /src\/lama\.js: 30/);
  tulis(akar, "src/lama.js", baris(29));
  wajibBerhasil(skrip(akar, "cek-ukuran.mjs"));
  g(akar, "mv", "src/lama.js", "src/pindah.js");
  wajibBerhasil(skrip(akar, "cek-ukuran.mjs"));
  tulis(akar, "src/pindah.js", baris(31));
  g(akar, "add", "-A");
  g(akar, "commit", "-qm", "bertambah");
  assert.match(skrip(akar, "cek-ukuran.mjs").stdout, /bertambah dari 30/);
});

test("hook mengingatkan file besar, dan gerbang 3 menolaknya", () => {
  const akar = repo({ profil: profilKecil });
  isiGerbang1(akar);
  wajibBerhasil(setujui(akar, 1));
  isiGerbang2(akar);
  wajibBerhasil(setujui(akar, 2));
  const ingat = (f) => spawnSync("node", [path.join(SKRIP, "ingatkan-ukuran.mjs")], { input: JSON.stringify({ cwd: akar, tool_input: { file_path: f } }), encoding: "utf8" });
  tulis(akar, "src/a.js", baris(12));
  assert.match(JSON.parse(ingat("src/a.js").stdout).hookSpecificOutput.additionalContext, /12 baris/);
  assert.equal(ingat("docs/fitur/pengingat-tugas/rencana.md").stdout, "");
  tulis(akar, `docs/fitur/${FITUR}/hasil-uji.md`, "ok");
  tulis(akar, `docs/fitur/${FITUR}/hasil-review.md`, "ok");
  g(akar, "add", "src");
  g(akar, "commit", "-qm", "besar");
  assert.match(skrip(akar, "siapkan-diff.mjs", FITUR).stdout, /menahan gerbang 3/);
  assert.match(setujui(akar, 3).stdout, /terlalu besar[\s\S]*src\/a\.js/);
  tulis(akar, "src/a.js", baris(8));
  tulis(akar, "src/b.js", baris(4));
  g(akar, "add", "src");
  g(akar, "commit", "-qm", "dipisah");
  assert.equal(ingat("src/a.js").stdout, "");
  wajibBerhasil(setujui(akar, 3));
});

test("nama fitur yang aneh ditolak", () => {
  const akar = repo();
  for (const n of ["../x", "A b", "x;y", ""]) assert.equal(skrip(akar, "cek-gerbang.mjs", "0", n).status, 1, n);
});

test("cek-profil menemukan isian yang salah", () => {
  wajibBerhasil(skrip(repo(), "cek-profil.mjs"));
  const r = skrip(repo({ profil: { nama: "x", folderTest: ["**"] } }), "cek-profil.mjs");
  assert.equal(r.status, 1);
  assert.match(r.stdout, /terlalu luas[\s\S]*perintah\.test/);
});
