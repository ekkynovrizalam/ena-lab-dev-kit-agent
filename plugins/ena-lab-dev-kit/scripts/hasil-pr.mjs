// Tempat hasil uji dan review satu PR. Setiap PR punya foldernya sendiri, supaya PR yang dikerjakan bersamaan tidak bentrok saat digabung.
// Pemakaian: node hasil-pr.mjs <fitur>
import path from "node:path";
import { pathToFileURL } from "node:url";
import { dasarPr } from "./alur.mjs";
import { DOKUMEN_UJI, FOLDER_FITUR, akarRepo, fileBerisi, filePerubahan, folderPr, jalankan, periksaNamaFitur, wajibProfil } from "./lib.mjs";
import { jenisUji } from "./jenis-uji.mjs";
import { bacaAktif, branchSekarang, prBranchIni } from "./pr-aktif.mjs";
import { bacaUrutan, statusUrutan } from "./urutan.mjs";

// Hasil yang telanjur ditulis langsung di folder fitur oleh versi lama tetap dipakai, asalkan ditulis di branch ini.
export function letakHasil(akar, profil, fitur, id) {
  if (!id) return "";
  const baru = `${folderPr(id)}/`;
  const ada = (awal) => DOKUMEN_UJI.some((n) => fileBerisi(path.join(akar, FOLDER_FITUR, fitur, awal, n)));
  if (ada(baru) || !ada("")) return baru;
  const berubah = filePerubahan(akar, dasarPr(akar, profil, fitur)?.dasar ?? "HEAD");
  return DOKUMEN_UJI.some((n) => berubah.includes(`${FOLDER_FITUR}/${fitur}/${n}`)) ? "" : baru;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  jalankan(() => {
    const fitur = periksaNamaFitur(process.argv[2]);
    const akar = akarRepo();
    const profil = wajibProfil(akar);
    const urutan = bacaUrutan(akar, fitur);
    const milikSendiri = urutan ? statusUrutan(akar, profil, fitur, urutan).milikSendiri : [];
    const id = urutan ? bacaAktif(akar, fitur)[branchSekarang(akar)] ?? prBranchIni(akar, fitur, milikSendiri)?.id : null;
    const hasil = letakHasil(akar, profil, fitur, id);
    console.log(jenisUji(akar, fitur, id, milikSendiri, hasil));
    console.log(`Tempat hasil uji dan review${id ? ` ${id}` : ""}: ${FOLDER_FITUR}/${fitur}/${hasil}`);
  });
}
