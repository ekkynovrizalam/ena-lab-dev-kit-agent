// Sesi pewawancara: Claude terpisah yang mengerjakan kebutuhan sampai rencana bersama pengguna, supaya tidak tercampur kabar worker.
// Dicatat terpisah dari worker, karena sesi ini menunggu pengguna dan tidak menulis kode.
import fs from "node:fs";
import path from "node:path";
import { denganKunci, folderCatatan } from "./folder.mjs";
import { TANPA_PR, bacaKemajuan, sesiTerakhir, terputus, tulisSesi, tulisUtuh } from "./kemajuan.mjs";
import { FOLDER_FITUR, Tolak, bacaProfil, berkasDokumen, filePerubahan, git, gitAtauNull, statusGerbang } from "./lib.mjs";
import { branchFitur } from "./nama-branch.mjs";
import { bacaAktif, branchSekarang, branchUtama } from "./pr-aktif.mjs";

export const ID_WAWANCARA = "Wawancara";
const letakFile = (pusat) => path.join(folderCatatan(pusat), "wawancara.json");

export function bacaWawancara(pusat) {
  try {
    return JSON.parse(fs.readFileSync(letakFile(pusat), "utf8"));
  } catch {
    return {}; // Belum ada, atau rusak. Sesinya bisa dibuka lagi dari koordinator.
  }
}

// isi null menghapus catatannya.
export function catatWawancara(pusat, fitur, isi) {
  denganKunci(pusat, "wawancara", () => {
    const { [fitur]: lama, ...lain } = bacaWawancara(pusat);
    tulisUtuh(letakFile(pusat), `${JSON.stringify(isi ? { ...lain, [fitur]: { ...lama, ...isi } } : lain, null, 2)}\n`);
  });
}

export const rencanaDisetujui = (folder, fitur) => [1, 2].every((g) => statusGerbang(folder, fitur, g).ok);

// menyiapkan: Claude sedang bekerja. menunggu: giliran pengguna. terputus: sesinya mati di tengah pekerjaan. selesai: rencananya sudah disetujui.
// selesai dicatat, bukan dihitung, karena folder itu bisa sudah berpindah ke branch fitur lain.
export function daftarWawancara(pusat) {
  return Object.entries(bacaWawancara(pusat)).filter(([, w]) => fs.existsSync(w.folder)).map(([fitur, w]) => {
    const s = sesiTerakhir(w.folder).get(`${fitur} ${TANPA_PR}`);
    const milik = s && s.terakhir >= w.mulai ? s : null;
    const keadaan = w.selesai ? "selesai" : !milik ? "menyiapkan" : terputus(milik) ? "terputus" : ["menunggu", "ditutup"].includes(milik.keadaan) ? "menunggu" : "menyiapkan";
    return { fitur, ...w, keadaan, tahap: bacaKemajuan(w.folder)[fitur]?.[TANPA_PR]?.tahap ?? "kebutuhan", pada: w.selesai ?? milik?.terakhir ?? w.mulai };
  });
}

// Permintaan izin tidak mengakhiri giliran Claude, jadi dicatat sendiri supaya pengguna tahu sesinya menunggu.
export function tandaiMenunggu(akar, sesi) {
  const s = sesi && [...sesiTerakhir(akar).values()].find((x) => x.id === sesi && x.pr === TANPA_PR);
  if (!s || s.keadaan === "menunggu") return null;
  tulisSesi(akar, sesi, { ...s, keadaan: "menunggu", terakhir: new Date().toISOString() });
  return s.fitur;
}

// Beberapa wawancara memakai satu folder repo. Persetujuan gerbang 1 memindahkan branch-nya, jadi folder itu dikembalikan ke branch utama
// hanya bila rencana fitur sebelumnya sudah disetujui dan tidak ada kode di dalamnya. Mengembalikan kalimat untuk pengguna, atau null.
export function lepaskanFolder(akar, fitur) {
  const profil = bacaProfil(akar), utama = branchUtama(profil), branch = branchSekarang(akar);
  if (!branch || (profil.branchUtama ?? ["main", "master"]).includes(branch)) return null;
  // Dokumen yang sudah ada di branch ini akan hilang dari folder bila branch-nya dipindah.
  if (gitAtauNull(["cat-file", "-e", `HEAD:${FOLDER_FITUR}/${fitur}`], akar) !== null) return null;
  const folder = path.join(akar, FOLDER_FITUR);
  const pemilik = fs.existsSync(folder) ? fs.readdirSync(folder).find((f) => f !== fitur && /^[a-z0-9-]+$/.test(f) && branchFitur(akar, profil, f) === branch) : null;
  if (!pemilik) return null;
  if (!rencanaDisetujui(akar, pemilik)) throw new Tolak(`Folder ini masih dipakai menyusun rencana ${pemilik} di branch ${branch}. Selesaikan dulu sampai setujui 2 untuk ${pemilik}, lalu ketik perintah ini lagi. Wawancara ${fitur} boleh diteruskan sambil menunggu.`);
  const sebab = bacaAktif(akar, pemilik)[branch] ? "PR-nya sedang dikerjakan di folder itu"
    : filePerubahan(akar, "HEAD").some((f) => !berkasDokumen(f) && !f.startsWith(".claude/")) ? "ada kode yang belum di-commit"
      : filePerubahan(akar, "HEAD").some((f) => f.startsWith(`${FOLDER_FITUR}/${pemilik}/`)) ? `ada dokumen ${pemilik} yang belum di-commit` : null;
  if (sebab) throw new Tolak(`Folder ini ada di branch ${branch} milik ${pemilik}, dan ${sebab}. Bereskan dulu, lalu ketik perintah ini lagi.`);
  if (gitAtauNull(["switch", "--quiet", utama], akar) === null) throw new Tolak(`Folder ini tidak bisa kembali ke ${utama}, karena ada file yang akan tertimpa. Periksa dengan git status.`);
  return `Folder ${akar} dikembalikan dari ${branch} ke ${utama}. Rencana ${pemilik} tetap tersimpan di branch-nya (${git(["rev-parse", "--short", branch], akar).trim()}).`;
}
