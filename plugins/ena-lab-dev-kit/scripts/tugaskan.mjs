// Dipanggil Claude di sesi koordinator setelah pengguna meminta sesuatu dikerjakan. Di sesi lain, jaga-perintah.mjs menolaknya.
//   node tugaskan.mjs [project] <fitur>                 seluruh fitur
//   node tugaskan.mjs [project] <fitur> <PR>            satu PR
//   node tugaskan.mjs [project] <temuan>                satu temuan
//   Tambahan: --arahan "<kesepakatan dengan pengguna yang belum tertulis di dokumen>", dan --syarat-terpenuhi setelah pengguna memastikan syarat mulainya
import { Tolak, jalankan } from "./lib.mjs";
import { mulaiKoordinasi } from "./mulai-koordinasi.mjs";

jalankan(async () => {
  const arg = process.argv.slice(2);
  const letak = arg.indexOf("--arahan");
  const arahan = letak === -1 ? null : arg[letak + 1]?.trim();
  if (letak !== -1 && !arahan) throw new Tolak("Isi --arahan dengan kesepakatannya, atau hilangkan.");
  await mulaiKoordinasi(letak === -1 ? arg : [...arg.slice(0, letak), ...arg.slice(letak + 2)], { arahan });
});
