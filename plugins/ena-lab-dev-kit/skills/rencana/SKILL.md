---
name: rencana
description: Menyusun rencana teknis sebuah fitur, yaitu kontrak API, data, layar, keamanan, dan daftar test, setelah kebutuhannya disetujui di gerbang 1.
disable-model-invocation: true
argument-hint: "<nama-fitur>"
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../../scripts/cek-gerbang.mjs" *)
---

# Tahap 2: Rencana

!`node "${CLAUDE_SKILL_DIR}/../../scripts/cek-gerbang.mjs" 1 $0`

Permintaan lengkap: $ARGUMENTS

Hasil: `rencana.md` di folder fitur, sesuai [template](template-rencana.md). Tahap ini tidak mengubah kode, migrasi, atau kontrak.

## Langkah

1. Baca `kebutuhan.md`, `analisis.md`, `.claude/dev-kit.json`, `AGENTS.md`, dan `docs/keputusan/`.
2. Jalankan agent `ena-lab-dev-kit:planner` untuk mencari kode yang terkait, pola yang sudah dipakai, dan dampak perubahannya.
3. Periksa sendiri jalur file dan nama fungsi yang disebut planner sebelum memakainya.
4. Pakai skill `keamanan` dan `struktur-kode`. Bila project punya layar, pakai juga `ux-layar` dan `desain-ui`.
5. Tulis `rencana.md`.

## Yang harus terjawab

- **Pendekatan:** cara paling sederhana yang memenuhi semua kriteria. Sebutkan satu alternatif dan alasan tidak dipilih.
- **Kontrak:** setiap endpoint atau antarmuka baru, bentuk masukan dan keluaran, kode kesalahan, dan siapa yang boleh memanggil. Tandai perubahan yang merusak pemakai lama.
- **Data:** perubahan skema, indeks, dan migrasi. Migrasi harus punya cara mundur, dan data lama harus disebut nasibnya. Pada tabel yang ramai, jelaskan cara menghindari penguncian lama.
- **Sistem lain:** kontraknya, batas waktu tunggu, percobaan ulang, dan apa yang dilihat pengguna saat sistem itu mati.
- **Bersamaan:** apa yang mencegah data ganda atau saling menimpa.
- **Jejak audit:** perubahan mana yang dicatat, beserta pelaku dan waktunya.
- **Test:** setiap `KP-n` punya minimal satu test. Setiap larangan di tabel hak punya test penolakan.
- **Urutan kerja:** potongan kecil yang masing-masing bisa di-review dan tidak merusak branch utama. Kelompokkan menjadi beberapa PR.
- **Rilis:** untuk setiap PR, apakah aman bila ikut rilis ke production besok? Branch utama bisa dirilis kapan saja oleh fitur lain. Yang harus menunggu aplikasi atau tim lain diberi sakelar fitur yang bawaannya mati, memakai cara yang sudah ada di project. Perbaikan celah keamanan yang sedang terbuka menjadi PR pertama dan tidak menunggu bagian lain.
- **Test penting di CI:** test untuk pengiriman ganda, transaksi, hak akses, dan migrasi harus berjalan di CI. Bila butuh database, rencanakan database sementara di CI. Test yang hanya dijalankan di laptop tidak menjaga perubahan berikutnya.
- **Pembatas permintaan:** dihitung per siapa. Bila semua permintaan datang dari satu perantara, misalnya webhook, batas per alamat pengirim bisa dihabiskan satu orang.
- **Struktur file:** file baru dan tanggung jawab masing-masing dalam satu kalimat. Bila perubahan menyentuh file yang sudah besar, sebutkan bagian yang dipisah lebih dulu.
- **Library baru:** alasan, lisensi, dan keadaan pemeliharaannya. Utamakan yang sudah ada di project.

Keputusan arsitektur yang sulit dibalik dicatat di bagian "Keputusan" beserta alasannya. Setelah disetujui, manusia bisa menyalinnya ke `docs/keputusan/`.

Pertanyaan bisnis yang muncul di tahap ini tidak dijawab sendiri. Tandai `[PERLU DIJAWAB: ...]` dan tanyakan.

## Selesai

Ringkas dalam bahasa sederhana: apa yang berubah, risiko terbesar, dan dua atau tiga keputusan yang paling perlu dilihat manusia. Bila disetujui, penanggung jawab teknis mengetik `/ena-lab-dev-kit:setujui 2 <nama-fitur>`. Lalu berhenti, jangan mulai menulis kode.
