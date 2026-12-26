---
name: review
description: Memeriksa perubahan kode, layar, dan keamanan sebuah fitur dengan agent terpisah sebelum gerbang 3.
disable-model-invocation: true
argument-hint: "<nama-fitur>"
---

# Tahap 4b: Review

Hasil pemeriksaan gerbang dan file diff ada di konteks dengan judul `[HASIL SKRIP ena-lab-dev-kit:review]`. Bila judul itu tidak ada, gerbangnya belum diperiksa: berhenti, katakan bahwa hook plugin tidak berjalan, dan minta pengguna memperbarui plugin lalu membuka ulang Claude. Jangan menjalankan skripnya sendiri sebagai pengganti.

Permintaan lengkap: $ARGUMENTS

Bila hasil skrip berkata "PEKERJAAN SEBELUMNYA TERPUTUS", sampaikan itu ke pengguna dan ulangi pemeriksaan dari awal. Hasil yang setengah jadi tidak dipakai.

Bila `hasil-uji.md` belum ada di folder fitur, minta pengguna menjalankan `/ena-lab-dev-kit:uji` dulu dan berhenti.

Hasil: `hasil-review.md` di folder fitur, sesuai [template](template-hasil-review.md).

## Langkah

1. Jalankan agent `ena-lab-dev-kit:reviewer` dan `ena-lab-dev-kit:security-reviewer` bersamaan. Beri nama fitur, jalur file diff, dan daftar file baru di atas. Jangan beri pendapatmu tentang kodenya, supaya pemeriksaannya tidak terpengaruh.
2. Bila ada layar, periksa sendiri dengan skill `ux-layar` dan `desain-ui` memakai tangkapan layar hasil jadi, lalu bandingkan dengan mockup yang disetujui. Keadaan layar yang hilang atau susunan yang berbeda ditulis sebagai temuan. Tanpa tangkapan layar, tulis bahwa tampilannya belum diperiksa.
3. Periksa ulang setiap temuan kritis dan tinggi di kodenya. Buang yang tidak terbukti dan catat alasannya.
4. File yang disebut terlalu besar di atas ditulis sebagai temuan tinggi, karena gerbang 3 menolaknya. Perubahan pada `ukuranFile` di profil juga ditulis sebagai temuan, supaya manusia tahu batasnya dilonggarkan.
5. Cocokkan perubahan dengan `rencana.md`, dan dengan `kontrak.md` bila ada. Beda dari kontrak adalah temuan tinggi. Yang dikerjakan tetapi tidak direncanakan, dan sebaliknya, ditulis sebagai temuan.
6. Tulis `hasil-review.md`.

## Tingkat temuan

| Tingkat | Artinya | Akibat |
| --- | --- | --- |
| Kritis | Data bocor atau rusak, akses tanpa hak, atau layanan mati | Menahan gerbang 3 |
| Tinggi | Kriteria penerimaan gagal, atau salah pada keadaan yang wajar terjadi | Menahan gerbang 3 |
| Sedang | Salah pada keadaan jarang, atau menyulitkan perawatan | Diperbaiki atau dicatat dengan alasan |
| Rendah | Perapian | Boleh diabaikan |

Jangan memperbaiki kode di tahap ini. Setelah melihat temuan, pengguna yang memilih mana yang diperbaiki. Setelah perbaikan, jalankan `uji` dan `review` lagi, karena hasil lama tidak berlaku untuk kode baru.

## Selesai

Sebutkan jumlah temuan per tingkat, lalu jelaskan yang kritis dan tinggi dalam bahasa sederhana. Untuk fitur yang menyentuh login, peran, atau data pribadi, sarankan pengguna juga menjalankan `/security-review`.

Bila tidak ada lagi yang menahan: manusia membaca diff, commit kodenya, lalu penanggung jawab teknis mengetik `/ena-lab-dev-kit:setujui 3 <nama-fitur>`. Merge dilakukan manusia di GitHub. Review AI membantu manusia, bukan menggantikan orang kedua yang membaca kode.
