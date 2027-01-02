// Dokumen yang menjadi dasar kerja satu worker, untuk ditampilkan di tab Riwayat panel Herdr.
import fs from "node:fs";
import path from "node:path";
import { FOLDER_FITUR, FOLDER_TEMUAN } from "./lib.mjs";
import { adalahTemuan } from "./temuan.mjs";

const MAKS_RINGKASAN = 600;

function ringkasanTemuan(file) {
  try {
    const isi = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n").replace(/^---\n[^]*?\n---\n/, "").trim();
    return isi.length > MAKS_RINGKASAN ? `${isi.slice(0, MAKS_RINGKASAN)}…` : isi || null;
  } catch {
    return null; // Foldernya sudah dipakai pekerjaan lain, atau belum disiapkan.
  }
}

// { dokumen: [{ nama, ket }], ringkasan }. Yang selalu dipakai tetap disebut walaupun foldernya sudah berpindah.
export function dasarKerja(fitur, id, folder) {
  if (adalahTemuan(id)) {
    const nama = `${FOLDER_TEMUAN}/${id}.md`;
    return { dokumen: [{ nama, ket: "catatan temuan" }], ringkasan: folder ? ringkasanTemuan(path.join(folder, nama)) : null };
  }
  const letak = `${FOLDER_FITUR}/${fitur}`, ada = (n) => Boolean(folder) && fs.existsSync(path.join(folder, letak, n));
  return {
    dokumen: [
      { nama: `${letak}/rencana.md`, ket: `bagian ${id}` }, { nama: `${letak}/kebutuhan.md`, ket: "kriteria penerimaan" },
      ...(ada("kontrak.md") ? [{ nama: `${letak}/kontrak.md`, ket: "kontrak antar repo" }] : []), ...(ada("mockup") ? [{ nama: `${letak}/mockup`, ket: "tampilan layar" }] : []),
    ],
    ringkasan: null,
  };
}
