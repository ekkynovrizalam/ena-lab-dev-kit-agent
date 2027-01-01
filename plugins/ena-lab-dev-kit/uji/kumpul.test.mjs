// PR kecil dikumpulkan di branch fitur, lalu satu PR akhir ke branch utama. Juga izin membuat PR.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { FITUR, SKRIP, URUTAN, baca, g, isiGerbang1, pasangan, repo, setujui, siapDiInduk, skrip, tulis, wajibBerhasil } from "./bantu.mjs";

const D = `docs/fitur/${FITUR}`;
const KUMPUL = `feat/${FITUR}`;
const mulai = (akar, ...pr) => skrip(akar, "cek-urutan.mjs", FITUR, ...pr);
const cabang = (akar) => g(akar, "branch", "--show-current");

function kerjakan(akar, file) {
  tulis(akar, file, "x\n");
  g(akar, "add", "src");
  g(akar, "commit", "-qm", "feat(tugas): kode");
  periksa(akar, file);
}
function periksa(akar, isi) {
  tulis(akar, `${D}/hasil-uji.md`, isi);
  tulis(akar, `${D}/hasil-review.md`, isi);
}
// Digabung di server lewat clone lain, seperti tombol "Squash and merge" di GitHub.
function gabungDiServer(akar, dari, ke) {
  g(akar, "push", "-q", "origin", dari);
  const rekan = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-rekan-"));
  g(rekan, "clone", "-q", "-b", ke, g(akar, "remote", "get-url", "origin"), ".");
  for (const [k, v] of [["user.name", "Rekan"], ["user.email", "r@contoh.test"], ["commit.gpgsign", "false"]]) g(rekan, "config", k, v);
  g(rekan, "merge", "-q", "--squash", `origin/${dari}`);
  g(rekan, "commit", "-qm", `PR ${dari}`);
  g(rekan, "push", "-q", "origin", ke);
  return rekan;
}

test("PR kecil dikumpulkan di branch fitur, lalu satu PR akhir ke branch utama", () => {
  const akar = repo({ remote: true });
  isiGerbang1(akar);
  wajibBerhasil(setujui(akar, 1));
  tulis(akar, `${D}/rencana.md`, `# Rencana\n\n${URUTAN}| BE-1 | contoh | Satu | KP-1 | - | - | - |\n| BE-2 | contoh | Dua | KP-2 | BE-1 | - | - |\n`);
  assert.match(setujui(akar, 2).stdout, /dikumpulkan di branch fitur/);
  assert.equal(JSON.parse(baca(akar, `${D}/persetujuan.json`)).alur, "kumpul");

  wajibBerhasil(mulai(akar));
  assert.equal(cabang(akar), `${KUMPUL}-be-1`);
  kerjakan(akar, "src/satu.js");
  const satu = setujui(akar, 3);
  wajibBerhasil(satu);
  assert.match(satu.stdout, new RegExp(`pull request ke ${KUMPUL},`));
  const rekan = gabungDiServer(akar, `${KUMPUL}-be-1`, KUMPUL);

  // Branch utama maju karena fitur lain.
  g(rekan, "switch", "-q", "main");
  tulis(rekan, "src/fitur-lain.js", "z\n");
  g(rekan, "add", "src");
  g(rekan, "commit", "-qm", "fitur lain");
  g(rekan, "push", "-q", "origin", "main");

  const dua = mulai(akar);
  wajibBerhasil(dua);
  assert.equal(cabang(akar), `${KUMPUL}-be-2`);
  assert.match(dua.stdout, /tertinggal 1 commit dari branch utama/);
  kerjakan(akar, "src/dua.js");
  const diff = skrip(akar, "siapkan-diff.mjs", FITUR).stdout;
  assert.match(diff, /src\/dua\.js/);
  assert.doesNotMatch(diff, /src\/satu\.js/);
  wajibBerhasil(setujui(akar, 3));
  gabungDiServer(akar, `${KUMPUL}-be-2`, KUMPUL);

  // PR akhir ditahan sampai branch fitur memuat isi branch utama.
  const tahan = mulai(akar);
  assert.equal(tahan.status, 1);
  assert.match(tahan.stdout, /mengambil 1 commit terbaru dari branch utama[\s\S]*git merge origin\/main/);
  assert.equal(cabang(akar), KUMPUL);
  g(akar, "merge", "-q", "--no-edit", "origin/main");
  g(akar, "push", "-q", "origin", KUMPUL);
  const akhir = mulai(akar);
  wajibBerhasil(akhir);
  assert.match(akhir.stdout, /PR yang dikerjakan: BE-AKHIR/);
  const semua = skrip(akar, "siapkan-diff.mjs", FITUR).stdout;
  assert.match(semua, /src\/dua\.js\n- src\/satu\.js/);
  assert.doesNotMatch(semua, /fitur-lain/);
  periksa(akar, "gabungan");
  const tiga = setujui(akar, 3);
  wajibBerhasil(tiga);
  assert.match(tiga.stdout, /BE-AKHIR disetujui[\s\S]*pull request ke main,/);
  gabungDiServer(akar, KUMPUL, "main");
  assert.match(mulai(akar).stdout, /Semua PR di repo ini sudah digabung/);
});

