---
name: rencana
description: Menyusun rencana teknis sebuah fitur, yaitu kontrak API, data, layar, keamanan, dan daftar test, setelah kebutuhannya disetujui di gerbang 1.
disable-model-invocation: true
argument-hint: "<nama-fitur>"
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/cek-gambar.mjs" *) Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/catat-temuan.mjs" *)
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
5. Bila fitur mengubah layar, buat mockup dulu, seperti di bawah, dan tunggu tanggapan pengguna.
6. Tulis `rencana.md` beserta diagram teknis yang dibutuhkan, sesuai [panduan diagram](panduan-diagram.md).
7. Jalankan `node "${CLAUDE_PLUGIN_ROOT}/scripts/cek-gambar.mjs" <nama-fitur>` dan perbaiki gambar yang ditolak.

## Mockup layar

Tampilan lebih murah diubah di mockup daripada di kode. Gerbang 2 menolak fitur yang punya layar tetapi tidak punya mockup.

1. Buat satu file per layar di `docs/fitur/<nama-fitur>/mockup/`, misalnya `01-daftar-tugas.html`, dari [template](template-mockup.html). Isi `<title>` dengan nama layarnya.
2. Ambil warna, huruf, jarak, dan sudut dari `DESIGN.md`, lalu tiru susunan layar serupa yang sudah ada di kode. Untuk fitur bersama, pakai milik repo yang punya layar. Bila `DESIGN.md` belum ada, pakai tema di kode dan katakan.
3. Tampilkan setiap keadaan yang memang bisa terjadi berdampingan: berisi, kosong, memuat, gagal, dan tanpa izin. Di atas tiap keadaan, tulis namanya dan nomor kriteria yang dijawabnya.
4. Pakai contoh data yang wajar dan bukan data orang sungguhan. Sertakan nama yang panjang.
5. File hanya berisi HTML dan CSS: tanpa skrip, tautan keluar, atau gambar dari luar. Gambar memakai SVG.
6. Bila susunannya masih bisa diperdebatkan, buat dua pilihan yang benar-benar berbeda, sebutkan untung ruginya, dan rekomendasikan satu. Pilihan yang tidak dipakai dihapus.
7. Minta pengguna mengetik `/ena-lab-dev-kit:lihat <nama-fitur>`, lalu **berhenti dan tunggu tanggapannya**. Sarankan menunjukkannya ke calon pemakai. Setelah disepakati, baru lanjutkan rencananya.

Mockup menunjukkan susunan, isi, dan tulisan. Hasil akhirnya mengikuti komponen asli di kode, jadi beda kecil pada huruf dan jarak itu wajar.

Bila fitur tidak mengubah tampilan apa pun, tulis `Mockup: tidak perlu, <alasan>` di bagian "Layar".

## Bila lingkupnya bersama

Satu rencana mencakup semua repo. Baca repo terkait di jalur yang disebutkan di atas, termasuk `AGENTS.md`, `DESIGN.md`, dan profilnya, tetapi jangan mengubah apa pun di sana. Bila repo itu tidak ditemukan, berhenti dan tanyakan letaknya; jangan mencarinya di komputer pengguna. Izin bacanya sudah disiapkan otomatis. Hanya bila tetap ditolak, minta pengguna mengetik `/add-dir <folder>`. Jangan menjalankan `git fetch`, `git checkout`, atau perintah lain yang mengubah keadaan repo itu.

1. Jalankan `planner` sekali untuk setiap repo, dengan jalur repo itu.
2. Tulis `kontrak.md` sesuai [template](template-kontrak.md). Isinya harus cukup lengkap supaya kedua sisi bisa bekerja tanpa saling menunggu: contoh permintaan dan jawaban, kolom yang boleh kosong, dan setiap kode kesalahan. File ini wajib untuk gerbang 2.
3. Di `rencana.md`, pisahkan "Struktur file", "Daftar test", dan "Urutan kerja" menurut repo.
4. Buat PR dengan irisan yang sama di kedua repo bila bisa, supaya satu kemampuan selesai di BE dan FE berdekatan. Isi prasyaratnya di tabel "Urutan kerja". Setiap kriteria punya repo yang menanggung test-nya; kriteria yang baru terbukti setelah keduanya tersambung masuk ke uji gabungan di staging.
5. Tulis urutan rilisnya. Pengguna bisa memakai aplikasi versi lama setelah server diperbarui, jadi perubahan server harus tetap cocok dengan versi lama sampai aplikasinya selesai diperbarui.

## Yang harus terjawab

