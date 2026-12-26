// Dipanggil jalankan-perintah.mjs sebelum skill dimuat: node cek-gerbang.mjs <gerbang> <fitur>
// Keluar dengan kode 1 membatalkan perintahnya, jadi tahap tidak bisa dilewati.
// Gerbang 0 hanya memeriksa profil dan nama fitur.
import fs from "node:fs";
import path from "node:path";
import { FILE_SUMBER, FOLDER_FITUR, Tolak, akarRepo, gitAtauNull, jalankan, lingkupFitur, periksaNamaFitur, statusGerbang, wajibProfil } from "./lib.mjs";
import { adaLayarBersama, bedaDenganInduk, repoTerkait } from "./pasangan.mjs";

jalankan(() => {
  const [gerbang, fitur] = process.argv.slice(2);
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  periksaNamaFitur(fitur);
  const folder = path.join(akar, FOLDER_FITUR, fitur);
  const batas = Number(gerbang);
  if (batas > 0 && !fs.existsSync(folder)) {
    const ada = fs.existsSync(path.dirname(folder))
      ? fs.readdirSync(path.dirname(folder), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
      : [];
    throw new Tolak(`Fitur "${fitur}" belum ada. ${ada.length ? `Yang ada: ${ada.join(", ")}. ` : ""}Mulai dengan /ena-lab-dev-kit:kebutuhan ${fitur}`);
  }
  console.log(`Fitur: ${fitur}`);
  console.log(`Folder: ${FOLDER_FITUR}/${fitur}`);
  console.log(`Branch: ${gitAtauNull(["branch", "--show-current"], akar) || "(tidak di branch)"}`);
  const lingkup = lingkupFitur(akar, fitur);
  const disalin = fs.existsSync(path.join(folder, FILE_SUMBER));
  const layar = profil.adaLayar || (lingkup === "bersama" && !disalin && adaLayarBersama(akar, profil));
  console.log(`Punya layar: ${layar ? "ya" : "tidak"}`);
  console.log(`Lingkup: ${lingkup}${disalin ? ", dokumennya disalin dari project inti dan tidak diubah di sini" : ""}`);
  for (const r of repoTerkait(akar, profil)) {
    console.log(`Repo terkait: ${r.nama}${r.peran ? `, ${r.peran}` : ""}${r.induk ? " (project inti)" : ""} di ${r.jalur}${r.ada ? "" : " (TIDAK DITEMUKAN di komputer ini)"}`);
  }
  for (let g = 1; g <= batas; g++) {
    const s = statusGerbang(akar, fitur, g);
    const lanjut = disalin && g < 3
      ? `Dokumen salinan tidak diubah di sini. Ketik /ena-lab-dev-kit:sambungkan ${fitur} untuk mengembalikan versi yang disetujui.`
      : `Tinjau dokumennya, lalu ketik /ena-lab-dev-kit:setujui ${g} ${fitur}`;
    if (!s.ok) throw new Tolak(`${s.alasan} ${lanjut}`);
    console.log(s.alasan);
  }
  const beda = batas > 0 && bedaDenganInduk(akar, profil, fitur);
  if (beda) throw new Tolak(beda);
});
