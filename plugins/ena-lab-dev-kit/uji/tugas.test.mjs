// Pengelompokan kartu papan menjadi tugas utama dan subtugasnya.
import assert from "node:assert/strict";
import { test } from "node:test";
import { susunTugas, tingkatTemuan } from "../scripts/tugas.mjs";

const k = (fitur, id, kolom, lain = {}) => ({ fitur, id, kolom, repo: "be", isi: "x", status: "s", langkah: [], aksi: [], ...lain });
const t = (fitur, id, kolom, jenis, sifat = "catatan", ditemukan = "2026-12-01") => k(fitur, id, kolom, { jenis, sifat, ditemukan, tingkat: tingkatTemuan({ jenis, sifat }) });
const nama = (d) => d.map((x) => x.fitur);

test("satu fitur menjadi satu tugas utama, dan temuannya diurutkan menurut kepentingannya", () => {
  const [x, ...lain] = susunTugas([
    k("menu", "Rencana", "selesai"), k("menu", "BE-1", "selesai"), k("menu", "FE-1", "antre", { repo: "fe", aksi: ["kerjakan"] }),
    t("menu", "T-0001", "antre", "tampilan"), t("menu", "T-0002", "antre", "keamanan"), t("menu", "T-0003", "antre", "kebenaran"),
    t("menu", "T-0004", "antre", "tampilan", "wajib"), t("menu", "T-0005", "selesai", "keamanan"), t("menu", "T-0006", "antre", "keamanan", "catatan", "2026-11-01"),
  ]);
  assert.equal(lain.length, 0);
  assert.deepEqual(x.temuan, ["T-0004", "T-0006", "T-0002", "T-0003", "T-0001"]);
  assert.deepEqual([x.pr, x.prSelesai, x.temuanSelesai, x.wajib, x.keamanan, x.repo, x.tahap, x.kelompok], [["BE-1", "FE-1"], 1, ["T-0005"], 1, 2, ["be", "fe"], "kerjakan", "aktif"]);
  assert.match(x.berikut, /Kerjakan T-0004, wajib/);
});

test("urutan tugas: menunggu pengguna, terputus, berjalan, lalu yang belum jalan", () => {
  const kartu = [
    k("selesai-bersih", "Fitur", "selesai"), k("sisa", "Fitur", "selesai"), t("sisa", "T-0001", "antre", "keamanan"),
    k("baru", "Fitur", "proses", { tahap: "kebutuhan" }), k("jalan", "BE-1", "proses"), k("putus", "BE-1", "proses", { terputus: true }), k("tanya", "BE-1", "proses"),
  ];
  const d = susunTugas(kartu, { perlu: [{ fitur: "tanya", pr: "BE-1", judul: "Pertanyaan" }], worker: [] });
  assert.deepEqual(nama(d), ["tanya", "putus", "jalan", "baru", "sisa", "selesai-bersih"]);
  assert.deepEqual(d.map((x) => x.kelompok), ["aktif", "aktif", "aktif", "aktif", "sisa", "selesai"]);
  assert.equal(d[0].berikut, "Pertanyaan (BE-1)");
});

test("temuan yang sedang dikerjakan mengembalikan fitur selesai ke daftar berjalan", () => {
  const [x] = susunTugas([k("lama", "Fitur", "selesai"), t("lama", "T-0001", "proses", "kebenaran")]);
  assert.deepEqual([x.kelompok, x.keadaan], ["aktif", "jalan"]);
});

test("rencana yang disetujui tanpa PR belum dianggap selesai, dan temuan tanpa fitur tetap tampil", () => {
  assert.equal(susunTugas([k("menu", "Rencana", "selesai")])[0].kelompok, "aktif");
  const [x] = susunTugas([t("-", "T-0001", "antre", "keamanan")]);
  assert.deepEqual([x.fitur, x.kelompok, x.temuan], ["-", "sisa", ["T-0001"]]);
});