test("masalah lama di branch utama menahan PR akhir, bukan PR ke branch fitur", () => {
  const akar = repo({ remote: true });
  isiGerbang1(akar);
  wajibBerhasil(setujui(akar, 1));
  tulis(akar, `${D}/rencana.md`, `# Rencana\n\n${URUTAN}| BE-1 | contoh | Satu | KP-1 | - | - | - |\n| BE-2 | contoh | Dua | KP-2 | BE-1 | - | - |\n`);
  wajibBerhasil(setujui(akar, 2));
  wajibBerhasil(mulai(akar));
  const catat = (asal) => {
    const r = skrip(akar, "catat-temuan.mjs", "catat", FITUR, "--judul", `Celah ${asal}`, "--jenis", "keamanan", "--sifat", "wajib", "--asal", asal, "--ringkasan", "Akses kurang ketat");
    wajibBerhasil(r);
    return r.stdout.match(/T-[0-9a-f]{4}/)[0];
  };
  const lama = catat("branch-utama");
  kerjakan(akar, "src/satu.js");
  // Yang dibuat PR ini sendiri tetap menahannya.
  const baru = catat("branch-ini");
  const ditahan = setujui(akar, 3).stdout;
  assert.match(ditahan, new RegExp(`Masih ada temuan yang wajib[\\s\\S]*${baru}`));
  assert.doesNotMatch(ditahan, new RegExp(lama));
  wajibBerhasil(skrip(akar, "catat-temuan.mjs", "ubah", baru, "--status", "batal"));

  const lanjut = mulai(akar);
  wajibBerhasil(lanjut);
  assert.match(lanjut.stdout, new RegExp(`MENAHAN PR AKHIR, bukan BE-1:\\n- ${lama}[\\s\\S]*koordinasi ${lama}[\\s\\S]*PR yang dikerjakan: BE-1`));
  const satu = setujui(akar, 3);
  wajibBerhasil(satu);
  assert.match(satu.stdout, new RegExp(`tidak menahan PR ini:\\n- ${lama}.*Wajib sebelum ${FITUR} masuk branch utama`));
  gabungDiServer(akar, `${KUMPUL}-be-1`, KUMPUL);
  wajibBerhasil(mulai(akar));
  kerjakan(akar, "src/dua.js");
  wajibBerhasil(setujui(akar, 3));
  gabungDiServer(akar, `${KUMPUL}-be-2`, KUMPUL);

  // Ditemukan di BE-1, tetapi PR akhir tetap menunggunya sampai perbaikannya ada di branch utama.
  g(akar, "fetch", "-q");
  g(akar, "switch", "-q", KUMPUL);
  g(akar, "merge", "-q", "--ff-only", `origin/${KUMPUL}`);
  periksa(akar, "gabungan");
  assert.match(setujui(akar, 3, "BE-AKHIR").stdout, new RegExp(`Masih ada temuan yang wajib[\\s\\S]*${lama}`));
  assert.match(mulai(akar).stdout, new RegExp(`TEMUAN YANG DIKERJAKAN: ${lama}[\\s\\S]*Digabung ke: main`));
  tulis(akar, "src/izin.js", "1\n");
  wajibBerhasil(skrip(akar, "catat-temuan.mjs", "ubah", lama, "--status", "selesai"));
  g(akar, "add", "-A");
  g(akar, "commit", "-qm", "fix(izin): perketat");
  gabungDiServer(akar, cabang(akar), "main");
  g(akar, "fetch", "-q");
  g(akar, "switch", "-q", KUMPUL);
  g(akar, "merge", "-q", "--no-edit", "origin/main");
  assert.match(mulai(akar).stdout, /PR yang dikerjakan: BE-AKHIR/);
  periksa(akar, "gabungan lagi");
  wajibBerhasil(setujui(akar, 3));
});

