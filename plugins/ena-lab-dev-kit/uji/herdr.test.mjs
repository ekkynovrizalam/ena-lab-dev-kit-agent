// Panel Herdr: pilihan, tidak mengubah apa pun bila tidak dipasang, dan kembali ke browser bila jendelanya tertutup.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { uraikan } from "../scripts/pemakaian.mjs";
import { FITUR, SKRIP, baca, isiGerbang1, isiGerbang2, perintah, repo, setujui, skrip, tulis, wajibBerhasil } from "./bantu.mjs";

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const program = (folder, nama, isi) => {
  tulis(folder, nama, `#!${process.execPath}\n${isi}`);
  fs.chmodSync(path.join(folder, nama), 0o755);
  return path.join(folder, nama);
};
// Meniru herdr-app: jendela terbuka selama file "buka" ada, dan setiap perintah dicatat.
function siapkan() {
  const ruang = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-herdr-"));
  const rumah = path.join(ruang, "rumah");
  fs.mkdirSync(rumah);
  tulis(ruang, "buka", "");
  const herdr = program(ruang, "herdr", `const fs=require("fs");const [a,b,c]=process.argv.slice(2);const R=${JSON.stringify(ruang)};
if(!fs.existsSync(R+"/buka"))process.exit(1);
const tab=fs.existsSync(R+"/tab")?[{id:"tb1",name:fs.readFileSync(R+"/tab","utf8")}]:[];
if(a==="ls")console.log(JSON.stringify({spaces:[{id:"s1",tabs:tab}]}));
else if(a==="status")console.log(JSON.stringify({layout:"susunan-saya"}));
else{fs.appendFileSync(R+"/perintah.txt",b+" "+c+"\\n");if(b==="tab.new")fs.writeFileSync(R+"/tab",JSON.parse(c).name);}`);
  Object.assign(process.env, { HERDR_APP_HOME: rumah, DEV_KIT_HERDR: herdr, DEV_KIT_TANPA_BROWSER: "1", DEV_KIT_TANPA_LATAR: "1", DEV_KIT_CHROME: path.join(ruang, "tidak-ada") });
  return { ruang, rumah };
}

