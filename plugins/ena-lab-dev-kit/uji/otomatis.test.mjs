// Repo pasangan mengikuti project inti tanpa perintah tambahan.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { FITUR, PROFIL, RENCANA, SKRIP, baca, g, isiGerbang1, pasangan, perintah, repo, setujui, siapDiInduk, skrip, tulis, wajibBerhasil } from "./bantu.mjs";

const D = `docs/fitur/${FITUR}`;
const ketik = (akar, nama, args = FITUR) => {
  const r = spawnSync("node", [path.join(SKRIP, "jalankan-perintah.mjs")], {
    cwd: akar, encoding: "utf8", env: { ...process.env, DEV_KIT_TANPA_BROWSER: "1" },
    input: JSON.stringify({ command_name: `ena-lab-dev-kit:${nama}`, command_args: args, cwd: akar }),
  });
  const h = JSON.parse(r.stdout);
  return h.reason ?? h.hookSpecificOutput.additionalContext;
};

test("bangun di pasangan mengambil dokumen dari project inti, juga setelah kontraknya berubah", () => {
  const { be, fe } = pasangan();
  assert.match(ketik(fe, "bangun"), /tidak ada di backend/);
  isiGerbang1(be);
  tulis(be, `${D}/kebutuhan.md`, "# Kebutuhan\n\nLingkup: bersama\n");
  wajibBerhasil(setujui(be, 1));
  assert.match(ketik(fe, "bangun"), /Di backend: Gerbang 2 \(Rencana\) belum disetujui/);
  siapDiInduk(be);
  // Hasil uji dan catatan yang masih ditulis di project inti tidak menahan pasangannya.
  tulis(be, `${D}/hasil-uji.md`, "sedang ditulis");
  tulis(be, `${D}/gambaran.md`, "sedang ditulis");
  const awal = ketik(fe, "bangun");
  assert.match(awal, /disalin dari backend[\s\S]*PR yang dikerjakan: FE-1/);
  assert.equal(fs.existsSync(path.join(fe, `${D}/gambaran.md`)), false);
  assert.doesNotMatch(ketik(fe, "bangun"), /BERHASIL: /);
  assert.match(ketik(fe, "lihat"), /Halaman tinjau/);

  tulis(fe, "src/layar.js", "x\n");
  tulis(be, `${D}/kontrak.md`, "# Kontrak 2\n");
  assert.doesNotMatch(ketik(fe, "bangun"), /BERHASIL: /); // belum disetujui, jadi belum berlaku
  wajibBerhasil(setujui(be, 2));
  assert.match(ketik(fe, "setujui", `3 ${FITUR}`), /disetujui ulang setelah disalin/);
  assert.match(ketik(fe, "bangun"), /Yang berubah sejak salinan sebelumnya: gambaran\.md, kontrak\.md/);
  assert.equal(baca(fe, `${D}/kontrak.md`), "# Kontrak 2\n");
  assert.equal(g(fe, "status", "--porcelain"), "?? src/layar.js");
  tulis(fe, `${D}/kontrak.md`, "diubah di sini\n");
  assert.match(ketik(fe, "bangun"), /kontrak\.md berubah setelah disetujui/);
});

test("fitur terpisah milik project inti tidak terbawa ke pasangan", () => {
  const { be, fe } = pasangan();
  isiGerbang1(be);
  wajibBerhasil(setujui(be, 1));
  assert.match(ketik(fe, "bangun"), /hanya dikerjakan di backend/);
  assert.equal(fs.existsSync(path.join(fe, D)), false);
});

test("dokumen terbaru diambil di branch bernomor bila branch lamanya sudah digabung", () => {
  const { be, fe } = pasangan();
  siapDiInduk(be);
  ketik(fe, "bangun");
  g(fe, "push", "-q", "origin", `fitur/${FITUR}:main`);
  g(fe, "switch", "-q", "main");
  g(fe, "merge", "-q", `fitur/${FITUR}`);
  tulis(be, `${D}/kontrak.md`, "# Kontrak 2\n");
  wajibBerhasil(setujui(be, 2));
  g(fe, "branch", "-q", "-m", `fitur/${FITUR}`, "lama");
  g(fe, "branch", `fitur/${FITUR}`, "lama");
  const r = ketik(fe, "review");
  assert.equal(g(fe, "branch", "--show-current"), `fitur/${FITUR}-2`, r);
  assert.equal(baca(fe, `${D}/kontrak.md`), "# Kontrak 2\n");
});

test("folder dan peran cukup didaftarkan di project inti", () => {
  const be = repo();
  const fe = repo();
  tulis(be, ".claude/dev-kit.json", JSON.stringify({ ...PROFIL, repoTerkait: [{ nama: "aplikasi", peran: "frontend", jalur: path.relative(be, fe) }] }));
  assert.match(skrip(be, "kenalkan.mjs").stdout, /aplikasi: sekarang merujuk ke repo ini/);
  assert.match(skrip(be, "kenalkan.mjs").stdout, /aplikasi: sudah merujuk/);
  assert.equal(g(fe, "status", "--porcelain"), "");
  assert.match(skrip(fe, "kenalkan.mjs").stdout, /Project inti repo ini: contoh/);
  tulis(fe, ".claude/dev-kit.json", JSON.stringify({ ...PROFIL, nama: "aplikasi" }));
  siapDiInduk(be, RENCANA.replace("BE-1 | contoh", "FE-1 | aplikasi"));
  assert.match(ketik(fe, "bangun"), /disalin dari contoh[\s\S]*contoh \(project inti\)[\s\S]*PR yang dikerjakan: FE-1/);

  const lain = repo();
  tulis(lain, ".claude/dev-kit.json", JSON.stringify({ ...PROFIL, nama: "lain", repoTerkait: [{ nama: "aplikasi", jalur: path.relative(lain, fe) }] }));
  assert.match(skrip(lain, "kenalkan.mjs").stdout, /sudah punya project inti lain, yaitu contoh/);
  assert.equal(perintah('node "/x/scripts/sinkron.mjs" a'), "deny");
});

test("nomor gerbang boleh ditulis sesudah nama fitur", () => {
  const akar = repo();
  isiGerbang1(akar);
  assert.match(ketik(akar, "setujui", `${FITUR} 1`), /BERHASIL: Gerbang 1/);
  assert.match(ketik(akar, "setujui", `${FITUR} satu`), /Tulis nomor gerbang/);
});
