// Hook PreToolUse untuk Edit dan Write.
import fs from "node:fs";
import path from "node:path";
import { FILE_PERSETUJUAN, bacaProfil, cocokGlob, gitAtauNull, masukanHook, tolakHook } from "./lib.mjs";

// Folder induk dibuka sampai jalur aslinya, supaya symlink tidak bisa keluar dari folder test.
function jalurAsli(file) {
  let ada = file;
  const sisa = [];
  while (!fs.existsSync(ada) && path.dirname(ada) !== ada) {
    sisa.unshift(path.basename(ada));
    ada = path.dirname(ada);
  }
  return path.join(fs.realpathSync(ada), ...sisa);
}

const { tool_input: masukan = {}, cwd = process.cwd(), agent_type: agen = "" } = masukanHook();
const tujuan = masukan.file_path ?? masukan.notebook_path;
if (tujuan) {
  const file = jalurAsli(path.resolve(cwd, tujuan));
  if (path.basename(file).toLowerCase() === FILE_PERSETUJUAN) {
    tolakHook(`${FILE_PERSETUJUAN} hanya ditulis oleh /ena-lab-dev-kit:setujui yang diketik manusia.`);
  }
  if (/(^|:)test-writer$/.test(agen)) {
    const akar = gitAtauNull(["rev-parse", "--show-toplevel"], cwd);
    const profil = akar && bacaProfil(akar);
    const daftar = profil?.folderTest ?? [];
    if (!daftar.length) tolakHook("folderTest di .claude/dev-kit.json masih kosong, jadi test-writer belum boleh menulis.");
    const rel = path.relative(fs.realpathSync(akar), file).split(path.sep).join("/");
    if (rel.startsWith("..") || path.isAbsolute(rel) || !cocokGlob(rel, daftar)) {
      tolakHook(`test-writer hanya boleh menulis di folder test (${daftar.join(", ")}), bukan ${rel}. Laporkan kebutuhan perubahan kode ke sesi utama.`);
    }
  }
}
