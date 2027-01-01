---
name: review
description: Memeriksa perubahan kode, layar, dan keamanan sebuah fitur dengan agent terpisah sebelum gerbang 3.
disable-model-invocation: true
argument-hint: "<nama-fitur>"
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/catat-temuan.mjs" *)
---

# Tahap 4b: Review

Hasil pemeriksaan gerbang dan file diff ada di konteks dengan judul `[HASIL SKRIP ena-lab-dev-kit:review]`. Bila judul itu tidak ada, gerbangnya belum diperiksa: berhenti, katakan bahwa hook plugin tidak berjalan, dan minta pengguna memperbarui plugin lalu membuka ulang Claude. Jangan menjalankan skripnya sendiri sebagai pengganti.

Permintaan lengkap: $ARGUMENTS

Bila hasil skrip berkata "PEKERJAAN SEBELUMNYA TERPUTUS", sampaikan itu ke pengguna dan ulangi pemeriksaan dari awal. Hasil yang setengah jadi tidak dipakai.

Hasil skrip menyebut "Tempat hasil uji dan review". Bila `hasil-uji.md` belum ada di sana, minta pengguna menjalankan `/ena-lab-dev-kit:uji` dulu dan berhenti.

Hasil: `hasil-review.md` di folder yang sama, sesuai [template](template-hasil-review.md).

## Seberapa dalam

"JENIS PEMERIKSAAN" di hasil skrip menentukan kedalamannya. Bila isinya "TENTUKAN DARI RENCANA", pakai jenis yang tertulis di `hasil-uji.md`.

**RINGAN**, untuk satu bagian dari fitur yang belum lengkap:

1. Jalankan agent `ena-lab-dev-kit:reviewer`. Agent `ena-lab-dev-kit:security-reviewer` ikut dijalankan hanya bila perubahannya menyentuh login, sesi, hak akses, data pribadi, endpoint, masukan pengguna, rahasia, atau library baru. Bila ragu, jalankan. Beri tahu agent bahwa ini satu bagian, dan salin daftar "Bagian lain yang belum selesai".
2. Kerjakan langkah 3, 4, 5, 6, 7, dan 8 di bawah. Pemeriksaan layar dengan tangkapan layar ditunda: tulis di "Yang tidak diperiksa".
3. Hal yang sudah dijadwalkan di PR lain masuk "Sisa pekerjaan", bukan tabel temuan.

**PENUH:** semua langkah di bawah. Untuk PR akhir, utamakan alur yang melewati beberapa bagian, karena setiap bagiannya sudah direview sendiri.

## Langkah

1. Jalankan agent `ena-lab-dev-kit:reviewer` dan `ena-lab-dev-kit:security-reviewer` bersamaan. Beri nama fitur, jalur file diff, jalur `hasil-uji.md`, dan daftar file baru di atas. Jangan beri pendapatmu tentang kodenya, supaya pemeriksaannya tidak terpengaruh.
2. Bila ada layar, periksa sendiri dengan skill `ux-layar` dan `desain-ui` memakai tangkapan layar hasil jadi, lalu bandingkan dengan mockup yang disetujui. Keadaan layar yang hilang atau susunan yang berbeda ditulis sebagai temuan. Tanpa tangkapan layar, tulis bahwa tampilannya belum diperiksa.
3. Periksa ulang setiap temuan kritis dan tinggi di kodenya. Buang yang tidak terbukti dan catat alasannya.
4. File yang disebut terlalu besar di atas ditulis sebagai temuan tinggi, karena gerbang 3 menolaknya. Perubahan pada `ukuranFile` di profil juga ditulis sebagai temuan, supaya manusia tahu batasnya dilonggarkan.
5. Cocokkan perubahan dengan `rencana.md`, dan dengan `kontrak.md` bila ada. Beda dari kontrak adalah temuan tinggi. Yang dikerjakan tetapi tidak direncanakan, dan sebaliknya, ditulis sebagai temuan.
6. Bila hasil skrip menyebut "DOKUMEN FITUR LAIN", sampaikan ke pengguna beserta perintahnya. Gerbang 3 menolaknya sampai diputuskan.
7. Pisahkan temuan yang di luar rencana PR, termasuk celah lama dan masalah di repo lain, menurut skill `temuan`. Di `hasil-review.md` cukup sebut nomornya.
8. Tulis `hasil-review.md`.

