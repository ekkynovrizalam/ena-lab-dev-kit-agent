// Pembuatan PR untuk pekerjaan worker, dengan pengganti perintah gh.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { buatPr } from "../scripts/buat-pr.mjs";
import { isiPrTemuan } from "../scripts/siapkan-pr.mjs";
import { daftarPr, repo, sepertiGithub, tulis } from "./bantu.mjs";

const GAGAL = path.join(process.env.GH_TIRUAN, "gagal.txt");
const isi = (branch, lain = {}) => ({ branch, tujuan: "main", judul: "fix(tugas): x", deskripsi: "Isi", ...lain });
const akar = repo({ remote: true });

test("PR hanya dibuat di GitHub, dan yang sudah ada dipakai lagi", () => {
  assert.equal(buatPr(akar, isi("fix/a")), null);
  sepertiGithub(akar, "be");
  const { url } = buatPr(akar, isi("fix/a"));
  assert.equal(url, "https://github.com/contoh/be/pull/1");
  assert.equal(buatPr(akar, isi("fix/a")).url, url);
  assert.equal(daftarPr().length, 1);
  assert.equal(daftarPr()[0].isDraft, false);
});

test("repo tanpa fitur draf tetap mendapat PR, dan kegagalan dijelaskan", () => {
  tulis(process.env.GH_TIRUAN, "gagal.txt", "Draft pull requests are not supported in this repository.");
  assert.match(buatPr(akar, isi("feat/b", { draf: true })).url, /pull\/2$/);
  fs.writeFileSync(GAGAL, "To get started with GitHub CLI, please run: gh auth login");
  assert.match(buatPr(akar, isi("feat/c")).gagal, /gh belum login/);
  fs.rmSync(GAGAL);
  const asli = process.env.DEV_KIT_GH;
  process.env.DEV_KIT_GH = path.join(akar, "tidak-ada");
  assert.match(buatPr(akar, isi("feat/c")).gagal, /belum terpasang/);
  process.env.DEV_KIT_GH = asli;
});

test("isi PR temuan memakai judul dan nomornya saja", () => {
  const { judul, deskripsi } = isiPrTemuan({ fitur: "tugas", t: { id: "T-ab12", judul: "Akses belum dibatasi", ringkasan: "RAHASIA" }, hasil: "docs/temuan/t-ab12" });
  assert.equal(judul, "fix(tugas): akses belum dibatasi (T-ab12)");
  assert.doesNotMatch(deskripsi, /RAHASIA/);
});
