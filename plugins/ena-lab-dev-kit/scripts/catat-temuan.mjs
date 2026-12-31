// Dipakai Claude untuk mencatat temuan di luar rencana PR:
//   node catat-temuan.mjs catat <fitur> --judul "..." --jenis <jenis> --sifat wajib|catat --asal branch-ini|branch-utama --ringkasan "..." [--repo <nama repo>]
//   node catat-temuan.mjs ubah <nomor> [--sifat ...] [--status ...] [--ringkasan "..."]
//   node catat-temuan.mjs daftar
import { Tolak, akarRepo, jalankan, periksaNamaFitur, wajibProfil } from "./lib.mjs";
import { TANPA_PR, prAktif } from "./kemajuan.mjs";
import { FILE_DAFTAR, adalahTemuan, keadaan, perbaruiDaftar, rapikanId, semuaTemuan, temuanBaru, tulisTemuan } from "./temuan.mjs";
import { namaDiPeta } from "./pasangan.mjs";

function opsi(arg, boleh) {
  const hasil = {};
  for (let i = 0; i < arg.length; i += 2) {
    const nama = arg[i].replace(/^--/, "");
    if (!arg[i].startsWith("--") || !boleh.includes(nama) || arg[i + 1] === undefined) throw new Tolak(`Isian "${arg[i]}" tidak dikenal. Yang boleh: ${boleh.map((b) => `--${b}`).join(", ")}`);
    hasil[nama] = arg[i + 1];
  }
  return hasil;
}

jalankan(() => {
  const [aksi, sasaran, ...sisa] = process.argv.slice(2);
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  const { sendiri, jalur, daftar } = semuaTemuan(akar, profil);
  if (aksi === "catat") {
    periksaNamaFitur(sasaran);
    const isi = opsi(sisa, ["judul", "jenis", "sifat", "asal", "ringkasan", "repo"]);
    const repo = isi.repo ? namaDiPeta(jalur, isi.repo) : sendiri;
    if (!jalur.has(repo)) throw new Tolak(`Repo "${repo}" tidak dikenal. Pilihannya: ${[...jalur.keys()].join(", ")}`);
    const pr = prAktif(akar, sasaran);
    if (adalahTemuan(pr) && isi.sifat === "wajib") throw new Tolak(`Branch ini sudah khusus untuk ${pr}. Temuan baru di sini dicatat dengan --sifat catat, atau diselesaikan di branch ini bila memang bagian dari perbaikannya.`);
    const t = temuanBaru(akar, { asal: "branch-utama", ...isi, repo, fitur: sasaran, pr: pr === TANPA_PR ? "-" : pr });
    console.log(`Dicatat: ${t.id} ${t.judul}. ${keadaan({ ...t, beres: false })}.`);
  } else if (aksi === "ubah") {
    const t = daftar.find((x) => x.id === rapikanId(sasaran ?? "  "));
    if (!t) throw new Tolak(`Temuan "${sasaran}" tidak ditemukan.`);
    const { beres, ...lama } = t;
    tulisTemuan(akar, { ...lama, ...opsi(sisa, ["sifat", "status", "ringkasan", "judul", "asal"]) });
    console.log(`${t.id} diperbarui.`);
  } else if (aksi !== "daftar") throw new Tolak("Pilih salah satu: catat, ubah, atau daftar.");
  const semua = perbaruiDaftar(akar, profil);
  if (aksi === "daftar") console.log(semua.filter((t) => !t.beres).map((t) => `- ${t.id} (${t.repo}) ${t.judul}: ${keadaan(t)}`).join("\n") || "Tidak ada temuan terbuka.");
  else console.log(`Daftar gabungan: ${FILE_DAFTAR}`);
});
