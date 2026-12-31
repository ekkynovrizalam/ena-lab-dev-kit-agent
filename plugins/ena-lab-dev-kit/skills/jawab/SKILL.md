---
name: jawab
description: Menjawab pertanyaan krusial dari worker di mode koordinasi, lalu worker itu melanjutkan pekerjaannya.
disable-model-invocation: true
argument-hint: "<nomor pertanyaan> <nomor pilihan atau jawaban>"
---

# Jawab pertanyaan worker

Jawabannya sudah dicatat saat pengguna mengetik perintah ini, dan hasilnya ada di konteks dengan judul `[HASIL SKRIP ena-lab-dev-kit:jawab]`. Bila judul itu tidak ada, katakan bahwa hook plugin tidak berjalan, minta pengguna memperbarui plugin lalu membuka ulang Claude, dan berhenti.

Sampaikan dalam satu atau dua kalimat jawaban apa yang tercatat dan apakah worker sudah melanjutkan. Bila jawabannya mengubah kebutuhan atau kontrak, ingatkan bahwa dokumennya diperbaiki dan disetujui ulang di project inti dengan `setujui 1` atau `setujui 2`, karena worker berhenti sampai persetujuannya berlaku lagi.

Jangan mengerjakan apa pun untuk worker, dan jangan menjawab pertanyaan lain yang masih terbuka. Bila di sesi ini pemantau koordinasi sedang berjalan, biarkan.
