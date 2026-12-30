// Temuan di luar rencana PR: dicatat sekali, terlihat dari semua branch dan repo, dan yang wajib menahan gerbang 3.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { FITUR, SKRIP, URUTAN, baca, g, hook, pasangan, siapDiInduk, skrip, tulis, wajibBerhasil } from "./bantu.mjs";

const D = `docs/fitur/${FITUR}`;
const RENCANA = `${URUTAN}| BE-1 | contoh | Satu | KP-1 | - | - | - |\n| FE-1 | frontend | Layar | KP-2 | - | - | - |\n`;
const ketik = (akar, nama, args = FITUR) => {
  const r = spawnSync("node", [path.join(SKRIP, "jalankan-perintah.mjs")], {
    cwd: akar, encoding: "utf8", env: { ...process.env, DEV_KIT_TANPA_BROWSER: "1" },
    input: JSON.stringify({ command_name: `ena-lab-dev-kit:${nama}`, command_args: args, cwd: akar }),
  });
  const h = JSON.parse(r.stdout);
  return h.reason ?? h.hookSpecificOutput.additionalContext;
};
const catat = (akar, isi) => {
  const r = skrip(akar, "catat-temuan.mjs", "catat", FITUR, ...Object.entries({ jenis: "kebenaran", ringkasan: "Penjelasan singkat", ...isi }).flatMap(([k, v]) => [`--${k}`, v]));
  return { ...r, id: r.stdout.match(/T-[0-9a-f]{4}/)?.[0] };
};
const ubah = (akar, id, ...a) => wajibBerhasil(skrip(akar, "catat-temuan.mjs", "ubah", id, ...a));
const commit = (akar, pesan) => { g(akar, "add", "-A"); g(akar, "commit", "-qm", pesan); };
const branch = (akar) => g(akar, "branch", "--show-current");
const mulai = () => {
  const p = pasangan();
  siapDiInduk(p.be, RENCANA);
  ketik(p.be, "bangun");
  tulis(p.be, "src/satu.js", "1\n");
  tulis(p.be, `${D}/hasil-uji.md`, "# Uji\n");
  tulis(p.be, `${D}/hasil-review.md`, "# Review\n");
  g(p.be, "add", "src");
  g(p.be, "commit", "-qm", "feat(tugas): satu");
  return p;
};