test("panel dipasang hanya dengan perintah, dipakai pantau dan lihat, dan bisa dilepas", () => {
  const { ruang, rumah } = siapkan();
  const akar = repo();
  isiGerbang1(akar);
  wajibBerhasil(setujui(akar, 1));
  assert.doesNotMatch(skrip(akar, "pantau.mjs", "--buka").stdout, /Herdr/);
  assert.deepEqual(fs.readdirSync(rumah), []);
  process.env.HC_TERMINAL_ID = "t1";
  assert.match(skrip(akar, "pantau.mjs").stdout, /panelnya belum dipasang[\s\S]*ena-lab-dev-kit:herdr/);
  delete process.env.HC_TERMINAL_ID;

  wajibBerhasil(skrip(akar, "herdr.mjs"));
  assert.ok(fs.existsSync(path.join(rumah, "mods/ena-dev-kit/main.js")));
  assert.match(baca(ruang, "perintah.txt"), /^layout\.switch \{"name":"ena-dev-kit"\}\n$/);
  // Setiap bagian yang disebut susunan harus ada di panelnya, dan warnanya ikut terpasang.
  const susunan = baca(rumah, "layouts/ena-dev-kit.json");
  const bagian = baca(rumah, "mods/ena-dev-kit/main.js").match(/const BAGIAN = .*/)[0];
  for (const [, part] of susunan.matchAll(/"mod": "ena-dev-kit", "props": \{ "part": "(\w+)"/g)) assert.match(bagian, new RegExp(`\\b${part}:`));
  assert.ok(JSON.parse(baca(rumah, "themes/ena-dev-kit.json")).ansi.length === 16);
  const [proyek] = JSON.parse(baca(rumah, "ena-dev-kit/proyek.json"));
  const data = path.join(rumah, "ena-dev-kit", proyek);
  assert.equal(JSON.parse(baca(data, "papan.json")).kartu[0].fitur, FITUR);

  assert.match(skrip(akar, "lihat.mjs", FITUR, "--buka").stdout, /Dibuka di panel Herdr/);
  assert.equal(JSON.parse(baca(data, "tampil.json")).bagian, "dokumen");
  assert.doesNotMatch(baca(ruang, "perintah.txt"), /tab\.new/);
  const file = JSON.parse(baca(data, "daftar.json"))[0].file;
  const dokumen = JSON.parse(baca(data, `dokumen/${file}`));
  assert.match(dokumen.salah, /lihat di browser/);
  assert.match(dokumen.dokumen.find((d) => d.judul === "Analisis").bagian[0].md, /hanya bisa dilihat di browser/);

  fs.rmSync(path.join(ruang, "buka"));
  assert.doesNotMatch(skrip(akar, "pantau.mjs", "--buka").stdout, /Dibuka di panel/);
  tulis(ruang, "buka", "");
  assert.match(skrip(akar, "herdr.mjs", "lepas").stdout, /dilepas dari Herdr/);
  assert.equal(fs.existsSync(data), false);
  assert.equal(fs.existsSync(path.join(rumah, "layouts/ena-dev-kit.json")), false);
  assert.match(baca(ruang, "perintah.txt"), /layout\.switch \{"name":"susunan-saya"\}\n$/);
});

test("Herdr yang belum ada dijelaskan, dan agent tidak boleh memasang panelnya", () => {
  const { rumah } = siapkan();
  fs.rmdirSync(rumah);
  const akar = repo();
  assert.match(skrip(akar, "herdr.mjs").stdout, /belum pernah dibuka di komputer ini/);
  assert.equal(perintah('node "/p/scripts/herdr.mjs"', akar), "deny");
});

const chrome = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((f) => fs.existsSync(f));
test("diagram dan mockup dipotret menjadi gambar", { skip: !chrome && "Chrome tidak ada" }, () => {
  const { rumah } = siapkan();
  process.env.DEV_KIT_CHROME = chrome;
  const akar = repo();
  isiGerbang1(akar);
  tulis(akar, `docs/fitur/${FITUR}/mockup/01-daftar.html`, `<title>Daftar</title><p>Isi</p><img src="data:image/png;base64,${PNG}">`);
  wajibBerhasil(skrip(akar, "herdr.mjs"));
  wajibBerhasil(skrip(akar, "lihat.mjs", FITUR, "--herdr"));
  const data = path.join(rumah, "ena-dev-kit", JSON.parse(baca(rumah, "ena-dev-kit/proyek.json"))[0]);
  const isi = JSON.parse(baca(data, `dokumen/${JSON.parse(baca(data, "daftar.json"))[0].file}`));
  assert.equal(isi.salah, null);
  assert.equal(isi.gambar[0].judul, "Mockup: Daftar");
  const gambar = [...isi.gambar, ...isi.dokumen.flatMap((d) => d.bagian)].filter((b) => b.gambar);
  assert.equal(gambar.length, 3);
  for (const g of gambar) assert.equal(fs.readFileSync(path.join(data, "gambar", g.gambar)).subarray(1, 4).toString(), "PNG");
});

test("pemakaian Claude: hanya sesi dan mingguan, termasuk saat barisnya diberi keterangan promo", () => {
  const kini = new Date(2026, 11, 31, 20, 0), waktu = (...w) => new Date(...w).toISOString();
  const biasa = uraikan("Current session: 14% used · resets 9:10pm (Asia/Jakarta)\nCurrent week (all models): 19.5% used · resets Jan 5, 2027 at 5pm (Asia/Jakarta)\nCurrent week (Fable): 0% used · resets Jan 5, 2027 at 5pm\n25% of your usage came from subagents\n", kini);
  const harap = [{ nama: "sesi", persen: 14, reset: waktu(2026, 11, 31, 21, 10) }, { nama: "minggu", persen: 19.5, reset: waktu(2027, 0, 5, 17) }];
  assert.deepEqual(biasa, harap);
  for (const teks of [
    "Current session (2x): 14% used · resets 9:10pm\nCurrent week (all models, up to 2x): 19.5% used · resets Tuesday 5:00 PM\nCurrent week (Fable): 0% used",
    "\x1b[1mCurrent session\x1b[0m · 2x limits\n  14% used\n  Resets at 9:10 PM\n\nCurrent week (all models) · Up to 2x\n  19.5% used\n  Resets Jan 5 at 5pm\n\nCurrent week (Sonnet only)\n  3% used",
  ]) assert.deepEqual(uraikan(teks, kini), harap);
  assert.deepEqual(uraikan("Current week (Fable): 0% used"), []);
  assert.deepEqual(uraikan("Current session: 0% used", kini), [{ nama: "sesi", persen: 0, reset: null }]);
  // Akun yang membayar per token tidak punya batas paket.
  assert.deepEqual(uraikan("Estimated cost: $0.0000\nUsage: 0 input"), []);
});

test("project contoh yang kecil siap dipakai, satu PR per repo", () => {
  const tujuan = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "devkit-contoh-")), "coba");
  const r = spawnSync(process.execPath, [path.join(import.meta.dirname, "../../../contoh/siapkan.mjs"), tujuan], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.match(skrip(path.join(tujuan, "be-contoh"), "cek-urutan.mjs", "ringkasan-alat").stdout, /BE-1/);
});

