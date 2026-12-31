// Hook PostToolUse: memberi tahu Claude segera setelah file yang ditulisnya melewati batas.
// Hanya mengingatkan. Yang menahan adalah skrip setujui di gerbang 3.
import fs from "node:fs";
import path from "node:path";
import { dasarPr } from "./alur.mjs";
import { bacaProfil, gitAtauNull, jalurNyata, masukanHook } from "./lib.mjs";
import { jelaskan, periksaFile } from "./ukuran.mjs";

const { tool_input: masukan = {}, cwd = process.cwd() } = masukanHook();
const tujuan = masukan.file_path && path.resolve(cwd, masukan.file_path);
if (tujuan && fs.existsSync(tujuan)) {
  const akarGit = gitAtauNull(["rev-parse", "--show-toplevel"], path.dirname(tujuan));
  const akar = akarGit && jalurNyata(akarGit);
  const profil = akar && bacaProfil(akar);
  if (profil) {
    const rel = path.relative(akar, jalurNyata(tujuan)).split(path.sep).join("/");
    const salah = periksaFile(akar, profil, rel, dasarPr(akar, profil)?.dasar ?? "HEAD");
    if (salah) {
      console.log(JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PostToolUse",
          additionalContext: `[ena-lab-dev-kit] ${jelaskan(salah)} Pisahkan menurut tanggung jawab sesuai skill struktur-kode sebelum menambah kode lain. Gerbang 3 menolak file ini.`,
        },
      }));
    }
  }
}
