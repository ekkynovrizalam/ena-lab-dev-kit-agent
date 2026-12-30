// Membandingkan versi alat yang terpasang dengan versi yang dipakai project dan CI: node cek-versi.mjs
// Hanya memberi peringatan. Versi project dibaca dari file yang sudah ada, dan "versi" di profil untuk yang tidak terbaca.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { akarRepo, bacaJson, jalankan, wajibProfil } from "./lib.mjs";

const WINDOWS = process.platform === "win32";
const ALAT = {
  flutter: { perintah: ["flutter", "--version"], pola: /Flutter (\d[\w.-]*)/ },
  node: { perintah: ["node", "--version"], pola: /v(\d[\w.-]*)/ },
  python: { perintah: [WINDOWS ? "python" : "python3", "--version"], pola: /Python (\d[\w.]*)/ },
  java: { perintah: ["java", "-version"], pola: /version "?(\d[\w.]*)/ },
  go: { perintah: ["go", "version"], pola: /go(\d[\w.]*)/ },
  ruby: { perintah: ["ruby", "--version"], pola: /ruby (\d[\d.]*)/ },
  php: { perintah: ["php", "--version"], pola: /PHP (\d[\d.]*)/ },
  dotnet: { perintah: ["dotnet", "--version"], pola: /^(\d[\w.-]*)/m },
};
const NAMA_LAIN = { nodejs: "node", golang: "go" };
const nama = (n) => NAMA_LAIN[n.toLowerCase()] ?? n.toLowerCase();

// Hanya versi pasti, misalnya 3.38.2, 20, atau 3.38.x. Rentang seperti ^20 dan nama kanal tidak dibandingkan.
const versiPasti = (v) => String(v ?? "").trim().match(/^v?(\d+(?:\.\d+)*)(?:\.[x*])?$/)?.[1] ?? null;
const cocok = (terpasang, diminta) => {
  const [a, b] = [terpasang, diminta].map((v) => v.split(/[.+-]/));
  return b.every((x, i) => a[i] === x);
};

function fileCi(akar) {
  const hasil = [".gitlab-ci.yml"];
  const jelajah = (rel, dalam) => {
    const folder = path.join(akar, rel);
    if (!fs.existsSync(folder)) return;
    for (const d of fs.readdirSync(folder, { withFileTypes: true })) {
      if (d.isDirectory() && dalam) jelajah(`${rel}/${d.name}`, dalam - 1);
      else if (/\.ya?ml$/.test(d.name)) hasil.push(`${rel}/${d.name}`);
    }
  };
  jelajah(".github/workflows", 0);
  jelajah(".github/actions", 2);
  return hasil;
}

function versiProject(akar, profil) {
  const hasil = [];
  const tambah = (alat, versi, sumber) => {
    const [n, v] = [nama(alat), versiPasti(versi)];
    if (ALAT[n] && v && !hasil.some((h) => h.alat === n && h.versi === v && h.sumber === sumber)) hasil.push({ alat: n, versi: v, sumber });
  };
  const baca = (rel, fungsi) => {
    const file = path.join(akar, rel);
    if (fs.existsSync(file)) fungsi(fs.readFileSync(file, "utf8"));
  };
  for (const [a, v] of Object.entries(profil.versi ?? {})) tambah(a, v, "profil dev-kit");
  for (const rel of [".fvmrc", ".fvm/fvm_config.json"]) {
    baca(rel, () => {
      const f = bacaJson(path.join(akar, rel));
      tambah("flutter", f.flutter ?? f.flutterSdkVersion, rel);
    });
  }
  for (const [rel, alat] of [[".nvmrc", "node"], [".node-version", "node"], [".python-version", "python"], [".ruby-version", "ruby"], [".java-version", "java"]]) {
    baca(rel, (isi) => tambah(alat, isi.trim().split(/\s/)[0], rel));
  }
  baca(".tool-versions", (isi) => isi.split("\n").forEach((b) => {
    const [a, v] = b.trim().split(/\s+/);
    if (a) tambah(a, v?.replace(/-stable$/, ""), ".tool-versions");
  }));
  baca("package.json", () => tambah("node", bacaJson(path.join(akar, "package.json")).engines?.node, "package.json"));
  baca("pubspec.yaml", (isi) => tambah("flutter", isi.match(/^environment:[^\n]*\n(?:[ \t]+[^\n]*\n|\s*\n)*?[ \t]+flutter:\s*["']?([^"'\n#]+)/m)?.[1], "pubspec.yaml"));
  baca("global.json", () => tambah("dotnet", bacaJson(path.join(akar, "global.json")).sdk?.version, "global.json"));
  const daftar = [...Object.keys(ALAT), ...Object.keys(NAMA_LAIN)].join("|");
  for (const rel of fileCi(akar)) {
    baca(rel, (isi) => {
      for (const m of isi.matchAll(new RegExp(`^[ \\t]*(?:-[ \\t]*)?(${daftar})[-_]version:[ \\t]*["']?([\\w.*]+)`, "gim"))) tambah(m[1], m[2], `CI (${rel})`);
      for (const m of isi.matchAll(new RegExp(`image:[ \\t]*["']?\\S*\\b(${daftar}):(\\d[\\d.]*)`, "gi"))) tambah(m[1], m[2], `CI (${rel})`);
    });
  }
  return hasil;
}

function versiTerpasang(alat, profil, akar) {
  const lewatFvm = alat === "flutter" && /\bfvm\s/.test(profil.perintah?.test ?? "");
  const [program, ...arg] = lewatFvm ? ["fvm", ...ALAT[alat].perintah] : ALAT[alat].perintah;
  const r = spawnSync(program, arg, { cwd: akar, encoding: "utf8", timeout: 40000, shell: WINDOWS, stdio: ["ignore", "pipe", "pipe"] });
  return `${r.stdout ?? ""}\n${r.stderr ?? ""}`.match(ALAT[alat].pola)?.[1] ?? null;
}

jalankan(() => {
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  const diminta = versiProject(akar, profil);
  if (!diminta.length) {
    console.log('VERSI ALAT: tidak bisa dibandingkan, karena versi pastinya tidak ditemukan di file project atau CI. Bisa ditulis di profil, misalnya "versi": {"flutter": "3.38.2"}.');
    return;
  }
  for (const alat of [...new Set(diminta.map((d) => d.alat))]) {
    const daftar = diminta.filter((d) => d.alat === alat);
    const terpasang = versiTerpasang(alat, profil, akar);
    const beda = terpasang ? daftar.filter((d) => !cocok(terpasang, d.versi)) : [];
    const tulis = (d) => d.map((x) => `${x.versi} di ${x.sumber}`).join(", ");
    if (!terpasang) console.log(`VERSI TIDAK TERBACA: ${alat} diminta ${tulis(daftar)}, tetapi versi yang terpasang tidak terbaca dari sini.`);
    else if (beda.length) console.log(`VERSI BERBEDA: ${alat} yang terpasang ${terpasang}, sedangkan project memakai ${tulis(beda)}.`);
    else console.log(`Versi ${alat}: ${terpasang}, sesuai dengan project (${daftar.map((d) => d.sumber).join(", ")}).`);
  }
});