test("nama Koordinator hanya untuk terminal yang perannya aktif, dan kartu membawa tombolnya", () => {
  const { rumah } = siapkan();
  const akar = repo();
  isiGerbang1(akar);
  wajibBerhasil(setujui(akar, 1));
  isiGerbang2(akar);
  wajibBerhasil(setujui(akar, 2));
  wajibBerhasil(skrip(akar, "herdr.mjs"));
  const koordinator = () => JSON.parse(baca(rumah, "ena-dev-kit/koordinator.json"));
  const kirim = (nama, isi, terminal) => spawnSync("node", [path.join(SKRIP, nama)], { cwd: akar, encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: "", HC_TERMINAL_ID: terminal }, input: JSON.stringify({ cwd: akar, ...isi }) });
  const kejadian = (hook_event_name, session_id, terminal) => kirim("rekam.mjs", { hook_event_name, session_id, prompt: "halo" }, terminal);
  assert.equal(koordinator().terminal, null);
  kejadian("UserPromptSubmit", "biasa", "t9");
  assert.equal(koordinator().terminal, null);
  kirim("jalankan-perintah.mjs", { command_name: "ena-lab-dev-kit:koordinasi", command_args: "", session_id: "inti" }, "t1");
  assert.equal(koordinator().terminal, "t1");
  assert.equal(koordinator().path, process.env.PATH);
  kejadian("SessionEnd", "biasa", "t9");
  assert.equal(koordinator().terminal, "t1");
  kejadian("SessionEnd", "inti", "t1");
  assert.equal(koordinator().terminal, null);
  // Setelah Claude dibuka ulang, perannya kembali tanpa menunggu pengguna mengetik.
  kejadian("SessionStart", "biasa", "t9");
  assert.equal(koordinator().terminal, null);
  kejadian("SessionStart", "inti", "t1");
  assert.equal(koordinator().terminal, "t1");
  // Percakapan koordinator yang dibuka lagi di terminal lain tetap dikenali.
  kejadian("UserPromptSubmit", "inti", "t2");
  assert.equal(koordinator().terminal, "t2");
  // Memasang ulang panel tidak menghapusnya.
  wajibBerhasil(skrip(akar, "herdr.mjs"));
  assert.equal(koordinator().terminal, "t2");

  const kartu = () => JSON.parse(baca(rumah, `ena-dev-kit/${JSON.parse(baca(rumah, "ena-dev-kit/proyek.json"))[0]}/papan.json`)).kartu.find((k) => k.id === "BE-1");
  assert.deepEqual([kartu().aksi, kartu().buka], [["kerjakan"], null]);
  wajibBerhasil(skrip(akar, "cek-urutan.mjs", FITUR));
  wajibBerhasil(skrip(akar, "pantau.mjs"));
  assert.deepEqual([kartu().aksi, kartu().buka], [["lanjutkan", "serahkan"], akar]);
  assert.match(skrip(akar, "koordinasi.mjs", "serahkan", FITUR, "BE-1").stdout, /DITOLAK: BE-1 sudah dimulai[\s\S]*folder utama/);
  assert.equal(koordinator().terminal, "t2");
});

