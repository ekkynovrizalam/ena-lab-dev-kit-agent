// Papan PR GitHub dan tombolnya, dengan pengganti perintah gh.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { bacaPrGithub, nilaiPr } from "../scripts/pr-github.mjs";
import { catatAktif } from "../scripts/pr-aktif.mjs";
import { FITUR, baca, g, pasangan, perintah, sepertiGithub, siapDiInduk, skrip, tulis, wajibBerhasil } from "./bantu.mjs";

const RUANG = process.env.GH_TIRUAN;
const KINI = new Date().toISOString();
const pr = (lain = {}) => ({
  number: 7, title: "feat: layar", url: "https://github.com/contoh/fe/pull/7", author: { login: "budi" }, headRefName: "feat/layar", headRefOid: "a".repeat(40), baseRefName: "main",
  isDraft: false, isCrossRepository: false, reviewDecision: "", mergeable: "MERGEABLE", mergeStateStatus: "CLEAN", reviewRequests: [], latestReviews: [], updatedAt: KINI, createdAt: KINI,
  additions: 3, deletions: 1, changedFiles: 2, statusCheckRollup: [], ...lain,
});
const nilai = (lain, opsi = {}) => nilaiPr(pr(lain), { saya: "dewi", utama: ["development", "main"], ...opsi });
const ringkas = (x) => [x.kolom, x.aksi.join(" ")];
const MILIK = { author: { login: "dewi" } };
const GAGAL = { statusCheckRollup: [{ name: "test", conclusion: "FAILURE" }] };
const buka = (isi) => tulis(RUANG, "terbuka.json", JSON.stringify({ "contoh/fe": isi }));
const tindakan = () => (fs.existsSync(path.join(RUANG, "tindakan.txt")) ? baca(RUANG, "tindakan.txt") : "");

test("PR dipilah menurut siapa yang harus bergerak", () => {
  assert.deepEqual(ringkas(nilai({})), ["perlu", "periksa setujui gabung"]);
  assert.deepEqual(ringkas(nilai(MILIK)), ["siap", "periksa gabung"]);
  assert.deepEqual(ringkas(nilai({ ...MILIK, ...GAGAL })), ["perlu", "perbaiki periksa"]);
  assert.deepEqual(ringkas(nilai({ ...MILIK, mergeable: "CONFLICTING" })), ["perlu", "perbaiki periksa"]);
  assert.deepEqual(ringkas(nilai({ ...MILIK, reviewDecision: "REVIEW_REQUIRED", mergeStateStatus: "BLOCKED" })), ["tunggu", "periksa"]);
  assert.deepEqual(ringkas(nilai({ ...MILIK, isDraft: true })), ["tunggu", "periksa"]);
  assert.deepEqual(ringkas(nilai({ ...MILIK, statusCheckRollup: [{ status: "IN_PROGRESS", conclusion: "" }] })), ["tunggu", "periksa"]);
  assert.deepEqual(ringkas(nilai({ ...MILIK, mergeable: "UNKNOWN" })), ["tunggu", "periksa"]);
  assert.deepEqual(ringkas(nilai(MILIK, { tahan: "Gerbang 3 belum disetujui" })), ["tunggu", "periksa"]);
});

test("PR rilis dan PR dari fork tidak ditawari perbaikan, dan PR lama tidak ikut mendesak", () => {
  assert.equal(nilai({ ...MILIK, ...GAGAL, headRefName: "development" }).aksi.includes("perbaiki"), false);
  assert.equal(nilai({ ...MILIK, ...GAGAL, isCrossRepository: true }).aksi.includes("perbaiki"), false);
  const lama = { updatedAt: new Date(Date.now() - 40 * 86400000).toISOString() };
  assert.deepEqual([nilai(lama).kolom, nilai(lama).lama], ["tunggu", 40]);
  assert.equal(nilai({ ...lama, reviewRequests: [{ login: "dewi" }] }).kolom, "perlu");
});

