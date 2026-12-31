// Membuat project contoh backend dan frontend untuk mencoba mode koordinasi, tanpa menyentuh project asli.
// Pemakaian: node contoh/siapkan.mjs <folder baru> [--lengkap]
// Contoh bawaannya kecil: satu PR per repo. --lengkap memakai empat PR dan satu keputusan krusial.
// "Server Git"-nya hanya folder di komputer ini, jadi tidak ada yang dikirim ke GitHub.
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SINI = path.dirname(fileURLToPath(import.meta.url));
const SKRIP = path.join(SINI, "..", "plugins", "ena-lab-dev-kit", "scripts");
const LENGKAP = process.argv.includes("--lengkap");
const FITUR = LENGKAP ? "peminjaman-alat" : "ringkasan-alat";
const folderBaru = process.argv.slice(2).find((a) => !a.startsWith("--"));
const tujuan = folderBaru ? path.resolve(folderBaru) : null;
const berhenti = (pesan) => {
  console.error(pesan);
  process.exit(1);
};
if (!tujuan) berhenti("Tulis folder barunya, misalnya: node contoh/siapkan.mjs ~/coba-koordinasi");
if (fs.existsSync(tujuan)) berhenti(`${tujuan} sudah ada. Pakai nama folder yang belum ada, supaya tidak ada yang tertimpa.`);

const git = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const tulis = (akar, nama, isi) => {
  const file = path.join(akar, nama);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, isi);
};

const LINT = `import { spawnSync } from "node:child_process";
import fs from "node:fs";
let salah = 0;
for (const folder of ["src", "test"]) {
  if (!fs.existsSync(folder)) continue;
  for (const f of fs.readdirSync(folder).filter((n) => n.endsWith(".js"))) {
    if (spawnSync(process.execPath, ["--check", \`\${folder}/\${f}\`], { stdio: "inherit" }).status !== 0) salah++;
  }
}
process.exit(salah ? 1 : 0);
`;

function buatRepo(nama, { peran, adaLayar, pasangan, uraian, file }) {
  const akar = path.join(tujuan, nama);
  const server = path.join(tujuan, "server-git", `${nama}.git`);
  fs.mkdirSync(akar, { recursive: true });
  git(tujuan, "init", "-q", "--bare", server);
  git(akar, "init", "-q", "-b", "main");
  if (spawnSync("git", ["config", "user.email"], { cwd: akar }).status !== 0) {
    git(akar, "config", "user.name", "Pencoba");
    git(akar, "config", "user.email", "pencoba@contoh.test");
  }
  tulis(akar, ".claude/dev-kit.json", `${JSON.stringify({
    nama, adaLayar, branchUtama: ["main"], perintah: { test: "npm test", lint: "npm run lint" }, folderTest: ["test/**"], repoTerkait: [pasangan], keamanan: { asvs: 1 },
  }, null, 2)}\n`);
  tulis(akar, "package.json", `${JSON.stringify({ name: nama, private: true, type: "module", scripts: { test: "node --test", lint: "node alat/lint.mjs" } }, null, 2)}\n`);
  tulis(akar, "alat/lint.mjs", LINT);
  tulis(akar, "AGENTS.md", `# ${nama}\n\n${uraian}\n\nTest: \`npm test\`. Lint: \`npm run lint\`. Modul ES, tanpa langkah build.\n`);
  tulis(akar, ".gitignore", "node_modules/\n");
  for (const [f, isi] of Object.entries(file)) tulis(akar, f, isi);
  git(akar, "add", "-A");
  git(akar, "commit", "-q", "-m", `chore(${peran}): kerangka project contoh`);
  git(akar, "remote", "add", "origin", server);
  git(akar, "push", "-q", "-u", "origin", "main");
  return akar;
}

fs.mkdirSync(tujuan, { recursive: true });
const be = buatRepo("be-contoh", {
  peran: "backend", adaLayar: false, pasangan: { nama: "fe-contoh", peran: "frontend", jalur: "../fe-contoh" },
  uraian: "Data alat laboratorium. Contoh untuk mencoba dev-kit.",
  file: {
    "src/data.js": 'export const alat = [\n  { id: 1, nama: "Multimeter", total: 3 },\n  { id: 2, nama: "Osiloskop", total: 1 },\n  { id: 3, nama: "Solder", total: 5 },\n];\nexport const peminjaman = [];\n',
    "test/data.test.js": 'import assert from "node:assert/strict";\nimport { test } from "node:test";\nimport { alat } from "../src/data.js";\n\ntest("setiap alat punya jumlah", () => {\n  assert.ok(alat.every((a) => a.total > 0));\n});\n',
  },
});
buatRepo("fe-contoh", {
  peran: "frontend", adaLayar: true, pasangan: { nama: "be-contoh", peran: "backend", jalur: "../be-contoh", induk: true },
  uraian: "Halaman alat laboratorium. Contoh untuk mencoba dev-kit. Setiap layar adalah fungsi yang mengembalikan teks HTML, supaya bisa diuji tanpa browser.",
  file: {
    "src/html.js": 'const GANTI = { "&": "&amp;", "<": "&lt;", ">": "&gt;", \'"\': "&quot;" };\nexport const aman = (teks) => String(teks).replace(/[&<>"]/g, (h) => GANTI[h]);\n',
    "test/html.test.js": 'import assert from "node:assert/strict";\nimport { test } from "node:test";\nimport { aman } from "../src/html.js";\n\ntest("tanda HTML diamankan", () => {\n  assert.equal(aman("<b>"), "&lt;b&gt;");\n});\n',
  },
});

const salin = (nama, letak = nama) => tulis(be, `docs/fitur/${FITUR}/${letak}`, fs.readFileSync(path.join(SINI, "isi", FITUR, nama), "utf8"));
const setujui = (gerbang) => {
  const r = spawnSync(process.execPath, [path.join(SKRIP, "setujui.mjs"), String(gerbang), FITUR], { cwd: be, encoding: "utf8" });
  if (r.status !== 0) berhenti(`Persetujuan contoh gagal di gerbang ${gerbang}:\n${r.stdout}${r.stderr}`);
};
salin("kebutuhan.md");
salin("analisis.md");
setujui(1);
salin("rencana.md");
salin("kontrak.md");
const mockup = LENGKAP ? "01-daftar-alat.html" : "01-ringkasan-alat.html";
salin(mockup, `mockup/${mockup}`);
setujui(2);

const kutip = (p) => (/^[\w@%+=:,./-]+$/.test(p) ? p : `"${p}"`);
console.log(`Project contoh siap di ${tujuan}.
Kebutuhan dan rencananya sudah disetujui atas nama identitas Git di komputer ini, jadi langsung bisa dicoba.

1. Percayai kedua folder sekali. Pilih "Yes", lalu ketik /exit:
   cd ${kutip(path.join(tujuan, "fe-contoh"))} && claude
   cd ${kutip(be)} && claude

2. Buka Claude dengan plugin dari folder ini:
   cd ${kutip(be)} && claude --plugin-dir ${kutip(path.join(SINI, "..", "plugins", "ena-lab-dev-kit"))}

3. Ketik:
   /ena-lab-dev-kit:koordinasi ${FITUR}
${LENGKAP ? "" : "\nSetiap repo hanya punya satu PR, jadi worker berhenti setelah lolos uji dan review, lalu menunggu setujui 3 darimu.\n"}
Untuk menghapus semuanya setelah selesai, matikan dulu modenya dengan /ena-lab-dev-kit:koordinasi berhenti, lalu hapus folder ${tujuan}.`);
