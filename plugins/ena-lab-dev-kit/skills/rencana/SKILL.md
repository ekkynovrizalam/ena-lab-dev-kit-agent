---
name: rencana
description: Menyusun rencana teknis sebuah fitur, yaitu kontrak API, data, layar, keamanan, dan daftar test, setelah kebutuhannya disetujui di gerbang 1.
disable-model-invocation: true
argument-hint: "<nama-fitur>"
---

# Tahap 2: Rencana

Hasil pemeriksaan gerbang ada di konteks dengan judul `[HASIL SKRIP ena-lab-dev-kit:rencana]`. Bila judul itu tidak ada, gerbangnya belum diperiksa: berhenti, katakan bahwa hook plugin tidak berjalan, dan minta pengguna memperbarui plugin lalu membuka ulang Claude. Jangan menjalankan skripnya sendiri sebagai pengganti.

Permintaan lengkap: $ARGUMENTS

Hasil: `rencana.md` di folder fitur, sesuai [template](template-rencana.md). Tahap ini tidak mengubah kode, migrasi, atau kontrak.

Baca hanya repo ini dan folder yang sudah diizinkan pengguna. Bila rencana bergantung pada kode di repo lain yang belum terdaftar, sebutkan apa yang perlu diperiksa, tanyakan letak foldernya, dan tunggu jawabannya. Bila pengguna tidak ingin membukanya, tulis hal itu sebagai `[PERLU DIJAWAB: ...]`, bukan dugaan.

## Langkah

1. Baca `kebutuhan.md`, `analisis.md`, `.claude/dev-kit.json`, `AGENTS.md`, dan `docs/keputusan/`.
2. Jalankan agent `ena-lab-dev-kit:planner` untuk mencari kode yang terkait, pola yang sudah dipakai, dan dampak perubahannya.
3. Periksa sendiri jalur file dan nama fungsi yang disebut planner sebelum memakainya.
4. Pakai skill `keamanan` dan `struktur-kode`. Bila project punya layar, pakai juga `ux-layar` dan `desain-ui`.
5. Tulis `rencana.md`.

## Bila lingkupnya bersama

Satu rencana mencakup semua repo. Baca repo terkait di jalur yang disebutkan di atas, termasuk `AGENTS.md`, `DESIGN.md`, dan profilnya, tetapi jangan mengubah apa pun di sana. Bila repo itu tidak ditemukan, berhenti dan tanyakan letaknya; jangan mencarinya di komputer pengguna. Bila belum bisa dibaca, minta pengguna mengetik `/add-dir <folder>`. Jangan menjalankan `git fetch`, `git checkout`, atau perintah lain yang mengubah keadaan repo itu.

1. Jalankan `planner` sekali untuk setiap repo, dengan jalur repo itu.
2. Tulis `kontrak.md` sesuai [template](template-kontrak.md). Isinya harus cukup lengkap supaya kedua sisi bisa bekerja tanpa saling menunggu: contoh permintaan dan jawaban, kolom yang boleh kosong, dan setiap kode kesalahan. File ini wajib untuk gerbang 2.
3. Di `rencana.md`, pisahkan "Struktur file", "Daftar test", dan "Urutan kerja" menurut repo.
4. Tandai PR yang bisa berjalan bersamaan dan yang harus menunggu. Setiap kriteria punya repo yang menanggung test-nya; kriteria yang baru terbukti setelah keduanya tersambung masuk ke uji gabungan di staging.
5. Tulis urutan rilisnya. Pengguna bisa memakai aplikasi versi lama setelah server diperbarui, jadi perubahan server harus tetap cocok dengan versi lama sampai aplikasinya selesai diperbarui.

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

Ringkas dalam bahasa sederhana: apa yang berubah, risiko terbesar, dan dua atau tiga keputusan yang paling perlu dilihat manusia. Bila disetujui, penanggung jawab teknis mengetik `/ena-lab-dev-kit:setujui 2 <nama-fitur>`. Untuk fitur bersama, setelah itu ketik `/ena-lab-dev-kit:sambungkan <nama-fitur>` di repo pasangannya. Lalu berhenti, jangan mulai menulis kode.
