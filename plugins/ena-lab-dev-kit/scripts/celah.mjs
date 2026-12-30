// Menjaga supaya letak dan cara menyerang celah keamanan yang masih terbuka tidak tertulis di file yang akan di-commit.
const sel = (baris) => baris.trim().replace(/^\||\|$/g, "").split("|").map((s) => s.trim());
// Nama file, nomor baris, potongan kode, dan alamat endpoint dianggap rincian.
const POLA_RINCIAN = /`|:\d+|\b[\w-]+\.(?:[cm]?[jt]sx?|dart|py|go|rb|php|java|kt|cs|sql|ya?ml|json|vue|svelte|swift|rs)\b|(?:^|\s)\/[\w:{-]+/i;

export const adaRincian = (teks) => POLA_RINCIAN.test(teks.replace(/\b(node|next|nuxt|vue|express)\.js\b/gi, ""));

// Mengembalikan { adaKolom, salah }, dengan salah berisi nomor temuan yang masih memuat rincian.
export function rincianCelah(teks) {
  const baris = teks.replace(/\r\n/g, "\n").split("\n");
  const salah = [];
  let adaKolom = false;
  for (let i = 0; i < baris.length; i++) {
    if (!baris[i].trim().startsWith("|")) continue;
    const judul = sel(baris[i]).map((s) => s.toLowerCase());
    const [jenis, status] = [judul.indexOf("jenis"), judul.indexOf("status")];
    if (jenis === -1 || status === -1) continue;
    adaKolom = true;
    for (let j = i + 2; baris[j]?.trim().startsWith("|"); j++) {
      const isi = sel(baris[j]);
      if (!/keamanan/i.test(isi[jenis] ?? "") || /^diperbaiki/i.test(isi[status] ?? "")) continue;
      if (adaRincian(isi.join(" | "))) salah.push(isi[0] || `baris ${j + 1}`);
    }
  }
  return { adaKolom, salah };
}

export const pesanCelah = (nama, salah) =>
  `${nama} memuat rincian celah keamanan yang masih terbuka di ${salah.join(", ")}. File ini akan masuk riwayat Git dan tidak bisa ditarik kembali. Tulis ringkasannya saja, tanpa nama file, nomor baris, endpoint, atau kode, dan isi kolom Tempat dengan "disampaikan di chat". Rinciannya disampaikan di chat.`;
