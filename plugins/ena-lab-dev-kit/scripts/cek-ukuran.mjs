// node cek-ukuran.mjs          memeriksa file yang berubah dibanding branch utama
// node cek-ukuran.mjs --semua  mendaftar semua file yang melewati batas, sebagai utang lama
import { dasarPr } from "./alur.mjs";
import { Tolak, akarRepo, bacaProfil, filePerubahan, jalankan } from "./lib.mjs";
import { MAKS_BAWAAN, jelaskan, periksaPerubahan, semuaMelebihi } from "./ukuran.mjs";

jalankan(() => {
  const akar = akarRepo();
  const profil = bacaProfil(akar) ?? {};
  if (process.argv[2] === "--semua") {
    const daftar = semuaMelebihi(akar, profil);
    console.log(`Batas umum: ${profil.ukuranFile?.maks ?? MAKS_BAWAAN} baris berisi. File yang melewati batasnya: ${daftar.length}`);
    for (const d of daftar) console.log(`- ${d.rel}: ${d.kini} (batas ${d.maks})`);
    return;
  }
  const dasar = dasarPr(akar, profil)?.dasar ?? "HEAD";
  const salah = periksaPerubahan(akar, profil, dasar, filePerubahan(akar, dasar));
  if (salah.length) throw new Tolak(`Ada file yang terlalu besar:\n${salah.map((s) => `- ${jelaskan(s)}`).join("\n")}`);
  console.log("Ukuran semua file yang berubah sesuai aturan.");
});
