// Hook PreToolUse untuk Edit dan Write.
import path from "node:path";
import { FILE_PERSETUJUAN, bacaProfil, cocokGlob, gitAtauNull, jalurNyata, masukanHook, tolakHook } from "./lib.mjs";
import { pesanCelah, rincianCelah } from "./celah.mjs";
import { folderPlugin } from "./area-kerja.mjs";
import { daftarFolder } from "./folder.mjs";
import { repoTerkait } from "./pasangan.mjs";
import { bacaKoordinator, folderSemuaProyek, rumahDevKit } from "./proyek.mjs";
import { jalurAsli } from "./wilayah.mjs";

const { tool_input: masukan = {}, cwd = process.cwd(), agent_type: agen = "", session_id: sesi } = masukanHook();
const tujuan = masukan.file_path ?? masukan.notebook_path;
if (tujuan) {
  const file = jalurAsli(path.resolve(cwd, tujuan));
  if (path.basename(file).toLowerCase() === FILE_PERSETUJUAN) {
    tolakHook(`${FILE_PERSETUJUAN} hanya ditulis oleh /ena-lab-dev-kit:setujui yang diketik manusia.`);
  }
  if (path.basename(file) === "koordinasi.json") tolakHook("Catatan koordinasi hanya ditulis skrip dev-kit. Jawaban pengguna dicatat lewat /ena-lab-dev-kit:jawab yang diketik manusia.");
  if (path.dirname(file) === jalurAsli(rumahDevKit())) tolakHook("Daftar project dan sesi koordinator hanya ditulis skrip dev-kit, saat pengguna mengetik /ena-lab-dev-kit:koordinasi.");
  // Folder plugin termasuk area kerja supaya skripnya bisa dijalankan, bukan supaya pengamannya bisa diubah.
  if (folderPlugin().split(path.sep).join("/").includes("/plugins/cache/") && file.startsWith(jalurAsli(folderPlugin()) + path.sep)) tolakHook("Isi plugin yang terpasang tidak diubah dari sini. Ubah di repo plugin, lalu perbarui pluginnya.");
  if (/^hasil-(review|uji)\.md$/.test(path.basename(file)) && typeof masukan.content === "string") {
    const { salah } = rincianCelah(masukan.content);
    if (salah.length) tolakHook(pesanCelah(path.basename(file), salah));
  }
  if (/[\\/]docs[\\/]temuan[\\/][^\\/]+$/.test(file)) {
    tolakHook("File temuan ditulis lewat catat-temuan.mjs, supaya salinannya ikut tersimpan dan daftarnya diperbarui.");
  }
  const akar = gitAtauNull(["rev-parse", "--show-toplevel"], cwd);
  const profil = akar && bacaProfil(akar);
  // Folder kerja lain milik repo ini sedang dipakai PR lain, di terminal lain.
  const folderLain = profil && !(file + path.sep).startsWith(jalurNyata(akar) + path.sep)
    && daftarFolder(akar).map((f) => jalurNyata(f.jalur)).find((f) => file.startsWith(f + path.sep));
  if (folderLain) tolakHook(`File ini ada di folder kerja ${folderLain}, yang dipakai untuk PR lain. Kerjakan hanya di folder ${akar}.`);
  const lain = profil && repoTerkait(akar, profil).find((r) => r.ada && daftarFolder(r.jalur).some((f) => file.startsWith(jalurNyata(f.jalur) + path.sep)));
  if (lain) {
    tolakHook(`File ini milik repo ${lain.nama}, yang punya profil dan gerbang sendiri. Repo terkait hanya dibaca dari sini; ubah lewat sesi Claude di repo itu.`);
  }
  // Project lain boleh dibaca dari sini, tetapi kodenya diubah di repo masing-masing.
  const diSini = akar && (file + path.sep).startsWith(jalurNyata(akar) + path.sep);
  if (!diSini && (profil || bacaKoordinator(sesi)) && folderSemuaProyek().some((f) => file.startsWith(jalurAsli(f) + path.sep))) {
    tolakHook("File ini milik project lain, yang hanya dibaca dari sini. Ubah lewat sesi Claude di repo itu, atau serahkan ke worker dari sesi koordinator.");
  }
  if (/(^|:)test-writer$/.test(agen)) {
    const daftar = profil?.folderTest ?? [];
    if (!daftar.length) tolakHook("folderTest di .claude/dev-kit.json masih kosong, jadi test-writer belum boleh menulis.");
    const rel = path.relative(jalurNyata(akar), file).split(path.sep).join("/");
    if (rel.startsWith("..") || path.isAbsolute(rel) || !cocokGlob(rel, daftar)) {
      tolakHook(`test-writer hanya boleh menulis di folder test (${daftar.join(", ")}), bukan ${rel}. Laporkan kebutuhan perubahan kode ke sesi utama.`);
    }
  }
}
