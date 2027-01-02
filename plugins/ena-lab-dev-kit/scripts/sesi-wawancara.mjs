// Sesi pewawancara: Claude terpisah yang mengerjakan kebutuhan sampai rencana bersama pengguna, supaya tidak tercampur kabar worker.
// Dicatat terpisah dari worker, karena sesi ini menunggu pengguna dan tidak menulis kode.
import fs from "node:fs";
import path from "node:path";
import { denganKunci, folderCatatan } from "./folder.mjs";
import { TANPA_PR, bacaKemajuan, sesiTerakhir, terputus, tulisSesi, tulisUtuh } from "./kemajuan.mjs";
import { FOLDER_FITUR, Tolak, bacaProfil, berkasDokumen, filePerubahan, git, gitAtauNull, jalurNyata, statusGerbang } from "./lib.mjs";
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

// menyiapkan: Claude sedang bekerja. menunggu: sesinya hidup dan menunggu pengguna. ditutup: sesinya ditutup sebelum rencananya disetujui.
// terputus: sesinya mati di tengah pekerjaan. selesai: rencananya sudah disetujui.
// Dibaca dari catatan hook, karena claude agents tetap menulis "done" untuk sesi yang dihentikan saat sedang menunggu.
// Yang dibatalkan pengguna tidak ditampilkan. Catatannya disimpan supaya bisa dilanjutkan lagi.
// selesai dicatat, bukan dihitung, karena folder itu bisa sudah berpindah ke branch fitur lain.
export function daftarWawancara(pusat) {
  return Object.entries(bacaWawancara(pusat)).filter(([, w]) => !w.dibatalkan && fs.existsSync(w.folder)).map(([fitur, w]) => {
    const s = sesiTerakhir(w.folder).get(`${fitur} ${TANPA_PR}`);
    const milik = s && s.terakhir >= w.mulai ? s : null;
    const keadaan = w.selesai ? "selesai" : !milik ? "menyiapkan" : terputus(milik) ? "terputus" : ["menunggu", "ditutup"].includes(milik.keadaan) ? milik.keadaan : "menyiapkan";
    return { fitur, ...w, keadaan, tahap: bacaKemajuan(w.folder)[fitur]?.[TANPA_PR]?.tahap ?? "kebutuhan", pada: w.selesai ?? milik?.terakhir ?? w.mulai };
  });
}

// Sesinya sudah mati, tetapi dokumennya ada dan percakapannya bisa dilanjutkan.
export const sesiMati = (w) => ["ditutup", "terputus"].includes(w.keadaan);

// Permintaan izin tidak mengakhiri giliran Claude, jadi dicatat sendiri supaya pengguna tahu sesinya menunggu.
export function tandaiMenunggu(akar, sesi) {
  const s = sesi && [...sesiTerakhir(akar).values()].find((x) => x.id === sesi && x.pr === TANPA_PR);
  if (!s || s.keadaan === "menunggu") return null;
  tulisSesi(akar, sesi, { ...s, keadaan: "menunggu", terakhir: new Date().toISOString() });
  return s.fitur;
}

// Syarat mulai yang tidak bisa dibaca skrip, misalnya fitur lain harus sudah rilis. Dilaporkan pewawancara, dan berlaku sampai pengguna memastikannya.
export function syaratTerbuka(pusat, fitur) {
  const w = bacaWawancara(pusat)[fitur];
  return w?.selesai && !w.syaratTerpenuhi ? w.syarat ?? [] : [];
}

const samaFolder = (a, b) => fs.existsSync(a) && jalurNyata(a) === jalurNyata(b);
// Wawancara lain yang belum selesai di folder yang sama.
export const wawancaraSefolder = (pusat, fitur, akar) => Object.entries(bacaWawancara(pusat)).filter(([f, w]) => f !== fitur && !w.selesai && !w.dibatalkan && samaFolder(w.folder, akar)).map(([f]) => f);

// Gerbang 2 dicatat di branch tempat gerbang 1 disetujui. Folder yang sudah berpindah membuat persetujuannya masuk ke fitur lain.
export function periksaCabang(akar, fitur, pusat) {
  const { cabang } = bacaWawancara(pusat)[fitur] ?? {}, kini = branchSekarang(akar);
  if (!cabang || cabang === kini || gitAtauNull(["rev-parse", "--verify", `refs/heads/${cabang}`], akar) === null) return;
  if (gitAtauNull(["merge-base", "--is-ancestor", cabang, "HEAD"], akar) !== null) return;
  throw new Tolak(`Gerbang 1 ${fitur} disetujui di branch ${cabang}, tetapi folder ini sekarang di ${kini ?? "luar branch"}. Bila diteruskan, persetujuannya masuk ke fitur lain. Pastikan tidak ada sesi lain yang sedang bekerja di folder ini, jalankan git switch ${cabang}, lalu ketik perintah ini lagi.`);
}

