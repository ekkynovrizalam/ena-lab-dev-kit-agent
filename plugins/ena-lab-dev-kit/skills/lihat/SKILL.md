---
name: lihat
description: Membuka dokumen, diagram, dan mockup layar sebuah fitur sebagai satu halaman di browser, supaya bisa ditinjau sebelum disetujui.
disable-model-invocation: true
argument-hint: "<nama-fitur>"
---

# Lihat fitur

Halamannya sudah dibuat dan dibuka di browser saat pengguna mengetik perintah ini. Hasilnya ada di konteks dengan judul `[HASIL SKRIP ena-lab-dev-kit:lihat]`. Bila judul itu tidak ada, katakan bahwa hook plugin tidak berjalan, minta pengguna memperbarui plugin lalu membuka ulang Claude, dan berhenti.

Jawab singkat:

1. sebutkan alamat halamannya, untuk berjaga-jaga bila browser tidak terbuka;
2. bila ada gambar yang bermasalah, sebutkan dan tawarkan perbaikannya. Dokumen yang sudah disetujui perlu disetujui ulang bila diubah;
3. sebutkan gerbang berikutnya yang menunggu, dan dua atau tiga hal yang paling perlu diperiksa di gambarnya.

Halamannya satu file yang bisa dikirim ke orang yang tidak memakai Claude. Ingatkan bahwa isinya dokumen internal.
