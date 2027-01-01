---
name: siapkan
description: Menyiapkan project agar memakai alur ena-lab-dev-kit. Membaca repo lalu mengusulkan profil, atau membantu memilih stack bila project masih kosong. Dijalankan sekali per repo.
disable-model-invocation: true
argument-hint: "[catatan singkat tentang project]"
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/cek-profil.mjs") Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/cek-ukuran.mjs" --semua) Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/kenalkan.mjs")
---

# Siapkan project

Catatan pengguna: $ARGUMENTS

Hasil akhir: `.claude/dev-kit.json`, `AGENTS.md`, `CLAUDE.md`, `.claude/settings.json`, `TRACKER.md`, dan `DESIGN.md` bila project punya layar. Contohnya ada di `${CLAUDE_PLUGIN_ROOT}/template/`.

## 1. Kenali keadaannya

Baca README, manifest paket, konfigurasi test dan lint, konfigurasi CI, struktur folder, dan file aturan AI yang sudah ada. Jangan membuka `.env` atau file kredensial lain.

Baca hanya repo yang sedang dibuka. Jangan mencari repo lain, plugin, atau file lain di komputer pengguna, termasuk dengan `ls ..` atau `find`. Bila butuh folder di luar repo, tanyakan letaknya, sebutkan untuk apa, dan tunggu jawabannya.

Bila profil sudah ada, pertahankan isinya dan kerjakan hanya yang diminta pengguna atau yang dilaporkan `cek-profil.mjs`.

Lalu selesaikan bagian ini sebelum hal lain, karena semua fitur nanti bergantung padanya:

1. Baca `.claude/dev-kit.local.json` bila ada. Bila isinya memuat `induk`, repo ini sudah dikenalkan oleh project intinya. Jangan bertanya lagi: salin entri itu ke `repoTerkait` di profil dengan `"induk": true`, sebutkan ke pengguna, lalu lanjut.
2. Bila tidak ada, tanyakan satu kali: "Apakah aplikasi ini punya folder project lain yang terpisah, misalnya frontend atau aplikasi HP? Bila ada, sebutkan foldernya dan perannya, serta mana yang jadi project inti." Usulkan backend sebagai project inti. Di sanalah kebutuhan, analisis, dan rencana dibuat.
3. Tulis jawabannya di `repoTerkait`: `nama`, `peran`, dan `jalur` relatif. Bila project intinya adalah folder yang lain, beri entri itu `"induk": true`.

- **Sudah ada kode:** lanjut ke langkah 2.
- **Masih kosong:** kerjakan bagian "Project baru" dulu.

## 2. Usulkan profil

Isi `dev-kit.json` dari bukti di repo. Untuk setiap isian, sebutkan file yang menjadi dasarnya. Yang tidak ada buktinya ditanyakan, bukan ditebak:

- siapa penyetuju tiap gerbang (email Git);
- data apa yang tidak boleh masuk ke sesi Claude;
- level ASVS. Usulkan 2, dan 3 untuk bagian yang sangat sensitif seperti login dan hak akses admin;
- plugin dan konektor yang diizinkan;
- folder project lain dari langkah 1. Bila tidak ada, isi `repoTerkait` dengan daftar kosong. Bila ada dan repo ini project intinya, tidak perlu meminta pengguna mengetik `/add-dir`: izin bacanya disiapkan otomatis oleh dev-kit setelah kedua repo memakai dev-kit. Letak yang berbeda di satu komputer ditulis di `.claude/dev-kit.local.json` dengan bentuk `{"repoTerkait": {"<nama>": "<jalur>"}}`, dan file itu dimasukkan ke `.gitignore`.

