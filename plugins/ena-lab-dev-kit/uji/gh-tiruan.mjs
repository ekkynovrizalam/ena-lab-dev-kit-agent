#!/usr/bin/env node
// Pengganti perintah gh untuk test. GH_TIRUAN menunjuk folder catatannya. File gagal.txt di sana berisi pesan penolakan.
import fs from "node:fs";
import path from "node:path";

const RUANG = process.env.GH_TIRUAN;
const arg = process.argv.slice(2);
const nilai = (n) => arg[arg.indexOf(n) + 1];
const file = path.join(RUANG, "pr.json");
const semua = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : [];
// PR terbuka untuk papan ada di terbuka.json: { "pemilik/repo": [PR] }. Tindakan pada PR dicatat di tindakan.txt.
const fileTerbuka = path.join(RUANG, "terbuka.json");
const terbuka = fs.existsSync(fileTerbuka) ? JSON.parse(fs.readFileSync(fileTerbuka, "utf8")) : {};
const putus = path.join(RUANG, "putus.txt");
if (fs.existsSync(putus) && !arg.includes("--head") && arg[1] !== "create") {
  console.error(fs.readFileSync(putus, "utf8"));
  process.exit(1);
}
if (arg[0] === "api" && arg[1] === "user") console.log(JSON.stringify({ login: "dewi" }));
else if (arg[0] === "repo" && arg[1] === "view") console.log(JSON.stringify({ viewerDefaultMergeMethod: "SQUASH", mergeCommitAllowed: true, squashMergeAllowed: true, rebaseMergeAllowed: false }));
else if (arg[1] === "list" && !arg.includes("--head")) console.log(JSON.stringify(terbuka[nilai("--repo")] ?? []));
else if (arg[1] === "view") console.log(JSON.stringify(terbuka[nilai("--repo")].find((p) => String(p.number) === arg[2])));
else if (["merge", "review"].includes(arg[1])) {
  fs.appendFileSync(path.join(RUANG, "tindakan.txt"), `${arg.join(" ")}\n`);
  if (arg[1] === "merge") fs.writeFileSync(fileTerbuka, JSON.stringify({ ...terbuka, [nilai("--repo")]: terbuka[nilai("--repo")].filter((p) => String(p.number) !== arg[2]) }));
} else if (arg[1] === "list") console.log(JSON.stringify(semua.filter((p) => p.branch === nilai("--head") && p.tujuan === nilai("--base"))));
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
