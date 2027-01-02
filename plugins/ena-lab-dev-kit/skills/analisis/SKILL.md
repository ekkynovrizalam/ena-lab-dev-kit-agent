---
name: analisis
description: Memodelkan alur proses, peran, status, dan data dari kebutuhan sebuah fitur dengan teks, tabel, dan flowchart bila perlu, lalu memeriksa kelengkapannya sebelum gerbang 1.
disable-model-invocation: true
argument-hint: "<nama-fitur>"
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/cek-gambar.mjs" *) Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/catat-temuan.mjs" *)
---

# Tahap 1: Analisis

Fitur: $ARGUMENTS

Baca `docs/fitur/<nama-fitur>/kebutuhan.md`. Bila belum ada, minta pengguna menjalankan `/ena-lab-dev-kit:kebutuhan` dulu dan berhenti.

Hasil: `docs/fitur/<nama-fitur>/analisis.md`. Isinya proses bisnis, bukan rancangan teknis. Pembacanya pemilik proses, jadi jangan menyebut tabel, endpoint, atau framework.

## Boleh dilewati atau tidak

Analisis boleh dilewati hanya kalau perubahan tidak menyentuh alur kerja, peran, status, maupun data. Bila begitu, isi `analisis.md` dengan `Dilewati:` dan alasannya. Bila ragu, jangan dilewati.

## Model yang dibuat

Pakai [template](template-analisis.md). Dokumennya dibaca pemilik proses, jadi utamakan kalimat pendek dan tabel. Diagram hanya pelengkap.

1. **Proses**. Tulis singkat alur sekarang, alur usulan, dan perbedaannya. Sebutkan semua pelaku, termasuk jadwal otomatis dan sistem lain. Setiap langkah punya satu pemilik.
2. **Peran dan hak** (tabel). Baris adalah tindakan, kolom adalah peran, isinya boleh, tidak, atau hanya miliknya sendiri. Bila hak tidak berubah, cukup tulis satu kalimat.
3. **Perubahan status** (tabel) bila ada data yang berpindah status: dari, ke, siapa yang boleh, syaratnya, dan apakah bisa kembali.
4. **Data utama** (daftar singkat) bila ada data baru atau berubah, memakai istilah bisnis.
5. **Keadaan khusus** (tabel, selalu ada): batal, terlambat, bersamaan, orangnya berhalangan, sistem lain mati. Tulis yang memang bisa terjadi di fitur ini.

### Diagram

Ikuti baris `Diagram:` di `kebutuhan.md`. Bila baris itu tidak ada, tentukan sendiri tanpa mengubah `kebutuhan.md`: satu flowchart bila alurnya bercabang atau berpindah antar orang, selain itu tanpa diagram. Bila analisis menunjukkan pilihan itu kurang tepat, usulkan perubahannya ke pengguna dengan alasan satu kalimat, jangan menambah diagram diam-diam.

- **Flowchart proses** (`flowchart TD`): alur usulan saja. Pemilik langkah ditulis di dalam kotaknya, misalnya `A["Kaur lab: setujui"]`, tanpa `subgraph`.
- **Use case** (`usecase`): pelaku dan tindakannya, tanpa langkah kecil.
- **Perubahan status** (`stateDiagram-v2`), **hubungan data** (`erDiagram`), **alur layar** (`flowchart LR`): letakkan di bagian yang sesuai.

Setiap diagram paling banyak sekitar 10 kotak, berisi yang utama saja, dengan satu kalimat penjelasan di atasnya. Tulisan yang memuat tanda kurung atau titik dua diberi tanda kutip ganda.

Bila ada diagram, jalankan `node "${CLAUDE_PLUGIN_ROOT}/scripts/cek-gambar.mjs" <nama-fitur>` dan perbaiki gambar yang ditolak.

## Pemeriksaan

1. Tulis tabel "Pasangan aturan dan kriteria" di akhir `analisis.md`. Setiap aturan bisnis, setiap kalimat syarat di dalamnya, dan setiap baris tabel hak punya kriteria penerimaan, termasuk untuk yang ditolak. Yang tidak punya pasangan ditulis sebagai celah.
2. Jalankan agent `ena-lab-dev-kit:analysis-reviewer` dengan nama folder fiturnya. Beri dokumennya saja, bukan pendapatmu.
3. Perbaiki temuan yang jawabannya sudah ada di kebutuhan. Temuan yang butuh keputusan ditanyakan ke pengguna. Yang belum terjawab ditandai `[PERLU DIJAWAB: ...]`.
4. Bila jawabannya mengubah kebutuhan, perbarui `kebutuhan.md` juga supaya keduanya tidak bertentangan.

Masalah di luar fitur ini yang ditemukan sambil menganalisis ditempatkan menurut skill `temuan`, bukan ditambahkan ke `analisis.md`.

Di chat biasa agent tidak tersedia. Kerjakan pemeriksaannya sendiri dan katakan bahwa belum ada pemeriksa terpisah.

## Selesai

Laporkan temuan yang diperbaiki dan keputusan yang masih ditunggu. Minta pemilik proses mengetik `/ena-lab-dev-kit:lihat <nama-fitur>`. Dokumennya tampil di browser. Yang paling perlu diperiksa adalah alur usulan, tabel hak, dan keadaan khusus. Bila benar, mereka mengetik `/ena-lab-dev-kit:setujui 1 <nama-fitur>`. Lalu berhenti.
