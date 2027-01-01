---
name: setujui
description: Mencatat persetujuan manusia untuk satu gerbang, lalu menyimpan dokumennya ke Git. Hanya bisa diketik manusia.
disable-model-invocation: true
argument-hint: "<nomor gerbang 1-3> <nama-fitur> [sertakan <fitur-lain>]"
---

# Setujui gerbang

Skripnya sudah dijalankan saat pengguna mengetik perintah ini, dan hasilnya ada di konteks dengan judul `[HASIL SKRIP ena-lab-dev-kit:setujui]`. Bila judul itu tidak ada, tidak ada yang tercatat: katakan bahwa hook plugin tidak berjalan, minta pengguna memperbarui plugin lalu membuka ulang Claude, dan berhenti.

Jangan menjalankan skrip lain. Perintah Git yang boleh kamu jalankan di sini hanya `git push` untuk branch yang sedang dibuka, dan `gh pr ready` bila tertulis di hasil skrip. Merge dilakukan manusia.

Sampaikan hasilnya dalam satu sampai tiga kalimat dengan bahasa sederhana. Bila dokumennya belum terkirim ke server karena branch-nya juga membawa kode, kirim dengan perintah push dari hasil skrip. Lalu sebutkan langkah berikutnya untuk fitur itu dan berhenti:

- di sesi wawancara, yaitu bila di percakapan ini ada `[HASIL SKRIP ena-lab-dev-kit:wawancara]`: jangan berhenti dan jangan memakai langkah di bawah. Ikuti "ATURAN SESI INI" dari hasil skrip itu, termasuk menjalankan skrip tahap berikutnya
- setelah gerbang 1: `/ena-lab-dev-kit:rencana <nama-fitur>`
- setelah gerbang 2: `/ena-lab-dev-kit:bangun <nama-fitur>`
- setelah gerbang 3: tampilkan bagian "LANGKAH BERIKUTNYA" dari hasil skrip secara berurutan. Perintah push-nya kamu jalankan sendiri, lalu sampaikan hasilnya. Bila hasil skrip berkata PR-nya sudah ada, jangan membuat yang baru: setelah push berhasil, jalankan perintah `gh pr ready` bila tertulis, lalu berikan tautannya. Bila belum ada, taruh judul PR dan deskripsinya masing-masing di blok kode tersendiri supaya bisa disalin, dan tulis tautannya utuh. Bila repo punya `.github/pull_request_template.md`, susun deskripsinya mengikuti judul bagian di sana. Tutup dengan kalimat terakhir dari hasil skrip, yang menyebutkan apa yang diketik setelah merge. Sebutkan juga PR yang menunggunya, dan ulangi bagian "PERHATIKAN" bila ada

Bila setelah itu pengguna meminta kamu membuat PR-nya, buat dengan `gh pr create --base <tujuan> --head <branch>` atau konektor GitHub, memakai branch tujuan, judul, dan deskripsi dari hasil skrip. Bila branch-nya belum dikirim, push dulu. Berikan tautan PR-nya. Bila gagal, sampaikan pesan kesalahannya dan berikan tautan untuk membuatnya sendiri. Jangan membuat PR tanpa diminta, dan jangan melakukan merge.
