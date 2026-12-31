// Beberapa PR dikerjakan bersamaan di folder kerja terpisah.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { FITUR, SKRIP, URUTAN, baca, g, hook, isiGerbang1, pasangan, repo, setujui, siapDiInduk, skrip, tulis, wajibBerhasil } from "./bantu.mjs";

const D = `docs/fitur/${FITUR}`;
const KUMPUL = `feat/${FITUR}`;
const mulai = (akar, ...pr) => skrip(akar, "cek-urutan.mjs", FITUR, ...pr);
const paralel = (akar, ...arg) => skrip(akar, "paralel.mjs", ...arg);
const cabang = (akar) => g(akar, "branch", "--show-current");
const bersamaan = (akar, ...arg) => new Promise((selesai) => {
  let keluar = "";
  const anak = spawn("node", [path.join(SKRIP, "paralel.mjs"), ...arg], { cwd: akar });
  anak.stdout.on("data", (d) => { keluar += d; });
  anak.on("close", () => selesai(keluar));
});

function siapkan(tabel, awal = "") {
  const akar = repo({ remote: true });
  tulis(akar, ".gitignore", ".env\n");
  g(akar, "add", ".gitignore");
  g(akar, "commit", "-qm", "chore(repo): abaikan env");
  g(akar, "push", "-q", "origin", "main");
  tulis(akar, ".env", "RAHASIA=1\n");
  isiGerbang1(akar);
  wajibBerhasil(setujui(akar, 1));
  tulis(akar, `${D}/rencana.md`, `# Rencana\n\n${awal}${URUTAN}${tabel}`);
  wajibBerhasil(setujui(akar, 2));
  return akar;
}
const TIGA = "| BE-1 | contoh | Satu | KP-1 | - | - | - |\n| BE-2 | contoh | Dua | KP-2 | - | - | - |\n| BE-3 | contoh | Tiga | KP-3 | BE-1 | - | - |\n";

function kerjakan(akar, id, file, isi) {
  tulis(akar, file, isi);
  g(akar, "add", "src");
  g(akar, "commit", "-qm", "feat(tugas): kode");
  for (const n of ["hasil-uji.md", "hasil-review.md"]) tulis(akar, `${D}/pr/${id}/${n}`, `${id}\n`);
}
function gabungDiServer(akar, dari) {
  g(akar, "push", "-q", "origin", dari);
  const rekan = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-rekan-"));
  g(rekan, "clone", "-q", "-b", KUMPUL, g(akar, "remote", "get-url", "origin"), ".");
  for (const [k, v] of [["user.name", "Rekan"], ["user.email", "r@contoh.test"], ["commit.gpgsign", "false"]]) g(rekan, "config", k, v);
  g(rekan, "merge", "-q", "--squash", `origin/${dari}`);
  g(rekan, "commit", "-qm", `PR ${dari}`);
  g(rekan, "push", "-q", "origin", KUMPUL);
}