// Wawancara yang drafnya ditulis sebelum versi 0.28.0 masih bisa memakai satu folder repo. Persetujuan gerbang 1 memindahkan branch-nya, jadi folder itu dikembalikan ke branch utama
// hanya bila rencana fitur sebelumnya sudah disetujui dan tidak ada kode di dalamnya. Mengembalikan kalimat untuk pengguna, atau null.
export function lepaskanFolder(akar, fitur, pusat) {
  const profil = bacaProfil(akar), utama = branchUtama(profil), branch = branchSekarang(akar);
  if (!branch || (profil.branchUtama ?? ["main", "master"]).includes(branch)) return null;
  // Dokumen yang sudah ada di branch ini akan hilang dari folder bila branch-nya dipindah.
  if (gitAtauNull(["cat-file", "-e", `HEAD:${FOLDER_FITUR}/${fitur}`], akar) !== null) return null;
  const folder = path.join(akar, FOLDER_FITUR);
  const pemilik = fs.existsSync(folder) ? fs.readdirSync(folder).find((f) => f !== fitur && /^[a-z0-9-]+$/.test(f) && branchFitur(akar, profil, f) === branch) : null;
  if (!pemilik) return null;
  if (!rencanaDisetujui(akar, pemilik) && !bacaWawancara(pusat)[pemilik]?.dibatalkan) throw new Tolak(`Folder ini masih dipakai menyusun rencana ${pemilik} di branch ${branch}. Selesaikan dulu sampai setujui 2 untuk ${pemilik}, lalu ketik perintah ini lagi. Wawancara ${fitur} boleh diteruskan sambil menunggu.`);
  // Fitur lama yang kebutuhannya diubah bisa memakai branch fitur lain. Dua persetujuannya harus tercatat di branch yang sama.
  const tengah = Object.entries(bacaWawancara(pusat)).find(([f, w]) => f !== fitur && !w.selesai && !w.dibatalkan && w.cabang === branch && samaFolder(w.folder, akar) && statusGerbang(akar, f, 1).ok && !statusGerbang(akar, f, 2).ok)?.[0];
  if (tengah) throw new Tolak(`Wawancara ${tengah} di folder ini baru disetujui sampai gerbang 1, dan rencananya harus tercatat di branch yang sama, ${branch}. Selesaikan dulu sampai setujui 2 untuk ${tengah}, lalu ketik perintah ini lagi. Wawancara ${fitur} boleh diteruskan sambil menunggu.`);
  const sebab = bacaAktif(akar, pemilik)[branch] ? "PR-nya sedang dikerjakan di folder itu"
    : filePerubahan(akar, "HEAD").some((f) => !berkasDokumen(f) && !f.startsWith(".claude/")) ? "ada kode yang belum di-commit"
      : filePerubahan(akar, "HEAD").some((f) => f.startsWith(`${FOLDER_FITUR}/${pemilik}/`)) ? `ada dokumen ${pemilik} yang belum di-commit` : null;
  if (sebab) throw new Tolak(`Folder ini ada di branch ${branch} milik ${pemilik}, dan ${sebab}. Bereskan dulu, lalu ketik perintah ini lagi.`);
  const bekerja = [...sesiTerakhir(akar).values()].find((s) => s.folder === akar && s.fitur !== fitur && s.keadaan === "bekerja" && !terputus(s));
  if (bekerja) throw new Tolak(`Claude untuk ${bekerja.fitur} masih bekerja di folder ini, dan folder ini perlu kembali ke ${utama}. Tunggu sampai selesai, lalu ketik perintah ini lagi.`);
  if (gitAtauNull(["switch", "--quiet", utama], akar) === null) throw new Tolak(`Folder ini tidak bisa kembali ke ${utama}, karena ada file yang akan tertimpa. Periksa dengan git status.`);
  return `Folder ${akar} dikembalikan dari ${branch} ke ${utama}. Rencana ${pemilik} tetap tersimpan di branch-nya (${git(["rev-parse", "--short", branch], akar).trim()}).`;
}
