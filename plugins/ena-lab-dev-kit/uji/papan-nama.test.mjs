// Papan tetap benar bila repo pasangan memakai nama lain, setelah fitur digabung, dan saat terminal lain dibuka.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { dokumenGerbang, sidikFile, statusGerbang } from "../scripts/lib.mjs";
import { susunPapan } from "../scripts/papan.mjs";
import { semuaTemuan } from "../scripts/temuan.mjs";
import { FITUR, PROFIL, RENCANA, SKRIP, baca, g, isiGerbang1, pasangan, repo, setujui, skrip, tulis, wajibBerhasil } from "./bantu.mjs";

const papan = (akar) => susunPapan(akar, JSON.parse(baca(akar, ".claude/dev-kit.json")));

test("fitur dan temuan yang memakai nama repo sendiri tampil per PR, dari repo mana pun", () => {
  const { be, fe } = pasangan();
  // Project inti menyebutnya "frontend", sedangkan profil dan dokumennya sendiri "aplikasi_fe".
  tulis(fe, ".claude/dev-kit.json", JSON.stringify({ ...JSON.parse(baca(fe, ".claude/dev-kit.json")), nama: "aplikasi_fe" }));
  tulis(fe, `docs/fitur/${FITUR}/rencana.md`, RENCANA.replace("| BE-1 | contoh |", "| FE-1 | aplikasi_fe |"));
  const temuan = (status) => tulis(fe, "docs/temuan/T-00aa.md", `---\nid: T-00aa\njudul: Teks terpotong\njenis: layar\nsifat: catat\nasal: branch-utama\nfitur: ${FITUR}\npr: FE-1\nrepo: aplikasi_fe\nbranch: main\nditemukan: 2026-12-01T00:00:00.000Z\ndiperbarui: 2026-12-01T00:00:00.000Z\nstatus: ${status}\n---\n\nIsi\n`);
  temuan("terbuka");
  g(fe, "add", "-A");
  g(fe, "commit", "-qm", "dokumen");
  for (const akar of [be, fe]) {
    const { kartu } = papan(akar);
    assert.deepEqual(kartu.filter((k) => k.fitur === FITUR).map((k) => [k.id, k.repo]), [["Rencana", "frontend"], ["FE-1", "frontend"], ["T-00aa", "frontend"]]);
    assert.deepEqual(kartu.at(-1).aksi, ["kerjakan"]);
  }
  temuan("selesai");
  assert.equal(semuaTemuan(be, JSON.parse(baca(be, ".claude/dev-kit.json"))).daftar[0].beres, false);
  g(fe, "commit", "-qam", "perbaikan digabung");
  assert.equal(papan(be).kartu.at(-1).kolom, "selesai");
});

test("fitur yang sudah digabung tetap selesai walaupun kode di branch utama berubah lagi", () => {
  const akar = repo(), D = `docs/fitur/${FITUR}`;
  isiGerbang1(akar);
  tulis(akar, `${D}/rencana.md`, "# Rencana lama tanpa tabel PR\n");
  for (const nama of ["hasil-uji.md", "hasil-review.md"]) tulis(akar, `${D}/${nama}`, "# Hasil\n");
  const kode = g(akar, "rev-parse", "HEAD");
  const catatan = (n) => ({ oleh: "Dewi", pada: `2026-12-0${n}T00:00:00.000Z`, dokumen: Object.fromEntries(dokumenGerbang(akar, FITUR, n).map((x) => [x, sidikFile(path.join(akar, D, x))])), ...(n === 3 ? { kode } : {}) });
  tulis(akar, `${D}/persetujuan.json`, JSON.stringify({ gerbang: { 1: catatan(1), 2: catatan(2), 3: catatan(3) } }));
  const simpan = (pesan) => { g(akar, "add", "-A"); g(akar, "commit", "-qm", pesan); };
  simpan("digabung");
  assert.equal(papan(akar).kartu[0].status, "Selesai, sudah digabung");
  tulis(akar, "src/fitur-lain.js", "2\n");
  simpan("fitur lain");
  assert.match(statusGerbang(akar, FITUR, 3).alasan, /kode berubah: src\/fitur-lain\.js/);
  assert.deepEqual([papan(akar).kartu[0].kolom, papan(akar).kartu[0].aksi], ["selesai", []]);
  // Dikerjakan lagi di branch-nya sendiri, jadi gerbangnya kembali terbuka.
  g(akar, "switch", "-qc", `feat/${FITUR}`);
  assert.equal(papan(akar).kartu[0].kolom, "proses");
});

test("catatan tanpa dokumen tidak menjadi kartu kedua, di repo mana pun dokumennya", () => {
  for (const diInti of [true, false]) {
    const { be, fe } = pasangan(), [isi, kosong] = diInti ? [be, fe] : [fe, be];
    isiGerbang1(isi);
    tulis(kosong, ".git/dev-kit/kemajuan.json", JSON.stringify({ [FITUR]: { "-": { tahap: "uji", langkah: [] } } }));
    assert.deepEqual(papan(be).kartu.map((k) => [k.repo, k.id]), [[diInti ? "contoh" : "frontend", "Fitur"]]);
  }
});