test("worker tanpa sesi hanya membuka rinciannya, tanpa menampilkan terminal koordinator sebagai miliknya", async () => {
  const ruang = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-panel-"));
  tulis(ruang, "package.json", '{"type":"module"}');
  tulis(ruang, "node_modules/herdr/package.json", '{"type":"module","main":"i.js"}');
  tulis(ruang, "node_modules/herdr/i.js", `export const jendela = { tampil: "inti", bagi: {}, perintah: [] };
const tab = (id, name) => ({ id, name, named: true, active: jendela.tampil === id });
export const spaces = () => [{ id: "s1", active: true, name: "r", tabs: [tab("inti", "Koordinator"), tab("lain", "Terminal"), ...(jendela.hidup ? [tab("w2", "T-2222 f")] : [])] }];
export const panes = () => [{ tab: "inti", terminal: "t1", cwd: "/r", program: { key: "claude" } }, { tab: "lain", terminal: "t2", cwd: "/x", program: { shell: true } }];
export const run = (nama, isi) => { jendela.perintah.push(nama); if (nama === "tab.select") jendela.tampil = isi.id; };
export const shared = (k) => jendela.bagi[k]; export const setShared = (k, v) => { jendela.bagi[k] = v; };
export const readTextFile = async (f) => f.endsWith("/koordinator.json") ? '{"terminal":"t1","folder":"/r"}' : null;
export const appHome = () => "/rumah", checking = () => false, closeOverlay = () => {}, exec = async () => ({}), notify = () => {}, props = () => null, watchFolder = async () => {};
`);
  fs.copyFileSync(path.join(SKRIP, "../herdr/ena-dev-kit/data.js"), path.join(ruang, "data.js"));
  const { jendela } = await import(pathToFileURL(path.join(ruang, "node_modules/herdr/i.js")));
  const d = await import(pathToFileURL(path.join(ruang, "data.js")));
  await d.bacaSemua();
  // Folder worker sama dengan folder koordinator, dan itu pun tidak membuatnya dianggap satu sesi.
  const beres = { id: "T-1111", fitur: "f", folder: "/r", keadaan: "siap-manusia", idLatar: null }, jalan = { id: "T-2222", fitur: "f", folder: "/w", keadaan: "jalan", idLatar: "a1" };
  const proyek = [{ kunci: "p", perlu: [], worker: [beres, jalan] }], lihat = () => { const { w, sesi } = d.sedangDilihat(proyek); return [w?.id ?? null, sesi]; };
  jendela.tampil = "lain";
  await d.bukaWorker(proyek[0], beres);
  assert.equal(jendela.tampil, "lain");
  assert.deepEqual(jendela.perintah, ["layout.select", "layout.show"]);
  assert.deepEqual(lihat(), ["T-1111", false]);
  d.bukaKoordinator(proyek[0]);
  assert.equal(jendela.tampil, "inti");
  assert.deepEqual(lihat(), [null, false]);
  jendela.hidup = true;
  jendela.tampil = "w2";
  assert.deepEqual(lihat(), ["T-2222", true]);
});

