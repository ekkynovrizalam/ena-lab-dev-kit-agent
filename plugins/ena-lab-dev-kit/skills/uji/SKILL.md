---
name: uji
description: Menjalankan seluruh test, memasangkan kriteria penerimaan dengan hasilnya, dan mencari kasus yang belum teruji sebelum review.
disable-model-invocation: true
argument-hint: "<nama-fitur>"
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../../scripts/catat-temuan.mjs" *)
---

# Tahap 4a: Uji

Hasil pemeriksaan gerbang ada di konteks dengan judul `[HASIL SKRIP ena-lab-dev-kit:uji]`. Bila judul itu tidak ada, gerbangnya belum diperiksa: berhenti, katakan bahwa hook plugin tidak berjalan, dan minta pengguna memperbarui plugin lalu membuka ulang Claude. Jangan menjalankan skripnya sendiri sebagai pengganti.

Permintaan lengkap: $ARGUMENTS

Bila hasil skrip berkata "PEKERJAAN SEBELUMNYA TERPUTUS", sampaikan itu ke pengguna dan ulangi pemeriksaan dari awal. Hasil yang setengah jadi tidak dipakai.

Tugasmu mencari yang rusak, bukan membuktikan fitur sudah benar. Hasil: `hasil-uji.md` di folder yang disebut "Tempat hasil uji dan review" pada hasil skrip, sesuai [template](template-hasil-uji.md).

## Versi alat

Hasil skrip memuat perbandingan versi alat yang terpasang dengan versi project dan CI.

- **"VERSI BERBEDA":** sebelum menjalankan test apa pun, sebutkan kedua versinya dan tanyakan: pindah dulu ke versi project, atau tetap lanjut. Jangan memasang atau mengganti versi sendiri. Bila project punya `.fvmrc`, `.nvmrc`, atau sejenisnya, usulkan perintah yang memakai versi itu. Bila pengguna memilih lanjut, tulis di `hasil-uji.md` bahwa hasilnya belum membuktikan perilaku di versi project.
- **"VERSI TIDAK TERBACA" atau "tidak bisa dibandingkan":** periksa sendiri versi alat yang menjalankan test, lalu catat apa adanya. Bila versi projectnya tidak tertulis di mana pun, usulkan mengisi `versi` di profil.

## Langkah

1. Jalankan lint dan seluruh test dari profil, termasuk test fitur lama. Simpan perintah, jumlah lulus, gagal, dan dilewati apa adanya.
2. Pasangkan setiap `KP-n` dengan test dan hasilnya. Buka isi test-nya; nama yang cocok belum berarti kriterianya benar-benar diperiksa.
   Bila fitur dipecah menjadi beberapa PR, kriteria milik PR berikutnya ditulis "PR berikutnya", bukan lulus. Untuk PR akhir (`-AKHIR`), semua kriteria di repo ini harus dipasangkan, dan alur yang melewati beberapa bagian dicoba dari awal sampai akhir.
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
- Masalah keamanan yang belum diperbaiki ditulis ringkasannya saja di `hasil-uji.md`, tanpa tempat dan cara mengulangnya. Rinciannya disampaikan di chat, karena file ini masuk riwayat Git.
- Bug yang ditemukan tidak langsung diperbaiki. Bila itu kesalahan kode PR ini, catat cara mengulangnya dan tanyakan apakah mau diperbaiki sekarang. Bila di luar rencana PR, tempatkan menurut skill `temuan`, dan di `hasil-uji.md` cukup sebut nomornya.

## Selesai

Laporkan yang gagal lebih dulu, lalu celah, lalu yang harus dicoba manusia. Bila ada kriteria yang gagal, sarankan kembali ke `bangun`. Bila tidak, langkah berikutnya adalah `/ena-lab-dev-kit:review <nama-fitur>`.