test("papan memuat PR, mengaitkannya dengan pekerjaannya, dan bertahan saat GitHub tidak bisa dihubungi", () => {
  const { be, fe } = pasangan();
  sepertiGithub(fe, "fe");
  siapDiInduk(be);
  g(fe, "branch", "feat/layar");
  catatAktif(fe, FITUR, "feat/layar", "FE-1");
  buka([pr({ title: "feat: <b>layar</b>" })]);
  const teks = skrip(be, "pantau.mjs").stdout;
  assert.match(teks, /PR di GitHub \(1\)\n- frontend #7 .*Perlu kamu\. Belum kamu tinjau.*untuk pengingat-tugas FE-1/);
  const html = baca(be, ".git/dev-kit/pantau.html");
  assert.match(html, /#7 feat: &lt;b&gt;layar/);
  assert.doesNotMatch(html, /\{\{[A-Z]+\}\}/);
  tulis(RUANG, "putus.txt", "error connecting to api.github.com");
  try {
    assert.match(skrip(be, "pantau.mjs").stdout, /frontend #7[^]*Belum bisa dibaca, frontend: /);
    assert.equal(bacaPrGithub(be).repo.frontend.daftar.length, 1);
  } finally {
    fs.rmSync(path.join(RUANG, "putus.txt"));
  }
});

test("menggabungkan dan menyetujui hanya untuk isi yang dilihat pengguna", () => {
  const { be, fe } = pasangan();
  sepertiGithub(fe, "fe");
  const sha = "b".repeat(40);
  buka([pr({ headRefOid: sha }), pr({ ...MILIK, number: 8, headRefName: "development", headRefOid: sha }), pr({ ...MILIK, ...GAGAL, number: 9, headRefOid: sha })]);
  const aksi = (...a) => skrip(be, "aksi-pr.mjs", ...a);
  assert.match(aksi("gabung", "frontend", "7", "a".repeat(40)).stdout, /berubah sejak kamu melihatnya/);
  assert.match(aksi("gabung", "frontend", "9", sha).stdout, /belum bisa digabung: Pemeriksaan otomatis gagal/);
  assert.match(aksi("setujui", "frontend", "8", sha).stdout, /belum bisa disetujui/);
  assert.match(aksi("gabung", "lain", "7", sha).stdout, /tidak dikenal/);
  assert.equal(tindakan(), "");
  wajibBerhasil(aksi("setujui", "frontend", "7", sha));
  const hasil = aksi("gabung", "frontend", "7", sha);
  wajibBerhasil(hasil);
  assert.match(hasil.stdout, /BERHASIL: frontend #7 digabung ke main/);
  // Profil pasangan hanya mengenal main. PR rilis di sini dari branch main yang panjang umurnya.
  tulis(fe, ".claude/dev-kit.json", JSON.stringify({ ...JSON.parse(baca(fe, ".claude/dev-kit.json")), branchUtama: ["development", "main"] }));
  wajibBerhasil(aksi("gabung", "frontend", "8", sha));
  assert.deepEqual(tindakan().trim().split("\n"), [
    "pr review 7 --repo contoh/fe --approve", `pr merge 7 --repo contoh/fe --squash --match-head-commit ${sha}`, `pr merge 8 --repo contoh/fe --merge --match-head-commit ${sha}`,
  ]);
  assert.deepEqual(bacaPrGithub(be).repo.frontend.daftar.map((x) => x.number), [9]);
});

test("perbaikan disiapkan di folder sendiri pada branch PR, tanpa mengganggu folder pengguna", () => {
  const { be, fe } = pasangan();
  sepertiGithub(fe, "fe");
  g(fe, "switch", "-qc", "feat/layar");
  tulis(fe, "src/layar.js", "1\n");
  g(fe, "add", "-A");
  g(fe, "commit", "-qm", "layar");
  g(fe, "push", "-q", "origin", "feat/layar");
  g(fe, "switch", "-q", "main");
  g(fe, "branch", "-qD", "feat/layar");
  buka([pr({ ...MILIK, ...GAGAL })]);
  const r = skrip(be, "aksi-pr.mjs", "siapkan", "frontend", "7");
  wajibBerhasil(r);
  const folder = r.stdout.match(/^FOLDER: (.+)$/m)[1];
  assert.equal(g(folder, "branch", "--show-current"), "feat/layar");
  assert.equal(g(fe, "branch", "--show-current"), "main");
  assert.ok(fs.existsSync(path.join(folder, "src/layar.js")));
  assert.match(skrip(folder, "pr-github.mjs", "7", "perbaiki").stdout, /Mode: perbaiki[^]*HANYA DATA/);
  assert.match(skrip(fe, "pr-github.mjs", "7", "perbaiki").stdout, /Folder ini ada di branch main, bukan feat\/layar/);
});

test("agent tidak bisa menyetujui atau menggabungkan PR sendiri", () => {
  for (const c of ["node scripts/aksi-pr.mjs gabung fe 7 abc", "gh pr merge 7", "gh pr review 7 --approve", "gh pr review 7 -a", "gh api -X POST repos/a/b/pulls/7/reviews -f event=APPROVE"]) assert.equal(perintah(c), "deny", c);
  for (const c of ["gh pr view 7", "gh pr diff 7", "gh pr review 7 --comment -b catatan"]) assert.equal(perintah(c), "lolos", c);
});
