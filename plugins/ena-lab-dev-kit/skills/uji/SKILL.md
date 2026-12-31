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

## Seberapa dalam

Hasil skrip memuat "JENIS PEMERIKSAAN". Tujuannya supaya setiap bagian cepat selesai, dan pemeriksaan yang mahal dilakukan sekali saat fiturnya sudah lengkap.

- **RINGAN:** kerjakan bagian "Uji ringan" saja.
- **PENUH:** kerjakan bagian "Uji penuh". Semua butir di "DITUNDA DARI BAGIAN SEBELUMNYA" ikut dikerjakan atau dipindah ke "Harus dicoba manusia", tanpa ada yang hilang. Gabungkan yang sama.
- **TENTUKAN DARI RENCANA:** cari di `rencana.md` apakah PR ini harus dirilis bersama PR lain yang belum selesai. Bila ya, uji ringan. Bila PR ini yang terakhir di kelompoknya, uji penuh untuk seluruh kelompok itu. Bila rencana tidak menyebutnya, uji penuh. Sebutkan kalimat di rencana yang kamu pakai.

Pengguna boleh meminta jenis yang lain. Tulis jenisnya di `hasil-uji.md`.

## Versi alat

Hasil skrip memuat perbandingan versi alat yang terpasang dengan versi project dan CI.

- **"VERSI BERBEDA":** sebelum menjalankan test apa pun, sebutkan kedua versinya dan tanyakan: pindah dulu ke versi project, atau tetap lanjut. Jangan memasang atau mengganti versi sendiri. Bila project punya `.fvmrc`, `.nvmrc`, atau sejenisnya, usulkan perintah yang memakai versi itu. Bila pengguna memilih lanjut, tulis di `hasil-uji.md` bahwa hasilnya belum membuktikan perilaku di versi project.
- **"VERSI TIDAK TERBACA" atau "tidak bisa dibandingkan":** periksa sendiri versi alat yang menjalankan test, lalu catat apa adanya. Bila versi projectnya tidak tertulis di mana pun, usulkan mengisi `versi` di profil.

## Uji ringan

1. Jalankan lint dan seluruh test otomatis dari profil, sekali. Bila di percakapan ini semuanya baru saja lulus dan tidak ada file yang berubah sesudahnya, pakai hasil itu dan sebutkan.
2. Pasangkan hanya kriteria milik PR ini dengan test-nya. Buka isi test-nya.
3. Sebutkan satu sampai tiga risiko utama perubahan ini, lalu pastikan masing-masing dijaga test: rusak kodenya sebentar di titik itu, lihat test-nya gagal, lalu ubah kembali baris itu. Jangan mengembalikannya dengan `git restore`, `git checkout`, atau `git stash`, karena perubahan lain yang belum di-commit ikut hilang. Bila belum dijaga, minta agent `ena-lab-dev-kit:test-writer` menulis test-nya.
4. Bila ada migrasi, jalankan maju lalu mundur di database lokal, karena bagian ini tidak bisa ditunda dengan aman.
5. **Coba manual singkat hanya bila PR ini menyentuh login, sesi, ganti akun, hak akses, atau data pengguna:** paling banyak tiga langkah yang selesai dalam lima menit, ditulis di "Harus dicoba manusia". Sebutkan alasannya. Untuk PR lain, bagian itu berisi "tidak perlu untuk bagian ini".
6. Hal lain yang perlu dicoba, misalnya di HP, pada versi lama, atau saat jaringan lambat, ditulis di "Ditunda ke uji penuh" sebagai daftar `- [ ]`. Jangan memintanya sekarang.

Jangan menjalankan aplikasi, mencari kasus tepi di luar risiko utama, atau mengulang pemeriksaan bagian lain.

## Uji penuh

1. Jalankan lint dan seluruh test dari profil, termasuk test fitur lama. Simpan perintah, jumlah lulus, gagal, dan dilewati apa adanya.
2. Pasangkan setiap `KP-n` dengan test dan hasilnya. Buka isi test-nya; nama yang cocok belum berarti kriterianya benar-benar diperiksa.
   Untuk PR akhir (`-AKHIR`), semua kriteria di repo ini harus dipasangkan, dan alur yang melewati beberapa bagian dicoba dari awal sampai akhir.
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

## Celah atau sisa pekerjaan

- **Celah** hanya untuk masalah yang belum ada di rencana: kode PR ini salah, atau ada risiko yang tidak dijaga bagian mana pun.
- **Sisa pekerjaan** untuk hal yang memang dijadwalkan di PR lain. Tulis satu baris per PR, misalnya "KP-18 dikerjakan di FE-3". Itu bukan masalah, tidak menahan PR ini, dan tidak ditulis sebagai larangan rilis. Urutan rilis sudah dijaga rencana dan branch fitur.
- Kriteria milik PR lain ditulis "PR berikutnya", bukan lulus dan bukan gagal.

Sebelum menulis sebuah celah, cari dulu di `rencana.md` dan daftar "Bagian lain yang belum selesai" apakah sudah dijadwalkan.

## Aturan

- Hanya hasil yang benar-benar dijalankan boleh ditulis lulus. Yang tidak dijalankan ditulis "belum dijalankan" beserta alasannya.
- Test gagal tidak dihapus, dilewati, atau dilonggarkan.
- Test yang kadang lulus kadang gagal dicatat sebagai masalah, bukan diulang sampai lulus.
- Masalah keamanan yang belum diperbaiki ditulis ringkasannya saja di `hasil-uji.md`, tanpa tempat dan cara mengulangnya. Rinciannya disampaikan di chat, karena file ini masuk riwayat Git.
- Bug yang ditemukan tidak langsung diperbaiki. Bila itu kesalahan kode PR ini, catat cara mengulangnya dan tanyakan apakah mau diperbaiki sekarang. Bila di luar rencana PR, tempatkan menurut skill `temuan`, dan di `hasil-uji.md` cukup sebut nomornya.

## Selesai

Kalimat pertama adalah keputusannya: PR ini bisa lanjut ke review, atau belum dan apa yang menahannya. Lalu yang gagal, celah, dan yang harus dicoba manusia sekarang. Sisa pekerjaan cukup satu atau dua kalimat di akhir, dan bagian yang kosong tidak ditulis. Untuk uji ringan, ringkasannya paling banyak sekitar 15 baris, dan rinciannya ada di `hasil-uji.md`.

Jangan commit di tahap ini. `hasil-uji.md` dan catatan temuan disimpan otomatis oleh `setujui 3`, sedangkan test tambahan dan perbaikan di-commit sekali setelah review. Bila ada, cukup katakan bahwa isinya menunggu commit setelah review. Pengecualiannya temuan wajib, yang butuh kode di-commit dulu supaya bisa pindah branch. Itu boleh kamu commit sendiri.

Bila ada kriteria yang gagal, sarankan kembali ke `bangun`. Bila tidak, langkah berikutnya adalah `/ena-lab-dev-kit:review <nama-fitur>`.