Untuk `ukuranFile`, mulai dari 300 baris berisi. Jalankan `node "${CLAUDE_PLUGIN_ROOT}/scripts/cek-ukuran.mjs" --semua` untuk melihat file yang sudah melewatinya, lalu usulkan angka lain hanya bila kebiasaan stack-nya memang berbeda. Pakai `khusus` untuk folder tertentu dan `kecuali` untuk file buatan mesin. File lama yang besar tidak perlu didaftarkan, karena pemeriksanya membandingkan dengan branch utama. Bila lint project bisa membatasi kerumitan dan panjang fungsi, usulkan aturannya juga.

Untuk `versi`, isi hanya versi alat yang tidak tertulis di file project atau CI, misalnya `{"flutter": "3.38.2"}`. File seperti `.fvmrc`, `.nvmrc`, dan alur kerja CI dibaca otomatis saat `uji`.

Jalankan perintah test dan lint yang kamu usulkan. Catat hasil sebenarnya, termasuk bila gagal. Kegagalan lama bukan untuk diperbaiki sekarang; laporkan saja.

## 3. Tulis aturan project

- `AGENTS.md` paling banyak 200 baris: tujuan aplikasi, struktur, aturan arsitektur, cara menjalankan, istilah bisnis, dan larangan. Tulis hanya yang tidak bisa disimpulkan dari kode.
- `CLAUDE.md` cukup berisi `@AGENTS.md`. Bila sudah ada isinya, usulkan pemindahan dan tunggu persetujuan.
- `.claude/settings.json`: gabungkan larangan dari template dengan isi yang sudah ada. Jangan menghapus izin milik tim. `blockReadsOutsideWorkingDirectories` membuat Claude tidak bisa membaca folder di luar area kerjanya, juga saat plugin tidak aktif. Folder project yang dikenal ditambahkan dev-kit sendiri di `.claude/settings.local.json`, yang tidak ikut di-commit.
- `DESIGN.md`: isi dari token, tema, dan komponen yang benar-benar ada. Minta dua atau tiga tangkapan layar aplikasi yang disukai tim sebagai arah.

Jangan menimpa file yang sudah ada tanpa menunjukkan perubahannya dulu.

## 4. Periksa dan serahkan

Jalankan `node "${CLAUDE_PLUGIN_ROOT}/scripts/cek-profil.mjs"` dan perbaiki sampai benar. Bila `repoTerkait` terisi, jalankan `node "${CLAUDE_PLUGIN_ROOT}/scripts/kenalkan.mjs"`. Skrip itu menulis satu file yang tidak ikut di-commit di repo pasangan, supaya repo itu tahu project intinya; sebutkan ini ke pengguna sebelum menjalankannya. Lalu laporkan:

1. isi profil dalam bahasa sederhana;
2. hasil test dan lint saat ini, serta file terbesar yang perlu dicicil pemisahannya;
3. celah yang tidak bisa dijaga plugin: proteksi branch utama, review wajib di GitHub, dan pemisahan kredensial production;
4. perintah Git untuk meng-commit file ini. File aturan AI di-commit manusia, karena isinya mengatur apa yang boleh dilakukan agent. Bila `.claude/settings.json` dari versi lama masih menolak `git commit` dan `git push`, sebutkan dua baris itu untuk dihapus pengguna.

## Project baru

1. Tanyakan masalah yang diselesaikan, siapa pemakainya, perkiraan jumlah pengguna, perangkat yang dipakai, sistem lain yang harus terhubung, tempat server, kemampuan tim, dan tenggatnya. Ajukan paling banyak tiga pertanyaan sekaligus.
2. Bandingkan dua atau tiga pilihan stack dalam satu tabel: kecocokan dengan kebutuhan, kemampuan tim, biaya operasional, keamanan bawaan, dan risikonya. Periksa versi stabil dan masa dukungannya di dokumentasi resmi.
3. Rekomendasikan satu pilihan beserta alasannya. Manusia yang memutuskan.
4. Catat keputusannya di `docs/keputusan/0001-stack.md`: konteks, pilihan, keputusan, dan akibatnya.
5. Setelah disetujui, buat kerangka sekecil mungkin yang sudah punya test, lint, dan CI. Lanjutkan ke langkah 2.
