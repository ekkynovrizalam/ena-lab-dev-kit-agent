---
name: setujui
description: Mencatat persetujuan manusia untuk satu gerbang, lalu menyimpan dokumennya ke Git. Hanya bisa diketik manusia.
disable-model-invocation: true
argument-hint: "<nomor gerbang 1-3> <nama-fitur>"
---

# Setujui gerbang

Skripnya sudah dijalankan saat pengguna mengetik perintah ini, dan hasilnya ada di konteks dengan judul `[HASIL SKRIP ena-lab-dev-kit:setujui]`. Bila judul itu tidak ada, tidak ada yang tercatat: katakan bahwa hook plugin tidak berjalan, minta pengguna memperbarui plugin lalu membuka ulang Claude, dan berhenti.

Jangan menjalankan perintah Git atau skrip lain.

Sampaikan hasilnya dalam satu sampai tiga kalimat dengan bahasa sederhana. Bila dokumennya belum terkirim ke server, sebutkan perintah yang perlu dijalankan anggota teknis. Lalu sebutkan langkah berikutnya untuk fitur itu dan berhenti:

- setelah gerbang 1: `/ena-lab-dev-kit:rencana <nama-fitur>`
- setelah gerbang 2: `/ena-lab-dev-kit:bangun <nama-fitur>`
- setelah gerbang 3: manusia membuat pull request dan melakukan merge di GitHub. Setelah digabung, ketik `/ena-lab-dev-kit:bangun <nama-fitur>` untuk PR berikutnya. Sebutkan juga PR yang menunggunya