test("tab Riwayat: dokumen dasar untuk worker, permintaan awal untuk wawancara, dan arahan bila ada", async () => {
  const ruang = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-riwayat-"));
  tulis(ruang, "package.json", '{"type":"module"}');
  fs.cpSync(path.join(SKRIP, "../herdr/ena-dev-kit"), path.join(ruang, "panel"), { recursive: true });
  // Setiap komponen menerima sembarang gaya dan hanya mengingat tulisan di dalamnya.
  const tiruan = `export function el() { const isi = []; const x = new Proxy({}, { get: (_, k) => k === "teks" ? () => isi.flatMap((i) => i?.teks ? i.teks() : [String(i)]) : k === "child" ? (i) => { isi.push(i); return x; } : k === "children" ? (d) => { isi.push(...d); return x; } : k === "when" ? (c, f) => (c ? f(x) : x) : (...a) => x }); return x; }
`;
  const modul = (nama, isi) => { tulis(ruang, `node_modules/${nama}/package.json`, '{"type":"module","main":"i.js"}'); tulis(ruang, `node_modules/${nama}/i.js`, tiruan + isi); };
  modul("gpui-kit", "export class View {} export const div = el, svg = el, image = el, canvas = el, img = el, PathBuilder = { stroke: el, fill: el }; globalThis.window = { paint_path: el };");
  modul("gpui-base", "export const h_flex = el, v_flex = el, InputState = {}, Input = el, TextView = { markdown: el };");
  const asal = fs.readdirSync(path.join(ruang, "panel")).filter((f) => f.endsWith(".js")).map((f) => baca(ruang, `panel/${f}`)).join("\n");
  const nama = new Set([...asal.matchAll(/import \{([^}]*)\} from "herdr"/g)].flatMap((m) => m[1].split(",").map((n) => n.trim()).filter(Boolean)));
  modul("herdr", [...nama].map((n) => `export const ${n} = () => ({});`).join("\n"));
  const { default: Board } = await import(pathToFileURL(path.join(ruang, "panel/board.js")));
  const b = Object.assign(new Board(), { bab: "riwayat", isian: new Map() });
  const teks = (w, riwayat = []) => b.satu({ kartu: [], perlu: [], riwayat }, w).flatMap((x) => x.teks()).join("\n");
  const T1 = { id: "T-1111", fitur: "f", isi: "Celah", keadaan: "jalan", folder: "/w", minta: { disebut: true, oleh: "Dewi", arahan: "Batasi ke pemilik", dasar: { dokumen: [{ nama: "docs/temuan/T-1111.md", ket: "catatan temuan" }], ringkasan: "Tingkat rendah" } } };
  const hasil = teks(T1, [{ pada: "2027-01-02T05:00:00Z", fitur: "f", pr: "T-1111", teks: "Langkah 1 mulai: Uji" }, { pada: "2027-01-02T04:00:00Z", fitur: "f", pr: "T-1111", teks: "Diserahkan ke worker" }, { pada: "2027-01-02T04:00:00Z", fitur: "f", pr: "FE-9", teks: "milik worker lain" }]);
  assert.match(hasil, /Dasar kerjanya[\s\S]*docs\/temuan\/T-1111\.md[\s\S]*Tingkat rendah[\s\S]*Arahan tambahan\nBatasi ke pemilik[\s\S]*Perjalanan\n2[\s\S]*Langkah\nLangkah 1 mulai[\s\S]*Diminta\nDiserahkan/);
  assert.doesNotMatch(hasil, /worker lain|Diminta di awal|Buka dokumen/);
  const pr = teks({ ...T1, id: "FE-1", minta: { disebut: false, arahan: null, dasar: { dokumen: [{ nama: "docs/fitur/f/rencana.md", ket: "bagian FE-1" }], ringkasan: null } } });
  assert.match(pr, /seluruh fitur f diserahkan[\s\S]*bagian FE-1[\s\S]*Buka dokumen[\s\S]*Belum ada kejadian/);
  assert.doesNotMatch(pr, /Arahan tambahan/);
  assert.match(teks({ id: "Wawancara", wawancara: true, fitur: "f", keadaan: "menunggu", isi: "Tahap rencana", minta: { disebut: true, arahan: "Hanya dosen" } }), /Diminta di awal\nSusun kebutuhan[\s\S]*Hanya dosen/);
});
