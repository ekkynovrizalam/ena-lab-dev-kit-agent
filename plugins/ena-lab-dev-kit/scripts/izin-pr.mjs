// Claude boleh membuat pull request bila pengguna memintanya di pesan terakhir. Selain itu, pengguna ditanya dulu.
import fs from "node:fs";
import path from "node:path";
import { folderCatatanSendiri } from "./folder.mjs";
import { branchTujuan } from "./alur.mjs";
import { bacaPersetujuan, bacaProfil, gitAtauNull, tanyaHook, tolakHook } from "./lib.mjs";
import { bacaAktif, branchSekarang } from "./pr-aktif.mjs";
import { adalahTemuan } from "./temuan.mjs";

const POLA_MINTA = /\b(buat|buatkan|buatin|bikin|bikinkan|bikinin|ajukan|create|open|make)\b[^.\n]{0,80}\b(pr|pull request)\b/i;
const POLA_TOLAK = /\b(jangan|tidak usah|gak usah|nggak usah|don't|do not)\b/i;
const fileIzin = (akar) => path.join(folderCatatanSendiri(akar), "izin-pr.json");

// Yang disimpan hanya nomor sesinya, bukan isi pesannya.
export function catatIzinPr(akar, sesi, pesan) {
  const file = fileIzin(akar);
  if (POLA_MINTA.test(pesan ?? "") && !POLA_TOLAK.test(pesan)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ sesi }));
  } else fs.rmSync(file, { force: true });
}

function diminta(akar, sesi) {
  try {
    return Boolean(sesi) && JSON.parse(fs.readFileSync(fileIzin(akar), "utf8")).sesi === sesi;
  } catch {
    return false;
  }
}

export const nilaiOpsi = (seg, ...opsi) => {
  for (let i = 0; i < seg.length; i++) {
    if (opsi.includes(seg[i])) return seg[i + 1];
    const o = opsi.find((x) => seg[i].startsWith(`${x}=`));
    if (o) return seg[i].slice(o.length + 1);
  }
  return null;
};

export function periksaPembuatanPr(cwd, sesi, { dasar = null, branch: kepala = null } = {}) {
  const akar = gitAtauNull(["rev-parse", "--show-toplevel"], cwd);
  const profil = akar && bacaProfil(akar);
  if (!profil) return;
  const branch = kepala?.split(":").at(-1) ?? branchSekarang(akar);
  const folder = path.join(akar, "docs/fitur");
  const fitur = fs.existsSync(folder) ? fs.readdirSync(folder).find((f) => bacaAktif(akar, f)[branch]) : null;
  const id = fitur && bacaAktif(akar, fitur)[branch];
  if (id && !adalahTemuan(id)) {
    const tujuan = branchTujuan(akar, profil, fitur, id);
    if (!dasar) tolakHook(`Sebutkan branch tujuannya. PR ${id} digabung ke ${tujuan}, jadi isi base dengan ${tujuan}.`);
    if (dasar && dasar !== tujuan) tanyaHook(`Claude ingin membuat PR ${id} ke ${dasar}, padahal menurut alur fitur ini tujuannya ${tujuan}. Izinkan hanya bila memang itu maksudmu.`);
    if (!bacaPersetujuan(akar, fitur).pr?.[id]) tanyaHook(`Claude ingin membuat PR ${id}, padahal gerbang 3-nya belum disetujui. Izinkan hanya bila memang itu maksudmu.`);
  }
  if (!diminta(akar, sesi)) tanyaHook("Claude ingin membuat pull request. Izinkan bila kamu memang memintanya. Merge tetap kamu yang melakukan.");
}
