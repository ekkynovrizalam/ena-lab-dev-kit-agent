// Dipanggil jalankan-perintah.mjs sebelum skill dimuat: node cek-gerbang.mjs <gerbang> <fitur>
// Keluar dengan kode 1 membatalkan perintahnya, jadi tahap tidak bisa dilewati.
// Gerbang 0 hanya memeriksa profil dan nama fitur.
import fs from "node:fs";
import path from "node:path";
import { FILE_SUMBER, FOLDER_FITUR, Tolak, akarRepo, gitAtauNull, jalankan, lingkupFitur, periksaNamaFitur, statusGerbang, wajibProfil } from "./lib.mjs";
import { caraPindah } from "./folder.mjs";
import { temuanBranchIni } from "./cabang-temuan.mjs";
import { perubahanDokumen } from "./perubahan-dokumen.mjs";
import { bacaAktif, branchSekarang } from "./pr-aktif.mjs";
import { branchMemuat } from "./sumber.mjs";
import { adaLayarBersama, bedaDenganInduk, repoTerkait } from "./pasangan.mjs";

jalankan(() => {
  const [gerbang, fitur] = process.argv.slice(2);
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  periksaNamaFitur(fitur);
  const folder = path.join(akar, FOLDER_FITUR, fitur);
  const batas = Number(gerbang);
  const temuan = batas === 2 && temuanBranchIni(akar, fitur);
  if (temuan) throw new Tolak(`Branch ini khusus untuk temuan ${temuan}. Test dan pemeriksaannya sudah bagian dari bangun. Ketik /ena-lab-dev-kit:bangun ${fitur} untuk melanjutkan atau melihat cara menggabungkannya.`);
  if (batas > 0 && !fs.existsSync(folder)) {
    const branch = branchMemuat(akar, fitur);
    if (branch) throw new Tolak(`Dokumen ${fitur} ada di branch ${branch}, sedangkan kamu di branch lain. Pindah dulu dengan: ${caraPindah(akar, branch)}`);
    const ada = fs.existsSync(path.dirname(folder))
      ? fs.readdirSync(path.dirname(folder), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
      : [];
    throw new Tolak(`Fitur "${fitur}" belum ada. ${ada.length ? `Yang ada: ${ada.join(", ")}. ` : ""}Mulai dengan /ena-lab-dev-kit:kebutuhan ${fitur}`);
  }
  console.log(`Repo: ${profil.nama}. Kerjakan hanya di repo ini; repo lain hanya dibaca.`);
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
    const s = statusGerbang(akar, fitur, g, bacaAktif(akar, fitur)[branchSekarang(akar)]);
    const lanjut = disalin && g < 3
      ? `Dokumen salinan tidak diubah di sini. Ketik /ena-lab-dev-kit:sambungkan ${fitur} untuk mengembalikan versi yang disetujui.`
      : `Tinjau dokumennya, lalu ketik /ena-lab-dev-kit:setujui ${g} ${fitur}`;
    if (!s.ok) {
      const berubah = !disalin && g < 3 ? perubahanDokumen(akar, fitur, g) : null;
      if (!berubah?.teks) throw new Tolak(`${s.alasan} ${lanjut}`);
      berubah.tandai();
      throw new Tolak(`${s.alasan} Tanda - adalah isi lama, tanda + isi baru.\n\n${berubah.teks}\n\nBila sudah dibaca dan benar, ketik /ena-lab-dev-kit:setujui ${g} ${fitur}`);
    }
    console.log(s.alasan);
  }
  const beda = batas > 0 && bedaDenganInduk(akar, profil, fitur);
  if (beda) throw new Tolak(beda);
});
