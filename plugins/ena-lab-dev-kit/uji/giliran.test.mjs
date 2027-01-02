// Aturan memilih PR berikutnya saat satu repo boleh punya lebih dari satu worker.
import assert from "node:assert/strict";
import { test } from "node:test";
import { batasWorker, bolehBersamaan, pilihBerikut } from "../scripts/giliran.mjs";

test("batas bawaan satu, dan nilai yang salah tidak melonggarkannya", () => {
  for (const n of [undefined, 0, -1, "2", 1.5]) assert.equal(batasWorker({ koordinasi: { workerPerRepo: n } }), 1);
  assert.equal(batasWorker(null), 1);
  assert.equal(batasWorker({ koordinasi: { workerPerRepo: 2 } }), 2);
});

test("bersamaan hanya bila filenya diketahui, tidak bertemu, dan migrasinya tidak dua", () => {
  assert.equal(bolehBersamaan(["src/a.js"], ["src/b.js"]), true);
  assert.equal(bolehBersamaan(["src/a.js"], ["./src/a.js"]), false);
  assert.equal(bolehBersamaan(["src/"], ["src/b.js"]), false);
  assert.equal(bolehBersamaan(["src/a"], ["src/ab.js"]), true);
  for (const kabur of [undefined, [], ["-"], ["src/*.js"]]) assert.equal(bolehBersamaan(["src/a.js"], kabur), false);
  assert.equal(bolehBersamaan(["db/migrations/1.js"], ["db/migrations/2.js"]), false);
  assert.equal(bolehBersamaan(["db/migrations/1.js"], ["src/b.js"]), true);
});

test("yang disebut pengguna tidak disalip, dan temuan tidak menemani PR lain", () => {
  const berkas = new Map([["BE-1", ["a.js"]], ["BE-2", ["a.js"]], ["BE-3", ["c.js"]]]);
  const dasar = { fitur: "x", aktif: [["BE-1", {}]], batas: 2, berkas, semua: true, pilih: [] };
  const siap = [{ id: "T-0001", temuan: {} }, { id: "BE-2" }, { id: "BE-3" }];
  assert.equal(pilihBerikut({ ...dasar, siap }).id, "BE-3");
  assert.equal(pilihBerikut({ ...dasar, siap, batas: 1 }), null);
  assert.equal(pilihBerikut({ ...dasar, siap, pilih: ["T-0001"] }), null);
  assert.equal(pilihBerikut({ ...dasar, siap, pilih: ["T-0001"], aktif: [] }).id, "T-0001");
  assert.equal(pilihBerikut({ ...dasar, siap, semua: false }), null);
});
