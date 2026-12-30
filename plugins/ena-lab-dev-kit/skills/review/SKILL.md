---
name: review
description: Memeriksa perubahan kode, layar, dan keamanan sebuah fitur dengan agent terpisah sebelum gerbang 3.
disable-model-invocation: true
argument-hint: "<nama-fitur>"
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../../scripts/catat-temuan.mjs" *)
---

# Tahap 4b: Review

Hasil pemeriksaan gerbang dan file diff ada di konteks dengan judul `[HASIL SKRIP ena-lab-dev-kit:review]`. Bila judul itu tidak ada, gerbangnya belum diperiksa: berhenti, katakan bahwa hook plugin tidak berjalan, dan minta pengguna memperbarui plugin lalu membuka ulang Claude. Jangan menjalankan skripnya sendiri sebagai pengganti.

Permintaan lengkap: $ARGUMENTS

Bila hasil skrip berkata "PEKERJAAN SEBELUMNYA TERPUTUS", sampaikan itu ke pengguna dan ulangi pemeriksaan dari awal. Hasil yang setengah jadi tidak dipakai.

Hasil skrip menyebut "Tempat hasil uji dan review". Bila `hasil-uji.md` belum ada di sana, minta pengguna menjalankan `/ena-lab-dev-kit:uji` dulu dan berhenti.

Hasil: `hasil-review.md` di folder yang sama, sesuai [template](template-hasil-review.md).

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

Jangan memperbaiki kode di tahap ini. Bila ada temuan wajib, sebutkan lebih dulu, karena gerbang 3 menunggunya. Setelah melihat temuan, pengguna yang memilih mana yang diperbaiki. Setelah perbaikan, jalankan `uji` dan `review` lagi, karena hasil lama tidak berlaku untuk kode baru.

## Selesai

Sebutkan jumlah temuan per tingkat, lalu jelaskan yang kritis dan tinggi dalam bahasa sederhana. Untuk fitur yang menyentuh login, peran, atau data pribadi, sarankan pengguna juga menjalankan `/security-review`.

Bila tidak ada lagi yang menahan: manusia membaca diff, commit kodenya dengan pesan yang kamu siapkan di blok tersendiri, lalu penanggung jawab teknis mengetik `/ena-lab-dev-kit:setujui 3 <nama-fitur>`. Merge dilakukan manusia di GitHub. Review AI membantu manusia, bukan menggantikan orang kedua yang membaca kode.
