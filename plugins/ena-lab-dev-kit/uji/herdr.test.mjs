// Panel Herdr: pilihan, tidak mengubah apa pun bila tidak dipasang, dan kembali ke browser bila jendelanya tertutup.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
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
