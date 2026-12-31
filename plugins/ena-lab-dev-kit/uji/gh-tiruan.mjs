#!/usr/bin/env node
// Pengganti perintah gh untuk test. GH_TIRUAN menunjuk folder catatannya. File gagal.txt di sana berisi pesan penolakan.
import fs from "node:fs";
import path from "node:path";

const RUANG = process.env.GH_TIRUAN;
const arg = process.argv.slice(2);
const nilai = (n) => arg[arg.indexOf(n) + 1];
const file = path.join(RUANG, "pr.json");
const semua = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : [];
if (arg[1] === "list") console.log(JSON.stringify(semua.filter((p) => p.branch === nilai("--head") && p.tujuan === nilai("--base"))));
else if (arg[1] === "create") {
  const gagal = path.join(RUANG, "gagal.txt");
  const pesan = fs.existsSync(gagal) ? fs.readFileSync(gagal, "utf8") : "";
  if (pesan && (!/draft/i.test(pesan) || arg.includes("--draft"))) {
    console.error(pesan);
    process.exit(1);
  }
  const p = { url: `https://github.com/${nilai("--repo")}/pull/${semua.length + 1}`, isDraft: arg.includes("--draft"), isCrossRepository: false, branch: nilai("--head"), tujuan: nilai("--base"), judul: nilai("--title"), isi: nilai("--body") };
  fs.writeFileSync(file, JSON.stringify([...semua, p]));
  console.log(p.url);
} else process.exit(1);