test("dua repo: urutan PR kecil dan PR akhir mengikuti prasyarat", () => {
  const { be, fe } = pasangan();
  siapDiInduk(be, `${URUTAN}| BE-1 | contoh | Data | KP-1 | - | - | - |\n| FE-1 | frontend | Layar | KP-2 | - | BE-1 | - |\n| FE-2 | frontend | Tombol | KP-3 | - | - | - |\n`);
  wajibBerhasil(skrip(fe, "sambungkan.mjs", FITUR));
  assert.equal(JSON.parse(baca(fe, `${D}/persetujuan.json`)).alur, "kumpul");
  wajibBerhasil(mulai(fe));
  assert.equal(cabang(fe), `${KUMPUL}-fe-1`);
  kerjakan(fe, "src/layar.js");
  assert.match(setujui(fe, 3).stdout, /FE-1 belum boleh digabung/);

  wajibBerhasil(mulai(be));
  kerjakan(be, "src/data.js");
  wajibBerhasil(setujui(be, 3));
  // Masuk branch fitur di BE sudah cukup untuk FE-1, tanpa menunggu branch utama.
  const cab = cabang(be);
  g(be, "add", "docs");
  g(be, "switch", "-q", KUMPUL);
  g(be, "merge", "-q", "--squash", cab);
  g(be, "commit", "-qm", "gabung");
  wajibBerhasil(setujui(fe, 3));
  wajibBerhasil(skrip(fe, "perbarui-status.mjs", FITUR));
  const status = baca(fe, `${D}/status.md`);
  assert.match(status, /\| BE-1 \| contoh \| Data \| selesai/);
  assert.match(status, /\| FE-AKHIR \| frontend \|.*\| .*BE-AKHIR/);
});

test("satu PR per repo dan repo yang saling menunggu tetap langsung ke branch utama", () => {
  const { be } = pasangan();
  siapDiInduk(be);
  assert.equal(JSON.parse(baca(be, `${D}/persetujuan.json`)).alur, undefined);
  const lain = pasangan().be;
  siapDiInduk(lain, `${URUTAN}| BE-1 | contoh | A | - | - | - | - |\n| FE-1 | frontend | B | - | BE-1 | - | - |\n| BE-2 | contoh | C | - | FE-1 | - | - |\n`);
  assert.equal(JSON.parse(baca(lain, `${D}/persetujuan.json`)).alur, undefined);
});

test("Claude membuat PR hanya bila diminta, dan ke branch yang benar", () => {
  const akar = repo();
  isiGerbang1(akar);
  wajibBerhasil(setujui(akar, 1));
  tulis(akar, `${D}/rencana.md`, `# Rencana\n\n${URUTAN}| BE-1 | contoh | Satu | KP-1 | - | - | - |\n| BE-2 | contoh | Dua | KP-2 | BE-1 | - | - |\n`);
  wajibBerhasil(setujui(akar, 2));
  wajibBerhasil(mulai(akar));
  const jalankan = (nama, isi) => {
    const r = spawnSync("node", [path.join(SKRIP, nama)], { encoding: "utf8", input: JSON.stringify({ cwd: akar, session_id: "s1", ...isi }), env: { ...process.env, CLAUDE_PROJECT_DIR: "" } });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.permissionDecision : "lolos";
  };
  const pesan = (prompt) => jalankan("rekam.mjs", { hook_event_name: "UserPromptSubmit", prompt });
  const gh = (command) => jalankan("jaga-perintah.mjs", { tool_name: "Bash", tool_input: { command } });
  const benar = `gh pr create --base ${KUMPUL} --title x`;

  pesan("buatkan PR nya ya");
  assert.equal(gh(benar), "ask"); // gerbang 3 belum disetujui
  kerjakan(akar, "src/satu.js");
  wajibBerhasil(setujui(akar, 3));
  assert.equal(gh(benar), "lolos");
  assert.equal(gh("gh pr create --fill"), "deny");
  assert.equal(gh("gh pr create --base main"), "ask");
  assert.equal(gh(`${benar} && gh pr merge 3`), "deny");
  assert.equal(gh(`git push && ${benar}`), "lolos");
  assert.equal(gh(`${benar} && git push -f`), "deny");
  assert.equal(jalankan("jaga-mcp.mjs", { tool_name: "mcp__github__create_pull_request", tool_input: { base: KUMPUL, head: cabang(akar) } }), "lolos");
  assert.equal(jalankan("jaga-mcp.mjs", { tool_name: "mcp__github__create_pull_request", tool_input: { base: "main", head: cabang(akar) } }), "ask");
  assert.equal(jalankan("jaga-mcp.mjs", { tool_name: "mcp__github__merge_pull_request", tool_input: {} }), "deny");
  assert.equal(gh(`bash -c "gh pr create --base main"`), "ask");
  assert.equal(gh("gh api repos/a/b/pulls -f title=x -f base=main -f head=x"), "lolos"); // branch di luar alur fitur
  pesan("jelaskan dulu isi PR ini");
  assert.equal(gh(benar), "ask");
  pesan("jangan buat PR dulu");
  assert.equal(gh(benar), "ask");
});
