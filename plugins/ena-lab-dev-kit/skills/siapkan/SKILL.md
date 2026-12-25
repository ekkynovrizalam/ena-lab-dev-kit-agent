---
name: siapkan
description: Menyiapkan project agar memakai alur ena-lab-dev-kit. Membaca repo lalu mengusulkan profil, atau membantu memilih stack bila project masih kosong. Dijalankan sekali per repo.
disable-model-invocation: true
argument-hint: "[catatan singkat tentang project]"
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../../scripts/cek-profil.mjs") Bash(node "${CLAUDE_SKILL_DIR}/../../scripts/cek-ukuran.mjs" --semua)
---

# Siapkan project

Catatan pengguna: $ARGUMENTS

Hasil akhir: `.claude/dev-kit.json`, `AGENTS.md`, `CLAUDE.md`, `.claude/settings.json`, `TRACKER.md`, dan `DESIGN.md` bila project punya layar. Contohnya ada di `${CLAUDE_SKILL_DIR}/../../template/`.

## 1. Kenali keadaannya

Baca README, manifest paket, konfigurasi test dan lint, konfigurasi CI, struktur folder, dan file aturan AI yang sudah ada. Jangan membuka `.env` atau file kredensial lain.

Baca hanya repo yang sedang dibuka. Jangan mencari repo lain, plugin, atau file lain di komputer pengguna, termasuk dengan `ls ..` atau `find`. Bila butuh folder di luar repo, tanyakan letaknya, sebutkan untuk apa, dan tunggu jawabannya.

Bila profil sudah ada, pertahankan isinya dan kerjakan hanya yang diminta pengguna atau yang dilaporkan `cek-profil.mjs`.

- **Sudah ada kode:** lanjut ke langkah 2.
- **Masih kosong:** kerjakan bagian "Project baru" dulu.

## 2. Usulkan profil

Isi `dev-kit.json` dari bukti di repo. Untuk setiap isian, sebutkan file yang menjadi dasarnya. Yang tidak ada buktinya ditanyakan, bukan ditebak:

- siapa penyetuju tiap gerbang (email Git);
- data apa yang tidak boleh masuk ke sesi Claude;
- level ASVS. Usulkan 2, dan 3 untuk bagian yang sangat sensitif seperti login dan hak akses admin;
- plugin dan konektor yang diizinkan;
- apakah ada repo pasangan, misalnya frontend untuk backend ini, dan **di folder mana letaknya**. Tunggu pengguna menyebutkan foldernya. Setelah itu minta pengguna mengetik `/add-dir <folder>` dan memilih supaya diingat; itulah izin membacanya. Tanyakan juga repo mana yang menjadi induk dokumen, dan usulkan backend. Tulis di `repoTerkait` dengan jalur relatif. Di repo pasangan, entri untuk repo induknya diberi `"induk": true`. Letak yang berbeda di satu komputer ditulis di `.claude/dev-kit.local.json` dengan bentuk `{"repoTerkait": {"<nama>": "<jalur>"}}`, dan file itu dimasukkan ke `.gitignore`. Bila tidak ada pasangan, isi daftar kosong.

Untuk `ukuranFile`, mulai dari 300 baris berisi. Jalankan `node "${CLAUDE_SKILL_DIR}/../../scripts/cek-ukuran.mjs" --semua` untuk melihat file yang sudah melewatinya, lalu usulkan angka lain hanya bila kebiasaan stack-nya memang berbeda. Pakai `khusus` untuk folder tertentu dan `kecuali` untuk file buatan mesin. File lama yang besar tidak perlu didaftarkan, karena pemeriksanya membandingkan dengan branch utama. Bila lint project bisa membatasi kerumitan dan panjang fungsi, usulkan aturannya juga.

Jalankan perintah test dan lint yang kamu usulkan. Catat hasil sebenarnya, termasuk bila gagal. Kegagalan lama bukan untuk diperbaiki sekarang; laporkan saja.

## 3. Tulis aturan project

- `AGENTS.md` paling banyak 200 baris: tujuan aplikasi, struktur, aturan arsitektur, cara menjalankan, istilah bisnis, dan larangan. Tulis hanya yang tidak bisa disimpulkan dari kode.
- `CLAUDE.md` cukup berisi `@AGENTS.md`. Bila sudah ada isinya, usulkan pemindahan dan tunggu persetujuan.
- `.claude/settings.json`: gabungkan larangan dari template dengan isi yang sudah ada. Jangan menghapus izin milik tim. `blockReadsOutsideWorkingDirectories` membuat Claude tidak bisa membaca folder di luar repo tanpa `/add-dir`, juga saat plugin tidak aktif.
- `DESIGN.md`: isi dari token, tema, dan komponen yang benar-benar ada. Minta dua atau tiga tangkapan layar aplikasi yang disukai tim sebagai arah.

Jangan menimpa file yang sudah ada tanpa menunjukkan perubahannya dulu.

## 4. Periksa dan serahkan

Jalankan `node "${CLAUDE_SKILL_DIR}/../../scripts/cek-profil.mjs"` dan perbaiki sampai benar. Lalu laporkan:

1. isi profil dalam bahasa sederhana;
2. hasil test dan lint saat ini, serta file terbesar yang perlu dicicil pemisahannya;
3. celah yang tidak bisa dijaga plugin: proteksi branch utama, review wajib di GitHub, dan pemisahan kredensial production;
4. perintah Git untuk meng-commit file ini. File aturan AI di-commit manusia.

## Project baru

1. Tanyakan masalah yang diselesaikan, siapa pemakainya, perkiraan jumlah pengguna, perangkat yang dipakai, sistem lain yang harus terhubung, tempat server, kemampuan tim, dan tenggatnya. Ajukan paling banyak tiga pertanyaan sekaligus.
2. Bandingkan dua atau tiga pilihan stack dalam satu tabel: kecocokan dengan kebutuhan, kemampuan tim, biaya operasional, keamanan bawaan, dan risikonya. Periksa versi stabil dan masa dukungannya di dokumentasi resmi.
3. Rekomendasikan satu pilihan beserta alasannya. Manusia yang memutuskan.
4. Catat keputusannya di `docs/keputusan/0001-stack.md`: konteks, pilihan, keputusan, dan akibatnya.
5. Setelah disetujui, buat kerangka sekecil mungkin yang sudah punya test, lint, dan CI. Lanjutkan ke langkah 2.
