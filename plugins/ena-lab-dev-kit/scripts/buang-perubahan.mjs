// Mengenali perintah Git yang membuang pekerjaan yang belum di-commit.
// Kode satu PR baru di-commit setelah semua potongannya jadi, jadi yang terbuang bisa berjam-jam pekerjaan.
import fs from "node:fs";
import path from "node:path";
import { gitAtauNull } from "./lib.mjs";

const nama = (t) => t.split("/").pop();
const PEMBUNGKUS = new Set(["sh", "bash", "zsh", "dash", "eval"]);

// Mengembalikan { jalur, baru }: jalur yang isinya dibuang ([] berarti semua), atau null bila perintahnya aman.
function sasaran(sub, sisa, cwd) {
  const punya = (...o) => sisa.some((s) => o.includes(s) || (/^-[a-zA-Z]+$/.test(s) && o.some((x) => /^-[a-zA-Z]$/.test(x) && s.includes(x[1]))));
  const batas = sisa.indexOf("--");
  const jalur = (batas === -1 ? sisa.filter((s) => !s.startsWith("-") && fs.existsSync(path.resolve(cwd, s))) : sisa.slice(batas + 1));
  if (sub === "reset") return punya("--hard") ? { jalur: [] } : null;
  if (sub === "clean") return punya("-f", "--force") && !punya("-n", "--dry-run") ? { jalur, baru: true } : null;
  if (sub === "stash") return ["drop", "clear"].includes(sisa[0]) ? { simpanan: true } : null;
  if (sub === "switch") return punya("-f", "--force", "--discard-changes") ? { jalur: [] } : null;
  if (sub === "restore") return punya("--staged", "-S") && !punya("--worktree", "-W") ? null : jalur.length ? { jalur } : null;
  if (sub === "checkout") return jalur.length ? { jalur } : punya("-f", "--force") ? { jalur: [] } : null;
  return null;
}

// Mengembalikan daftar file yang akan kehilangan perubahannya, atau null.
export function cariBuang(teks, pecah, awal, tingkat = 0) {
  if (tingkat > 4) return null;
  let dasar = awal;
  const { segmen, dalam } = pecah(teks);
  for (const kata of [...dalam.map((d) => ["sh", d]), ...segmen]) {
    if (PEMBUNGKUS.has(nama(kata[0] ?? ""))) {
      const h = kata.slice(1).filter((t) => /\s/.test(t)).map((t) => cariBuang(t, pecah, dasar, tingkat + 1)).find(Boolean);
      if (h) return h;
    }
    if (kata[0] === "cd" && kata[1]) dasar = path.resolve(dasar, kata[1]);
    let i = kata.findIndex((t) => !/^[A-Za-z_]\w*=/.test(t));
    if (i === -1 || nama(kata[i]) !== "git") continue;
    let cwd = dasar;
    for (i++; kata[i]?.startsWith("-"); i++) if (kata[i] === "-C") cwd = path.resolve(cwd, kata[++i] ?? "");
    const s = sasaran(kata[i], kata.slice(i + 1), cwd);
    if (!s) continue;
    if (s.simpanan) {
      if (gitAtauNull(["stash", "list"], cwd)) return ["simpanan di git stash"];
      continue;
    }
    const status = gitAtauNull(["status", "--porcelain", `--untracked-files=${s.baru ? "all" : "no"}`, "--", ...(s.jalur.length ? s.jalur : [":/"])], cwd);
    const file = (status ?? "").split("\n").filter((b) => b && (!s.baru || b.startsWith("??"))).map((b) => b.replace(/^\s*\S+\s+/, ""));
    if (file.length) return file;
  }
  return null;
}
