---
name: uji
description: Menjalankan seluruh test, memasangkan kriteria penerimaan dengan hasilnya, dan mencari kasus yang belum teruji sebelum review.
disable-model-invocation: true
argument-hint: "<nama-fitur>"
---

# Tahap 4a: Uji

Hasil pemeriksaan gerbang ada di konteks dengan judul `[HASIL SKRIP ena-lab-dev-kit:uji]`. Bila judul itu tidak ada, gerbangnya belum diperiksa: berhenti, katakan bahwa hook plugin tidak berjalan, dan minta pengguna memperbarui plugin lalu membuka ulang Claude. Jangan menjalankan skripnya sendiri sebagai pengganti.

Permintaan lengkap: $ARGUMENTS

Bila hasil skrip berkata "PEKERJAAN SEBELUMNYA TERPUTUS", sampaikan itu ke pengguna dan ulangi pemeriksaan dari awal. Hasil yang setengah jadi tidak dipakai.

Tugasmu mencari yang rusak, bukan membuktikan fitur sudah benar. Hasil: `hasil-uji.md` di folder fitur, sesuai [template](template-hasil-uji.md).

## Langkah

1. Jalankan lint dan seluruh test dari profil, termasuk test fitur lama. Simpan perintah, jumlah lulus, gagal, dan dilewati apa adanya.
2. Pasangkan setiap `KP-n` dengan test dan hasilnya. Buka isi test-nya; nama yang cocok belum berarti kriterianya benar-benar diperiksa.
   Bila fitur dipecah menjadi beberapa PR, kriteria milik PR berikutnya ditulis "PR berikutnya", bukan lulus.
3. Cari kasus yang belum diuji:
   - peran yang salah, dan pengguna yang membuka data milik orang lain;
   - masukan kosong, terlalu panjang, di batas nilai, atau berformat aneh;
   - klik ganda, permintaan yang dikirim ulang, dan dua orang mengubah data yang sama;
   - koneksi putus, sesi habis, dan sistem lain yang lambat atau mati;
   - zona waktu, pergantian hari, dan data yang sangat banyak;
   - migrasi maju lalu mundur di database lokal berisi data buatan.
   - untuk fitur bersama: jawaban server dan pembacaan aplikasi sama-sama cocok dengan contoh di `kontrak.md`, termasuk kolom kosong dan setiap kode kesalahan. Kriteria yang butuh kedua sisi tersambung ditulis "menunggu uji gabungan", dan langkahnya masuk ke "Harus dicoba manusia".
4. Untuk celah yang bisa diuji otomatis, minta agent `ena-lab-dev-kit:test-writer` menulis test-nya, lalu jalankan.
5. Bila ada layar, jalankan aplikasinya secara lokal dan coba alur utamanya bila alatnya tersedia. Bila tidak bisa, masukkan ke daftar uji manusia.

## Aturan

- Hanya hasil yang benar-benar dijalankan boleh ditulis lulus. Yang tidak dijalankan ditulis "belum dijalankan" beserta alasannya.
- Test gagal tidak dihapus, dilewati, atau dilonggarkan.
- Test yang kadang lulus kadang gagal dicatat sebagai masalah, bukan diulang sampai lulus.
- Bug yang ditemukan tidak langsung diperbaiki. Catat cara mengulangnya, lalu tanyakan apakah mau diperbaiki sekarang.

## Selesai

Laporkan yang gagal lebih dulu, lalu celah, lalu yang harus dicoba manusia. Bila ada kriteria yang gagal, sarankan kembali ke `bangun`. Bila tidak, langkah berikutnya adalah `/ena-lab-dev-kit:review <nama-fitur>`.
