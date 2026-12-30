---
name: analisis
description: Memodelkan alur proses, peran, status, dan data dari kebutuhan sebuah fitur dengan diagram Mermaid, lalu memeriksa kelengkapannya sebelum gerbang 1.
disable-model-invocation: true
argument-hint: "<nama-fitur>"
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../../scripts/cek-gambar.mjs" *) Bash(node "${CLAUDE_SKILL_DIR}/../../scripts/catat-temuan.mjs" *)
---

# Tahap 1: Analisis

Fitur: $ARGUMENTS

Baca `docs/fitur/<nama-fitur>/kebutuhan.md`. Bila belum ada, minta pengguna menjalankan `/ena-lab-dev-kit:kebutuhan` dulu dan berhenti.

Hasil: `docs/fitur/<nama-fitur>/analisis.md`. Isinya proses bisnis, bukan rancangan teknis. Pembacanya pemilik proses, jadi jangan menyebut tabel, endpoint, atau framework.

## Boleh dilewati atau tidak

Analisis boleh dilewati hanya kalau perubahan tidak menyentuh alur kerja, peran, status, maupun data. Bila begitu, isi `analisis.md` dengan `Dilewati:` dan alasannya. Bila ragu, jangan dilewati.

## Model yang dibuat

Pakai [template](template-analisis.md). Gambar dibaca lebih dulu daripada teks, jadi setiap gambar harus bisa dipahami pemilik proses tanpa penjelasan lisan. Letakkan satu kalimat penjelasan tepat di atasnya.

Dua yang pertama wajib, dan gerbang 1 memeriksanya:

1. **Use case** (`usecase`). Semua pelaku, termasuk jadwal otomatis dan sistem lain, dan apa yang mereka lakukan di dalam batas fitur. Nama use case memakai kata kerja dari sisi pelaku. `include` untuk langkah yang selalu ikut, `extend` untuk yang hanya kadang terjadi. Jangan memecahnya menjadi tombol atau langkah kecil. Setiap use case punya kriteria penerimaan.
2. **Proses bisnis** (`swimlane`, satu lajur per pelaku). Gambarkan alur sekarang dan alur usulan, lalu tandai perbedaannya. Setiap langkah punya satu pemilik. Bila hanya ada satu pelaku, pakai `flowchart`.

Yang lain dibuat bila menjawab pertanyaan nyata:

3. **Peran dan hak** (tabel, selalu ada). Baris adalah tindakan, kolom adalah peran, isinya boleh, tidak, atau hanya miliknya sendiri.
4. **Perubahan status** (`stateDiagram-v2`) bila ada data yang berpindah status. Sebutkan siapa yang boleh memindahkan, syaratnya, dan apakah bisa kembali.
5. **Data utama dan hubungannya** (`erDiagram`) memakai istilah bisnis.
6. **Alur layar** (`flowchart LR`) bila ada layar. Kotaknya layar, panahnya tindakan pengguna. Tampilannya sendiri dirancang di tahap rencana.
7. **Keadaan khusus** (tabel, selalu ada): batal, terlambat, bersamaan, orangnya berhalangan, sistem lain mati.

Satu diagram paling banyak sekitar 15 kotak. Bila lebih, pecah per bagian. Tulisan yang memuat tanda kurung atau titik dua diberi tanda kutip ganda, misalnya `A["Kirim (ulang)"]`. BPMN formal dibuat hanya kalau diminta untuk dokumen resmi.

Setelah menulis, jalankan `node "${CLAUDE_SKILL_DIR}/../../scripts/cek-gambar.mjs" <nama-fitur>` dan perbaiki gambar yang ditolak.

## Pemeriksaan

1. Tulis tabel "Pasangan aturan dan kriteria" di akhir `analisis.md`. Setiap aturan bisnis, setiap kalimat syarat di dalamnya, dan setiap baris tabel hak punya kriteria penerimaan, termasuk untuk yang ditolak. Yang tidak punya pasangan ditulis sebagai celah.
2. Jalankan agent `ena-lab-dev-kit:analysis-reviewer` dengan nama folder fiturnya. Beri dokumennya saja, bukan pendapatmu.
3. Perbaiki temuan yang jawabannya sudah ada di kebutuhan. Temuan yang butuh keputusan ditanyakan ke pengguna. Yang belum terjawab ditandai `[PERLU DIJAWAB: ...]`.
4. Bila jawabannya mengubah kebutuhan, perbarui `kebutuhan.md` juga supaya keduanya tidak bertentangan.

Masalah di luar fitur ini yang ditemukan sambil menganalisis ditempatkan menurut skill `temuan`, bukan ditambahkan ke `analisis.md`.

Di chat biasa agent tidak tersedia. Kerjakan pemeriksaannya sendiri dan katakan bahwa belum ada pemeriksa terpisah.

## Selesai

Laporkan temuan yang diperbaiki dan keputusan yang masih ditunggu. Minta pemilik proses mengetik `/ena-lab-dev-kit:lihat <nama-fitur>`. Diagramnya tampil sebagai gambar di browser. Yang paling perlu diperiksa adalah use case, alur usulan, tabel hak, dan keadaan khusus. Bila benar, mereka mengetik `/ena-lab-dev-kit:setujui 1 <nama-fitur>`. Lalu berhenti.