test("penyegaran berkala membaca merge dari server tanpa menjalankan worker", () => {
  const akar = repo({ remote: true });
  const salinan = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-rekan-"));
  g(salinan, "clone", "-q", g(akar, "remote", "get-url", "origin"), ".");
  g(salinan, "-c", "user.name=R", "-c", "user.email=r@contoh.test", "commit", "-q", "--allow-empty", "-m", "digabung di GitHub");
  g(salinan, "push", "-q", "origin", "HEAD:main");
  wajibBerhasil(skrip(akar, "segarkan.mjs"));
  assert.equal(g(akar, "rev-parse", "origin/main"), g(salinan, "rev-parse", "HEAD"));
  assert.ok(fs.existsSync(path.join(akar, ".git/dev-kit/pantau.html")));
  assert.doesNotMatch(fs.readFileSync(path.join(SKRIP, "segarkan.mjs"), "utf8"), /putar\(/);
});

test("panel: Koordinator dikenali setelah dibuka ulang, dan worker lama tidak tampil di terminal lain", async () => {
  const ruang = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-panel-"));
  tulis(ruang, "package.json", '{"type":"module"}');
  tulis(ruang, "node_modules/herdr/package.json", '{"type":"module","main":"index.js"}');
  tulis(ruang, "node_modules/herdr/index.js", `const L = globalThis.layarTiruan = { panes: [], tab: [], bersama: {}, file: {}, skrip: [], run: [] };
export const appHome = () => "/r", checking = () => false, exec = async (...a) => { L.skrip.push(JSON.stringify(a)); return { code: 0, stdout: "", stderr: "" }; }, notify = () => {}, run = (...a) => { L.run.push(a); }, closeOverlay = () => {}, props = () => null, watchFolder = async () => {};
export const panes = () => L.panes, spaces = () => [{ id: "s", name: "s", active: true, tabs: L.tab }];
export const readTextFile = async (f) => L.file[f] ?? null, shared = (k) => L.bersama[k], setShared = (k, v) => { L.bersama[k] = v; };`);
  fs.copyFileSync(path.join(SKRIP, "../herdr/ena-dev-kit/data.js"), path.join(ruang, "data.js"));
  const data = await import(pathToFileURL(path.join(ruang, "data.js")).href);
  const L = globalThis.layarTiruan, claude = { key: "claude" };
  const w = { id: "T-523c", fitur: FITUR, keadaan: "selesai", idLatar: null, folder: "/be-2" }, p = { kunci: "p", perlu: [], worker: [w], kartu: [] };
  L.file["/r/ena-dev-kit/koordinator.json"] = JSON.stringify({ terminal: null, folder: "/be" });
  await data.bacaSemua();
  L.tab = [{ id: "a", name: "Koordinator", named: true, active: false }, { id: "b", name: "redesign", named: true, active: true }];
  L.panes = [{ tab: "a", terminal: "t9", cwd: "/be", program: claude }, { tab: "b", terminal: "t8", cwd: "/fe", program: claude }];
  assert.equal(data.tabKoordinator()?.id, "a");
  L.tab[0].name = "Om Koor";
  assert.equal(data.tabKoordinator()?.id, "a");
  data.pilih(p, w);
  // Rinciannya tampil di tempat worker itu diklik, tanpa mengaku memiliki terminalnya, dan hilang setelah pindah terminal.
  assert.deepEqual([data.sedangDilihat([p]).w, data.sedangDilihat([p]).sesi], [w, false]);
  [L.tab[0].active, L.tab[1].active] = [true, false];
  assert.equal(data.sedangDilihat([p]).w, null);
  // Mengklik wawancara yang ditutup hanya membuka rinciannya. Sesinya baru dihidupkan oleh tombol Lanjutkan.
  const tutup = { id: "Wawancara", wawancara: true, fitur: FITUR, keadaan: "ditutup", idLatar: null, folder: "/be" }, q = { ...p, pusat: "/be", node: "node", skrip: "/s", worker: [tutup] };
  assert.equal(data.bisaDilanjutkan(tutup), true);
  L.file["/r/ena-dev-kit/p/papan.json"] = JSON.stringify({ worker: [{ ...tutup, keadaan: "menyiapkan", idLatar: "abcd1234" }] });
  await data.bukaWorker(q, tutup);
  assert.deepEqual([L.skrip.length, L.run.some(([n]) => n === "tab.new"), L.run.at(-1)[0]], [0, false, "layout.show"]);
  await data.bukaWorker(q, tutup, { lanjut: true });
  assert.match(L.skrip.join(), /wawancara\.mjs/);
  assert.ok(L.run.some(([n, x]) => n === "tab.new" && x.argv.includes("abcd1234")));
  // Claude biasa di folder yang sama tetap tidak dianggap koordinator.
  L.tab[0].name = "Catatan";
  assert.equal(data.tabKoordinator(), null);
});
