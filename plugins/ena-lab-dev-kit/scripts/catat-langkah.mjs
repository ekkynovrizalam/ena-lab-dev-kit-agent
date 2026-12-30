// Dipakai Claude selama bangun untuk mencatat langkah yang antre, diproses, dan selesai.
// Pemakaian: node catat-langkah.mjs <fitur> daftar "<langkah>" "<langkah>" ...
//            node catat-langkah.mjs <fitur> mulai|selesai <nomor>
import fs from "node:fs";
import path from "node:path";
import { Tolak, akarRepo, berkasDokumen, fileSistem, git, jalankan, periksaNamaFitur, wajibProfil } from "./lib.mjs";
import { bacaKemajuan, catatRiwayat, prAktif, tulisLangkah, ubahKemajuan } from "./kemajuan.mjs";
import { segarkanPapan } from "./papan.mjs";

const BATAS_TAWARAN = 400;

// Baris kode yang ditambah atau dihapus sejak commit terakhir, termasuk file baru. Dokumen tidak dihitung.
function barisBelumCommit(akar) {
  const lama = git(["diff", "--numstat", "-z", "--no-renames", "HEAD", "--"], akar).split("\0").filter(Boolean).map((b) => b.split("\t"));
  const baru = git(["ls-files", "--others", "--exclude-standard", "-z"], akar).split("\0").filter((f) => f && !fileSistem(f) && !berkasDokumen(f));
  return lama.filter(([, , f]) => !berkasDokumen(f)).reduce((n, [a, b]) => n + (Number(a) || 0) + (Number(b) || 0), 0)
    + baru.reduce((n, f) => n + fs.readFileSync(path.join(akar, f), "latin1").split("\n").length - 1, 0);
}

jalankan(() => {
  const [nama, aksi, ...isi] = process.argv.slice(2);
  const fitur = periksaNamaFitur(nama);
  const akar = akarRepo();
  wajibProfil(akar);
  const pr = prAktif(akar, fitur);
  const lama = bacaKemajuan(akar)[fitur]?.[pr]?.langkah ?? [];
  const pada = new Date().toISOString();
  let langkah;
  if (aksi === "daftar" && isi.length) {
    // Langkah yang namanya sama mempertahankan statusnya, jadi daftar boleh dikirim ulang.
    langkah = isi.map((n) => lama.find((l) => l.nama === n) ?? { nama: n.trim(), status: "antre" });
  } else if (["mulai", "selesai"].includes(aksi) && lama[Number(isi[0]) - 1]) {
    const nomor = Number(isi[0]) - 1;
    langkah = lama.map((l, i) => (i !== nomor ? l : aksi === "mulai" ? { ...l, status: "diproses", mulai: pada } : { ...l, status: "selesai", selesai: pada }));
    catatRiwayat(akar, { fitur, pr, teks: `Langkah ${nomor + 1} ${aksi}: ${lama[nomor].nama}` });
  } else {
    throw new Tolak(`Pakai: daftar "<langkah>" ..., mulai <nomor>, atau selesai <nomor>.${lama.length ? `\n${tulisLangkah(lama)}` : " Daftar langkahnya belum dibuat."}`);
  }
  ubahKemajuan(akar, fitur, pr, () => ({ langkah }));
  segarkanPapan(akar, fitur);
  console.log(tulisLangkah(langkah));
  const besar = aksi === "selesai" && langkah.some((l) => l.status !== "selesai") ? barisBelumCommit(akar) : 0;
  if (besar > BATAS_TAWARAN) console.log(`BANYAK YANG BELUM DI-COMMIT: sekitar ${besar} baris. Tawarkan ke pengguna satu commit di sini, supaya pekerjaannya tersimpan. Bila tidak mau, lanjutkan.`);
});