- **Pendekatan:** cara paling sederhana yang memenuhi semua kriteria. Sebutkan satu alternatif dan alasan tidak dipilih.
- **Kontrak:** setiap endpoint atau antarmuka baru, bentuk masukan dan keluaran, kode kesalahan, dan siapa yang boleh memanggil. Tandai perubahan yang merusak pemakai lama.
- **Data:** perubahan skema, indeks, dan migrasi. Migrasi harus punya cara mundur, dan data lama harus disebut nasibnya. Pada tabel yang ramai, jelaskan cara menghindari penguncian lama.
- **Sistem lain:** kontraknya, batas waktu tunggu, percobaan ulang, dan apa yang dilihat pengguna saat sistem itu mati.
- **Bersamaan:** apa yang mencegah data ganda atau saling menimpa.
- **Jejak audit:** perubahan mana yang dicatat, beserta pelaku dan waktunya.
- **Test:** setiap `KP-n` punya minimal satu test. Setiap larangan di tabel hak punya test penolakan.
- **Urutan kerja:** potongan kecil yang masing-masing tidak merusak branch utama. Potongan bukan PR: satu PR boleh berisi beberapa potongan.
- **Pecah PR seperlunya:** setiap PR menambah putaran uji, review, persetujuan, dan merge. Mulai dari satu PR per repo. Pisahkan hanya bila bagiannya berguna dan aman dirilis sendiri, atau bila gabungannya terlalu besar untuk direview sekali baca, kira-kira di atas 400 baris di luar test dan file hasil generator. Bagian yang harus dirilis bersama dan ukurannya kecil digabung menjadi satu PR. Tulis alasan setiap pemisahan di bawah tabel, beserta perkiraan ukurannya. Bila satu repo punya beberapa PR, semuanya dikumpulkan di branch fitur dan masuk branch utama sekali lewat PR akhir. PR akhir itu ditambahkan dev-kit sendiri, jadi jangan ditulis di tabel.
- **Supaya bisa dikerjakan bersamaan:** isi kolom PR di tabel "Struktur file" dengan semua PR yang mengubah file itu. PR yang tidak saling menunggu sebaiknya tidak mengubah file yang sama. Bila PR-nya memang lebih dari satu, susun menjadi beberapa jalur dan bukan satu rantai panjang. Jangan menambah PR hanya supaya bisa bersamaan, dan jangan menghapus prasyarat yang memang perlu.
- **Prasyarat antar-PR:** isi kolom tabel "Urutan kerja" dengan tepat, karena `bangun` dan `setujui 3` memeriksanya di semua repo dan berhenti bila prasyaratnya belum digabung.
  - Nama PR memakai singkatan repo dan nomor, misalnya `BE-1` dan `FE-1`. Kolom "Repo" berisi `nama` di profil repo ini atau nama di `repoTerkait`.
  - "Mulai setelah" hanya untuk yang benar-benar tidak bisa dikerjakan tanpa PR itu, misalnya memakai tabel atau komponen yang belum ada. Kontrak yang belum dibuat server bukan alasan menunggu, karena sisi pemanggil bisa memakai tiruan.
  - "Gabung setelah" untuk yang boleh dikerjakan sekarang tetapi rusak bila dirilis lebih dulu, misalnya layar yang memanggil API baru tanpa sakelar.
  - Tulis `-` bila tidak menunggu apa pun. Prasyarat di luar kode, misalnya cron atau akun bot, ditulis di bagian rilis.
- **Rilis:** untuk setiap PR, apakah aman bila ikut rilis ke production besok? Branch utama bisa dirilis kapan saja oleh fitur lain. Yang harus menunggu aplikasi atau tim lain diberi sakelar fitur yang bawaannya mati, memakai cara yang sudah ada di project. Celah keamanan yang sudah terbuka di branch utama tidak ikut menunggu di branch fitur: catat sebagai temuan wajib dengan asal `branch-utama` menurut skill `temuan`, supaya diperbaiki dan dirilis sendiri.
- **Test penting di CI:** test untuk pengiriman ganda, transaksi, hak akses, dan migrasi harus berjalan di CI. Bila butuh database, rencanakan database sementara di CI. Test yang hanya dijalankan di laptop tidak menjaga perubahan berikutnya.
- **Pembatas permintaan:** dihitung per siapa. Bila semua permintaan datang dari satu perantara, misalnya webhook, batas per alamat pengirim bisa dihabiskan satu orang.
- **Struktur file:** file baru dan tanggung jawab masing-masing dalam satu kalimat. Bila perubahan menyentuh file yang sudah besar, sebutkan bagian yang dipisah lebih dulu.
- **Library baru:** alasan, lisensi, dan keadaan pemeliharaannya. Utamakan yang sudah ada di project.

Bila rencana memperbaiki celah keamanan yang masih terbuka, tulis perilaku benar yang dituju dan test-nya. Letak celah dan cara menyerangnya disampaikan di chat, karena dokumen ini masuk riwayat Git sebelum celahnya tertutup.

Keputusan arsitektur yang sulit dibalik dicatat di bagian "Keputusan" beserta alasannya. Setelah disetujui, manusia bisa menyalinnya ke `docs/keputusan/`.

Masalah lama yang ditemukan saat membaca kode ditempatkan menurut skill `temuan`. Periksa juga `TEMUAN.md` bila ada, dan masukkan ke rencana hanya yang memang bagian dari fitur ini.

Pertanyaan bisnis yang muncul di tahap ini tidak dijawab sendiri. Tandai `[PERLU DIJAWAB: ...]` dan tanyakan.

## Selesai

Minta pengguna mengetik `/ena-lab-dev-kit:lihat <nama-fitur>` untuk meninjau diagram dan mockupnya. Ringkas dalam bahasa sederhana: apa yang berubah, risiko terbesar, dan dua atau tiga keputusan yang paling perlu dilihat manusia. Bila disetujui, penanggung jawab teknis mengetik `/ena-lab-dev-kit:setujui 2 <nama-fitur>`. Untuk fitur bersama, repo pasangannya mengambil dokumen itu sendiri saat `bangun` diketik di sana. Lalu berhenti, jangan mulai menulis kode.