## Celah keamanan yang masih terbuka

Riwayat Git tidak bisa ditarik kembali. Jadi celah yang belum diperbaiki, termasuk celah lama dan celah di repo lain, ditulis berbeda:

- **Di file:** isi kolom Jenis dengan `keamanan`, lalu tulis tingkatnya, jenis masalahnya secara umum, dan bagian aplikasinya. Contoh: "Pemeriksaan hak akses di backend perlu diperketat". Kolom Tempat berisi "disampaikan di chat". Jangan menulis nama file, nomor baris, endpoint, parameter, kode, atau langkah serangan di bagian mana pun dari file itu.
- **Di chat:** sampaikan rincian lengkapnya dengan nomor temuan yang sama. Minta pengguna menyalinnya ke tempat tertutup milik tim sebelum percakapan dihapus, karena rinciannya tidak tersimpan di tempat lain.

Aturan yang sama berlaku untuk pesan commit, judul dan deskripsi PR, serta dokumen lain di folder fitur. Setelah celahnya diperbaiki di perubahan ini, statusnya menjadi "diperbaiki" dan rinciannya boleh ditulis.

## Tingkat temuan

| Tingkat | Artinya | Akibat |
| --- | --- | --- |
| Kritis | Data bocor atau rusak, akses tanpa hak, atau layanan mati | Menahan gerbang 3 |
| Tinggi | Kriteria penerimaan gagal, atau salah pada keadaan yang wajar terjadi | Menahan gerbang 3 |
| Sedang | Salah pada keadaan jarang, atau menyulitkan perawatan | Diperbaiki atau dicatat dengan alasan |
| Rendah | Perapian | Boleh diabaikan |

Jangan memperbaiki kode di tahap ini. Bila ada temuan wajib, sebutkan lebih dulu beserta apa yang ditahannya: gerbang 3 PR ini, atau hanya PR akhir bila masalahnya sudah lama ada di branch utama. Setelah melihat temuan, pengguna yang memilih mana yang diperbaiki. Setelah perbaikan:

- **Pemeriksaan ringan:** tidak perlu mengetik `uji` dan `review` lagi. Bila pengguna meminta perbaikannya di sini, perbaiki, jalankan lint dan seluruh test, minta `reviewer` memeriksa perubahan itu saja, lalu perbarui `hasil-uji.md` dan `hasil-review.md`. Bila perbaikannya mengubah pendekatan, kembali ke `bangun`.
- **Pemeriksaan penuh:** jalankan `uji` dan `review` lagi, karena hasil lama tidak berlaku untuk kode baru.

## Selesai

Kalimat pertama adalah keputusannya: siap ke gerbang 3, atau belum dan apa yang menahannya. Sebutkan jumlah temuan per tingkat, lalu jelaskan yang kritis dan tinggi dalam bahasa sederhana. Pada pemeriksaan penuh untuk fitur yang menyentuh login, peran, atau data pribadi, sarankan pengguna juga menjalankan `/security-review`.

Bila masih ada temuan yang menahan, jangan commit dulu.

Bila tidak ada lagi yang menahan, periksa dengan `git status` apakah masih ada kode atau test yang belum di-commit:

- **Ada:** commit semuanya sekali setelah lint dan test lulus, dengan pesan bertipe `fix`, atau `test` bila hanya test, lalu push. `git add` menyebut file kodenya, tanpa `docs/fitur/` dan `docs/temuan/`.
- **Tidak ada:** jangan membuat commit apa pun. Hasil uji, hasil review, dan catatan temuan disimpan otomatis oleh `setujui 3`.

Lalu penanggung jawab teknis membaca perubahannya dan mengetik `/ena-lab-dev-kit:setujui 3 <nama-fitur>`. Merge dilakukan manusia di GitHub. Review AI membantu manusia, bukan menggantikan orang kedua yang membaca kode.