test("dua PR dikerjakan di dua folder, digabung tanpa bentrok, lalu foldernya dibersihkan", () => {
  const akar = siapkan(TIGA);
  const dua = `${akar}-2`;
  assert.match(mulai(akar).stdout, /BISA BERSAMAAN: BE-2 tidak menunggu BE-1/);
  const r = paralel(akar, FITUR);
  wajibBerhasil(r);
  assert.match(r.stdout, /cp \S*[\\/]\.env"? \S*-2[\\/]\.env"?\ncd \S*-2"?\nclaude "\/ena-lab-dev-kit:bangun pengingat-tugas"/);
  assert.doesNotMatch(r.stdout, /RAHASIA/);
  assert.equal(fs.existsSync(path.join(dua, ".env")), false);
  assert.equal(cabang(dua), `${KUMPUL}-be-2`);
  assert.equal(cabang(akar), `${KUMPUL}-be-1`);
  assert.match(mulai(dua).stdout, /PR yang dikerjakan: BE-2[\s\S]*BE-1 di folder/);
  assert.match(mulai(akar, "BE-2").stdout, /BE-2 sedang dikerjakan di folder/);
  assert.match(paralel(akar, FITUR).stdout, /Belum ada PR yang bisa dikerjakan bersamaan|sudah disiapkan sebelumnya/);

  // Catatan langkah dan status sama dari folder mana pun.
  wajibBerhasil(skrip(dua, "catat-langkah.mjs", FITUR, "daftar", "tulis kode"));
  wajibBerhasil(skrip(dua, "perbarui-status.mjs", FITUR));
  assert.match(baca(akar, `${D}/status.md`), /Langkah BE-2[\s\S]*tulis kode/);
  assert.equal(baca(akar, `${D}/status.md`), baca(dua, `${D}/status.md`));
  assert.match(skrip(akar, "pantau.mjs").stdout, /BE-2 \(contoh\) Dua: Tahap bangun, di folder \S*-2/);

  kerjakan(akar, "be-1", "src/satu.js", "1\n");
  kerjakan(dua, "be-2", "src/dua.js", "2\n");
  const diff = skrip(dua, "siapkan-diff.mjs", FITUR).stdout;
  assert.match(diff, /File diff: \S*-2[\\/]\.claude[\\/]dev-kit-diff[\\/]/);
  assert.doesNotMatch(diff, /src\/satu\.js/);
  assert.match(skrip(dua, "hasil-pr.mjs", FITUR).stdout, /pr\/be-2\//);
  wajibBerhasil(setujui(akar, 3));
  wajibBerhasil(setujui(dua, 3));
  assert.equal(g(dua, "status", "--porcelain"), "");
  gabungDiServer(akar, `${KUMPUL}-be-1`);
  gabungDiServer(dua, `${KUMPUL}-be-2`); // Gagal di sini berarti dokumennya bentrok.

  // Folder yang selesai melanjutkan PR berikutnya, dan yang belum di-commit tidak pernah dihapus.
  wajibBerhasil(mulai(akar));
  assert.equal(cabang(akar), `${KUMPUL}-be-3`);
  tulis(dua, "src/sisa.js", "x\n");
  assert.match(paralel(akar, "tutup").stdout, /-2 dibiarkan: ada 1 file yang belum di-commit/);
  fs.rmSync(path.join(dua, "src/sisa.js"));
  tulis(dua, ".env", "RAHASIA=2\n");
  assert.match(paralel(akar, "tutup").stdout, /-2 dibiarkan: \.env berbeda/);
  tulis(dua, ".env", "RAHASIA=1\n");
  assert.match(paralel(akar, "tutup").stdout, /-2 dihapus/);
  assert.equal(fs.existsSync(dua), false);
});

test("dua terminal yang mengetik bersamaan mendapat PR yang berbeda, dan jumlah foldernya dibatasi", async () => {
  const akar = siapkan(`${TIGA}| BE-4 | contoh | Empat | KP-4 | - | - | - |\n| BE-5 | contoh | Lima | KP-5 | - | - | - |\n`, "| File | PR |\n| --- | --- |\n| `src/a.js` | BE-1, BE-2 |\n\n");
  wajibBerhasil(mulai(akar));
  const hasil = await Promise.all([bersamaan(akar, FITUR), bersamaan(akar, FITUR)]);
  assert.deepEqual(hasil.map((h) => h.match(/PR di folder itu: (\S+)/)?.[1]).sort(), ["BE-2", "BE-4"]);
  assert.match(hasil.join("\n"), /BE-1 di folder .*FILE YANG SAMA dengan BE-2: src\/a\.js/);
  assert.match(paralel(akar, FITUR).stdout, /Sudah ada 3 folder yang dipakai bersamaan/);
});

test("PR yang bentrok dengan yang sudah digabung ditahan di gerbang 3", () => {
  const akar = siapkan(TIGA);
  const dua = `${akar}-2`;
  wajibBerhasil(mulai(akar));
  wajibBerhasil(paralel(akar, FITUR));
  kerjakan(akar, "be-1", "src/a.js", "satu\n");
  kerjakan(dua, "be-2", "src/a.js", "dua\n");
  wajibBerhasil(setujui(akar, 3));
  gabungDiServer(akar, `${KUMPUL}-be-1`);
  const tahan = setujui(dua, 3).stdout;
  assert.match(tahan, /DITOLAK: Branch ini bentrok[\s\S]*src\/a\.js[\s\S]*git merge origin\/feat\/pengingat-tugas/);
  assert.doesNotMatch(tahan, /persetujuan\.json|TRACKER/);
});

test("fitur baru mendapat folder sendiri, dan dua Claude di satu folder diingatkan sekali", () => {
  const akar = siapkan(TIGA);
  const ketik = (nama, args, sesi, cwd = akar) => {
    const r = spawnSync("node", [path.join(SKRIP, "jalankan-perintah.mjs")], {
      cwd, encoding: "utf8", env: { ...process.env, CLAUDE_CONFIG_DIR: "" }, input: JSON.stringify({ command_name: `ena-lab-dev-kit:${nama}`, command_args: args, cwd, session_id: sesi }),
    });
    const h = JSON.parse(r.stdout);
    return h.reason ?? h.hookSpecificOutput.additionalContext;
  };
  assert.match(ketik("bangun", FITUR, "s1"), /PR yang dikerjakan: BE-1/);
  assert.match(ketik("bangun", FITUR, "s2"), /Claude di terminal lain masih bekerja di folder ini/);
  assert.match(ketik("bangun", FITUR, "s2"), /PR yang dikerjakan: BE-1/);
  assert.match(ketik("paralel", "fitur-baru", "s1"), /HASIL SKRIP ena-lab-dev-kit:paralel[\s\S]*claude "\/ena-lab-dev-kit:kebutuhan fitur-baru"/);
  assert.equal(cabang(`${akar}-2`), "feat/fitur-baru");
  assert.equal(fs.existsSync(path.join(`${akar}-2`, "docs")), false);
  // Folder kerja lain tidak boleh diubah dari sini.
  assert.equal(hook("jaga-file.mjs", { cwd: akar, tool_input: { file_path: path.join(`${akar}-2`, "src/a.js") } }), "deny");
  assert.equal(hook("jaga-file.mjs", { cwd: `${akar}-2`, tool_input: { file_path: path.join(`${akar}-2`, "src/a.js") } }), "lolos");
  assert.equal(hook("jaga-perintah.mjs", { tool_name: "Bash", cwd: akar, tool_input: { command: `node "/x/scripts/paralel.mjs" ${FITUR}` } }), "deny");
});

test("folder kerja tambahan di repo pasangan tetap mengenali project inti", () => {
  const { be, fe } = pasangan();
  siapDiInduk(be, `${URUTAN}| BE-1 | contoh | Data | KP-1 | - | - | - |\n| FE-1 | frontend | Layar | KP-2 | - | BE-1 | - |\n| FE-2 | frontend | Tombol | KP-3 | - | - | - |\n`);
  wajibBerhasil(skrip(fe, "sambungkan.mjs", FITUR));
  wajibBerhasil(mulai(fe));
  wajibBerhasil(paralel(fe, FITUR));
  const dua = `${fe}-2`;
  const m = mulai(dua);
  wajibBerhasil(m);
  assert.match(m.stdout, /PR yang dikerjakan: FE-2/);
  wajibBerhasil(skrip(dua, "sinkron.mjs", FITUR));
  assert.match(skrip(be, "pantau.mjs").stdout, /FE-2 \(frontend\) Tombol: .*di folder \S*-2/);
  assert.match(skrip(dua, "pantau.mjs").stdout, /FE-1 \(frontend\) Layar: Tahap bangun\n/);
  assert.equal(hook("jaga-file.mjs", { cwd: be, tool_input: { file_path: path.join(dua, "src/a.js") } }), "deny");
});

const ketikParalel = (akar, args) => {
  const r = spawnSync("node", [path.join(SKRIP, "jalankan-perintah.mjs")], {
    cwd: akar, encoding: "utf8", env: { ...process.env, CLAUDE_CONFIG_DIR: "" }, input: JSON.stringify({ command_name: "ena-lab-dev-kit:paralel", command_args: args, cwd: akar, session_id: "p1" }),
  });
  return JSON.parse(r.stdout);
};

test("bahan pemeriksaan kode disiapkan, dan hasilnya terbaca di terminal kedua", () => {
  const akar = siapkan(TIGA);
  const dua = `${akar}-2`;
  wajibBerhasil(mulai(akar));
  tulis(akar, "src/baru.js", "export const ambilSesi = () => [];\n");
  tulis(akar, ".env.lokal", "RAHASIA=9\n"); // Lupa didaftarkan di .gitignore.
  const h = ketikParalel(akar, FITUR);
  assert.match(h.systemMessage, /memeriksa kodenya dulu/);
  assert.doesNotMatch(h.systemMessage, /BUKA TERMINAL BARU/);
  const isi = h.hookSpecificOutput.additionalContext;
  assert.match(isi, /BUKA TERMINAL BARU[\s\S]*PERIKSA KODE DULU: BE-2 Dua/);
  assert.match(isi, /File yang akan diubah BE-2: TIDAK DITULIS di rencana/);
  const patch = isi.match(/- BE-1, sedang dikerjakan .*Perubahannya sejauh ini: (\S+\.patch)/)[1];
  const teks = fs.readFileSync(patch, "utf8");
  assert.match(teks, /\+export const ambilSesi/);
  assert.doesNotMatch(teks, /RAHASIA/);
  // Agent hanya bisa membaca di dalam folder tempat Claude dibuka.
  for (const [, jalur] of isi.slice(isi.indexOf("PERIKSA KODE DULU")).matchAll(/ (\/\S+\.(?:patch|md))/g)) assert.ok(fs.realpathSync(jalur).startsWith(fs.realpathSync(akar) + path.sep), jalur);

  const catat = (...arg) => skrip(akar, "catat-bersamaan.mjs", FITUR, "BE-2", ...arg);
  assert.match(catat("--dengan", "BE-1", "--simpulan", "pasti").stdout, /DITOLAK/);
  assert.match(catat("--dengan", "BE-1", "--simpulan", "berurutan").stdout, /perlu alasannya/);
  wajibBerhasil(catat("--dengan", "BE-1", "--simpulan", "catatan", "--terbukti", "src/a.js:3 memakai ambilSesi", "--dugaan", "tema ikut berubah"));
  const bangun = mulai(dua).stdout;
  assert.match(bangun, /bisa bersamaan dengan catatan\.\n\s+Terbukti: src\/a\.js:3 memakai ambilSesi\n\s+Dugaan: tema ikut berubah/);
  assert.doesNotMatch(bangun, /PERIKSA KODE DULU/);
});

test("PR yang dimulai tanpa paralel tetap diperiksa, dengan bahan di dalam foldernya sendiri", () => {
  const akar = siapkan(`${TIGA}| BE-4 | contoh | Empat | KP-4 | - | - | - |\n`);
  const dua = `${akar}-2`;
  wajibBerhasil(paralel(akar, FITUR)); // BE-1 di folder kedua, sedangkan folder utama belum mengerjakan apa pun.
  tulis(dua, "src/satu.js", "1\n");
  assert.match(mulai(akar).stdout, /PR yang dikerjakan: BE-2[\s\S]*PERIKSA KODE DULU: BE-2[\s\S]*- BE-1, sedang dikerjakan/);
  const diDua = mulai(dua).stdout;
  const jalur = diDua.match(/Rencana: (\S+)/)[1];
  assert.ok(jalur.startsWith(fs.realpathSync.native(dua)), jalur);
  assert.equal(g(dua, "status", "--porcelain").includes("dev-kit-diff"), false);
});

test("folder yang batal dipakai dihapus beserta branch-nya, dan tidak diambil alih perintah berikutnya", () => {
  const akar = siapkan(TIGA);
  const dua = `${akar}-2`;
  wajibBerhasil(mulai(akar));
  wajibBerhasil(paralel(akar, FITUR));
  const ulang = paralel(akar, FITUR).stdout;
  assert.match(ulang, /sudah disiapkan sebelumnya[\s\S]*PR di folder itu: BE-2[\s\S]*PERIKSA KODE DULU: BE-2/);
  assert.match(paralel(akar, "fitur-baru").stdout, /baru dibuat: \S*-3/);
  assert.match(paralel(akar, "fitur-baru").stdout, /sudah disiapkan sebelumnya/);
  assert.match(paralel(akar, "tutup").stdout, /-2 dihapus beserta branch feat\/pengingat-tugas-be-2[\s\S]*-3 dihapus beserta branch feat\/fitur-baru/);
  assert.equal(fs.existsSync(dua), false);
  assert.match(paralel(akar, FITUR).stdout, /baru dibuat[\s\S]*PR di folder itu: BE-2/);
  // Yang sudah punya commit tetap disimpan.
  tulis(dua, "src/dua.js", "2\n");
  g(dua, "add", "src");
  g(dua, "commit", "-qm", "feat(tugas): dua");
  assert.match(paralel(akar, "tutup").stdout, /-2 dibiarkan: BE-2 belum digabung/);
});
