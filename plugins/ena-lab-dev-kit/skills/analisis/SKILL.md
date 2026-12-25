---
name: analisis
description: Memodelkan alur proses, peran, status, dan data dari kebutuhan sebuah fitur dengan diagram Mermaid, lalu memeriksa kelengkapannya sebelum gerbang 1.
disable-model-invocation: true
argument-hint: "<nama-fitur>"
---

# Tahap 1: Analisis

Fitur: $ARGUMENTS

Baca `docs/fitur/<nama-fitur>/kebutuhan.md`. Bila belum ada, minta pengguna menjalankan `/ena-lab-dev-kit:kebutuhan` dulu dan berhenti.

Hasil: `docs/fitur/<nama-fitur>/analisis.md`. Isinya proses bisnis, bukan rancangan teknis. Pembacanya pemilik proses, jadi jangan menyebut tabel, endpoint, atau framework.

## Boleh dilewati atau tidak

Analisis boleh dilewati hanya kalau perubahan tidak menyentuh alur kerja, peran, status, maupun data. Bila begitu, isi `analisis.md` dengan `Dilewati:` dan alasannya. Bila ragu, jangan dilewati.

## Model yang dibuat

Buat hanya model yang menjawab pertanyaan nyata, masing-masing diberi penjelasan satu atau dua kalimat:

1. **Alur sekarang dan alur usulan** (`flowchart`). Tandai perbedaannya. Setiap langkah punya satu pemilik.
2. **Peran dan hak** (tabel). Baris adalah tindakan, kolom adalah peran, isinya boleh, tidak, atau hanya miliknya sendiri.
3. **Perubahan status** (`stateDiagram-v2`) bila ada data yang berpindah status. Sebutkan siapa yang boleh memindahkan, syaratnya, dan apakah bisa kembali.
4. **Data utama dan hubungannya** (`erDiagram`) memakai istilah bisnis.
5. **Keadaan khusus** (tabel): batal, terlambat, bersamaan, orangnya berhalangan, sistem lain mati.

Satu diagram paling banyak sekitar 15 kotak. Bila lebih, pecah per bagian. BPMN formal dibuat hanya kalau diminta untuk dokumen resmi.

## Pemeriksaan

1. Tulis tabel "Pasangan aturan dan kriteria" di akhir `analisis.md`. Setiap aturan bisnis, setiap kalimat syarat di dalamnya, dan setiap baris tabel hak punya kriteria penerimaan, termasuk untuk yang ditolak. Yang tidak punya pasangan ditulis sebagai celah.
2. Jalankan agent `ena-lab-dev-kit:analysis-reviewer` dengan nama folder fiturnya. Beri dokumennya saja, bukan pendapatmu.
3. Perbaiki temuan yang jawabannya sudah ada di kebutuhan. Temuan yang butuh keputusan ditanyakan ke pengguna. Yang belum terjawab ditandai `[PERLU DIJAWAB: ...]`.
4. Bila jawabannya mengubah kebutuhan, perbarui `kebutuhan.md` juga supaya keduanya tidak bertentangan.

Di chat biasa agent tidak tersedia. Kerjakan pemeriksaannya sendiri dan katakan bahwa belum ada pemeriksa terpisah.

## Selesai

Laporkan temuan yang diperbaiki dan keputusan yang masih ditunggu. Minta pemilik proses membaca `kebutuhan.md` dan `analisis.md`, terutama tabel hak dan keadaan khusus. Bila benar, mereka mengetik `/ena-lab-dev-kit:setujui 1 <nama-fitur>`. Lalu berhenti.
