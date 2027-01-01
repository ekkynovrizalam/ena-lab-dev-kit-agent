// Menyiapkan area kerja sesi Claude, supaya pengguna tidak dimintai izin untuk folder project yang sudah dikenalnya.
// Ditulis di .claude/settings.local.json, karena Claude Code membacanya tanpa membuka ulang sesi. Isi lain di file itu tidak diubah.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { daftarFolder, denganKunci, folderCatatanSendiri, folderUtama } from "./folder.mjs";
import { tulisUtuh } from "./kemajuan.mjs";
import { pusatKoordinasi } from "./koordinasi-data.mjs";
import { abaikanDiGit, bacaJson, bacaProfil, gitAtauNull, jalurNyata } from "./lib.mjs";
import { repoPantauan } from "./papan.mjs";
import { bacaKoordinator, folderSemuaProyek, semuaProyek } from "./proyek.mjs";
import { bukaTilde } from "./wilayah.mjs";

const PENGATURAN = ".claude/settings.local.json";
const PLUGIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Folder induknya dipakai untuk plugin yang terpasang, supaya tetap berlaku setelah versinya diperbarui.
export const folderPlugin = (plugin = PLUGIN) => (plugin.split(path.sep).join("/").includes("/plugins/cache/") ? path.dirname(plugin) : plugin);
const nyata = (p) => (fs.existsSync(p) ? jalurNyata(p) : path.resolve(p));

// Profil ikut di-commit, jadi isinya saja belum cukup: projectnya harus sudah dikenal di komputer ini, dan foldernya harus memakai dev-kit.
function folderProyekIni(akar) {
  const profil = bacaProfil(akar);
  if (!profil) return [];
  const pusat = nyata(folderUtama(pusatKoordinasi(akar)));
  if (!semuaProyek().some((p) => p.pusat === pusat)) return [];
  return [...repoPantauan(akar, profil).jalur.values()].flatMap((j) => [j, ...daftarFolder(j).map((f) => f.jalur)]);
}

// Mengembalikan folder yang baru ditambahkan. Kosong bila sudah lengkap, atau bila filenya tidak boleh diubah.
export function siapkanArea(folder, sesi) {
  const akar = gitAtauNull(["rev-parse", "--show-toplevel"], folder);
  // File yang dilacak Git dibagikan ke tim, dan Claude Code tidak memakainya sebagai izin pribadi.
  if (!akar || gitAtauNull(["ls-files", "--error-unmatch", "--", PENGATURAN], akar) !== null) return [];
  const koordinator = Boolean(bacaKoordinator(sesi));
  const plugin = nyata(folderPlugin());
  const perlu = [...new Set([plugin, ...folderProyekIni(akar), ...(koordinator ? folderSemuaProyek() : [])].map(nyata))]
    .filter((f) => f !== nyata(akar) && (f === plugin || bacaProfil(f)));
  return denganKunci(akar, "area-kerja", () => {
    const file = path.join(akar, PENGATURAN);
    const isi = fs.existsSync(file) ? bacaJson(file) : {};
    const lama = isi.permissions?.additionalDirectories ?? [];
    const fileCatatan = path.join(folderCatatanSendiri(akar), "area-kerja.json");
    const milikKita = fs.existsSync(fileCatatan) ? bacaJson(fileCatatan) : [];
    // Yang dibuang hanya tambahan dev-kit sendiri: folder yang sudah dihapus, atau project yang sudah dilupakan.
    const buang = milikKita.filter((f) => !fs.existsSync(f) || (koordinator && !perlu.includes(f)));
    const sisa = lama.filter((f) => !buang.includes(f));
    const ada = new Set(sisa.map((f) => nyata(path.resolve(akar, bukaTilde(f)))));
    const baru = perlu.filter((f) => !ada.has(f));
    if (!baru.length && sisa.length === lama.length) return [];
    abaikanDiGit(akar, `/${PENGATURAN}`);
    tulisUtuh(fileCatatan, JSON.stringify([...milikKita.filter((f) => !buang.includes(f)), ...baru]));
    tulisUtuh(file, `${JSON.stringify({ ...isi, permissions: { ...isi.permissions, additionalDirectories: [...sisa, ...baru] } }, null, 2)}\n`);
    return baru;
  });
}
