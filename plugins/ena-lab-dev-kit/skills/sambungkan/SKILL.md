---
name: sambungkan
description: Mengembalikan dokumen fitur di repo pasangan ke versi yang disetujui di project inti, bila salinannya telanjur diubah. Sehari-hari tidak diperlukan, karena dokumennya diambil otomatis. Hanya bisa diketik manusia.
disable-model-invocation: true
argument-hint: "<nama-fitur>"
---

# Kembalikan dokumen dari project inti

Skripnya sudah dijalankan saat pengguna mengetik perintah ini, dan hasilnya ada di konteks dengan judul `[HASIL SKRIP ena-lab-dev-kit:sambungkan]`. Bila judul itu tidak ada, tidak ada yang tercatat: katakan bahwa hook plugin tidak berjalan, minta pengguna memperbarui plugin lalu membuka ulang Claude, dan berhenti.

Jangan menjalankan perintah Git atau skrip lain, dan jangan mengubah dokumen salinannya.

Sampaikan hasilnya dalam satu sampai tiga kalimat. Bila berhasil, baca bagian repo ini di `rencana.md`, sebutkan mockup yang ikut disalin, dan sebutkan PR mana yang bisa dikerjakan sekarang, serta mana yang masih menunggu repo lain. Langkah berikutnya diketik pengguna: `/ena-lab-dev-kit:bangun <nama-fitur>`.