test("temuan wajib dicabangkan dari branch PR dan menahan gerbang 3 sampai digabung", () => {
  const { be, fe } = mulai();
  const induk = branch(be);
  const wajib = catat(be, { judul: "Zona waktu salah", sifat: "wajib", asal: "branch-ini" });
  const nanti = catat(be, { judul: "Rapikan nama", sifat: "catat" });
  wajibBerhasil(wajib);
  for (const r of [be, fe]) assert.match(baca(r, "TEMUAN.md"), new RegExp(`Wajib diselesaikan dulu[\\s\\S]*${wajib.id} [\\s\\S]*Dicatat untuk nanti[\\s\\S]*${nanti.id} `));
  assert.equal(g(fe, "status", "--porcelain"), "");
  assert.match(ketik(be, "setujui", `3 ${FITUR}`), new RegExp(`Masih ada temuan yang wajib[\\s\\S]*${wajib.id}`));

  tulis(be, "src/sisa.js", "x\n");
  assert.match(ketik(be, "bangun"), /masih ada kode yang belum di-commit: src\/sisa\.js/);
  fs.rmSync(path.join(be, "src/sisa.js"));
  assert.match(ketik(be, "bangun"), new RegExp(`TEMUAN YANG DIKERJAKAN: ${wajib.id}[\\s\\S]*Digabung ke: ${induk}`));
  assert.equal(branch(be), `fix/${FITUR}-${wajib.id.toLowerCase()}`);
  assert.equal(fs.existsSync(path.join(be, "src/satu.js")), true);
  assert.match(ketik(be, "setujui", `3 ${FITUR}`), /khusus untuk temuan/);
  assert.match(skrip(be, "catat-temuan.mjs", "catat", FITUR, "--judul", "x", "--jenis", "lain", "--sifat", "wajib", "--ringkasan", "x").stdout, /sudah khusus untuk/);
  tulis(be, "src/zona.js", "1\n");
  ubah(be, wajib.id, "--status", "selesai");
  commit(be, "fix(tugas): zona waktu");
  assert.match(ketik(be, "bangun"), /tinggal digabung ke [\s\S]*git merge --no-ff fix\//);
  const cabang = branch(be);
  g(be, "switch", "-q", induk);
  assert.match(ketik(be, "setujui", `3 ${FITUR}`), /Sudah diperbaiki, belum digabung/);
  assert.match(ketik(be, "bangun"), /git merge --no-ff/);
  g(be, "merge", "-q", "--no-ff", "--no-edit", cabang);
  assert.match(ketik(be, "bangun"), /PR yang dikerjakan: BE-1/);
  assert.match(ketik(be, "setujui", `3 ${FITUR}`), new RegExp(`BERHASIL: Gerbang 3[\\s\\S]*tidak menahan PR ini:\\n- ${nanti.id}`));
  assert.match(g(be, "ls-tree", "-r", "--name-only", "HEAD"), new RegExp(`docs/temuan/${nanti.id}\\.md`));
  assert.match(baca(be, "TEMUAN.md"), new RegExp(`## Selesai[\\s\\S]*${wajib.id}`));
});

test("masalah lama diperbaiki dari branch utama tanpa membawa kode PR dan tanpa bentrok", () => {
  const { be } = mulai();
  const induk = branch(be);
  const t = catat(be, { judul: "Hak akses kurang ketat", jenis: "keamanan", sifat: "wajib", asal: "branch-utama" });
  assert.match(ketik(be, "bangun"), /Digabung ke: main/);
  assert.equal(fs.existsSync(path.join(be, "src/satu.js")), false);
  const cabang = branch(be);
  assert.equal(cabang, `fix/${t.id.toLowerCase()}`);
  tulis(be, "src/izin.js", "1\n");
  ubah(be, t.id, "--status", "selesai");
  commit(be, "fix(izin): perketat");
  g(be, "switch", "-q", "main");
  g(be, "merge", "-q", "--squash", cabang);
  g(be, "commit", "-qm", "fix(izin): perketat");
  g(be, "switch", "-q", cabang);
  assert.match(ketik(be, "bangun"), new RegExp(`${t.id} sudah selesai[\\s\\S]*git switch ${induk}`));
  g(be, "switch", "-q", induk);
  assert.match(ketik(be, "setujui", `3 ${FITUR}`), /BERHASIL: Gerbang 3/);
  g(be, "merge", "-q", "--no-edit", "main");
});

test("temuan FE untuk BE menahan FE, terlihat di BE, dan catatan tidak hilang saat branch dihapus", () => {
  const { be, fe } = mulai();
  ketik(fe, "bangun");
  tulis(fe, "src/layar.js", "1\n");
  g(fe, "add", "src");
  g(fe, "commit", "-qm", "feat(tugas): layar");
  tulis(fe, `${D}/hasil-uji.md`, "# Uji\n");
  tulis(fe, `${D}/hasil-review.md`, "# Review\n");
  const t = catat(fe, { judul: "Kolom tanggal kosong", sifat: "wajib", asal: "branch-utama", repo: "contoh" });
  wajibBerhasil(t);
  assert.match(ketik(fe, "bangun"), new RegExp(`belum bisa lolos gerbang 3[\\s\\S]*${t.id}[\\s\\S]*di repo contoh[\\s\\S]*PR yang dikerjakan: FE-1`));
  assert.match(ketik(fe, "bangun", `${FITUR} ${t.id}`), /diperbaiki di repo contoh, dan kamu sedang di frontend/);
  assert.match(ketik(be, "bangun"), new RegExp(`Ditunggu repo lain[\\s\\S]*bangun ${FITUR} ${t.id}`));
  assert.match(ketik(be, "bangun", `${FITUR} ${t.id}`), /TEMUAN YANG DIKERJAKAN/);
  ubah(be, t.id, "--status", "selesai");
  commit(be, "fix(tugas): tanggal");
  assert.match(ketik(fe, "setujui", `3 ${FITUR}`), /belum digabung/);
  g(be, "push", "-q", ".", "HEAD:main");
  assert.match(ketik(fe, "setujui", `3 ${FITUR}`), /BERHASIL/);

  const nanti = catat(fe, { judul: "Untuk nanti", sifat: "catat" });
  fs.rmSync(path.join(fe, `docs/temuan/${nanti.id}.md`));
  g(fe, "switch", "-q", "main");
  g(fe, "branch", "-qD", `feat/${FITUR}`);
  assert.match(skrip(fe, "catat-temuan.mjs", "daftar").stdout, new RegExp(nanti.id));
});

test("rincian celah ditolak di catatan temuan, dan filenya hanya ditulis lewat skrip", () => {
  const { be } = mulai();
  assert.match(catat(be, { judul: "Bocor", jenis: "keamanan", sifat: "catat", ringkasan: "Ada di src/auth.js:20" }).stdout, /DITOLAK: Temuan keamanan/);
  assert.match(catat(be, { judul: "x", sifat: "mungkin" }).stdout, /sifat harus salah satu/);
  assert.equal(hook("jaga-file.mjs", { cwd: be, tool_input: { file_path: "docs/temuan/T-aaaa.md", content: "x" } }), "deny");
});
