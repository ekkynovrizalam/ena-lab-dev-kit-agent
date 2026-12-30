---
name: paralel
description: Menyiapkan folder kerja terpisah supaya PR atau fitur lain bisa dikerjakan bersamaan di terminal kedua, setelah memeriksa kodenya, atau menghapus folder yang sudah selesai.
disable-model-invocation: true
argument-hint: "<nama-fitur> [PR] | tutup"
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../../scripts/catat-bersamaan.mjs" *)
---

# Kerja bersamaan

Skripnya sudah dijalankan saat pengguna mengetik perintah ini, dan hasilnya ada di konteks dengan judul `[HASIL SKRIP ena-lab-dev-kit:paralel]`. Bila judul itu tidak ada, katakan bahwa hook plugin tidak berjalan, minta pengguna memperbarui plugin lalu membuka ulang Claude, dan berhenti.

## Bila ada "PERIKSA KODE DULU"

Rencana hanya menulis urutan PR. Dua PR yang tidak saling menunggu tetap bisa mengganggu, misalnya bila yang satu memakai fungsi yang sedang diubah yang lain. Periksa ini sebelum menampilkan perintah untuk terminal baru.

1. Jalankan agent `ena-lab-dev-kit:parallel-checker`. Beri seluruh isi bagian "PERIKSA KODE DULU" dari hasil skrip, tanpa pendapatmu.
2. Buka sendiri setiap `jalur:baris` yang disebut terbukti. Yang tidak cocok dengan kodenya dipindah ke dugaan atau dibuang.
3. Simpan hasilnya supaya Claude di terminal kedua ikut membacanya: `node "${CLAUDE_SKILL_DIR}/../../scripts/catat-bersamaan.mjs" <nama-fitur> <PR> --dengan <PR lain> --simpulan aman|catatan|berurutan --terbukti "<kalimat>" --dugaan "<kalimat>"`. PR dari fitur lain ditulis `<fitur>/<PR>`. `--dengan`, `--terbukti`, dan `--dugaan` boleh diulang, dan yang kosong tidak ditulis. Jalankan terpisah untuk setiap PR lain yang simpulannya berbeda. Kalimatnya tanpa tanda kutip, backtick, dan tanda dolar.

Lalu sampaikan ke pengguna:

- **Kalimat pertama adalah simpulannya:** aman, bisa dengan catatan, atau sebaiknya berurutan, untuk PR yang mana.
- **Terbukti di kode:** yang bertemu, dengan `jalur:baris`, dan akibatnya bila dikerjakan bersamaan.
- **Masih dugaan:** apa yang diduga, kenapa, dan cara memastikannya. Jangan mencampurnya dengan yang terbukti. Bila rencana tidak menulis file per PR, katakan bahwa daftar filenya perkiraan.
- Bagian yang kosong tidak ditulis. Jangan menyebut "pasti aman": pemeriksaan ini membaca kode, bukan menjalankannya.

Bila simpulannya `berurutan`, sarankan menunggu dan sebutkan PR lain yang lebih aman bila ada. Untuk membatalkan folder yang sudah disiapkan, pengguna mengetik `/ena-lab-dev-kit:paralel tutup`. Perintah untuk terminal baru tetap ditulis di akhir, karena pengguna yang memutuskan.

## Perintah untuk terminal baru

1. Sebutkan PR atau fitur apa yang disiapkan dan di folder mana.
2. Salin seluruh perintah di bawah "BUKA TERMINAL BARU" ke satu blok kode, tanpa mengubahnya, dan minta pengguna menempelnya di terminal baru. Jangan menjalankannya sendiri.
3. Bila ada "FILE YANG SAMA", sebutkan filenya dan sarankan PR mana yang lebih baik digabung dulu.
4. Sampaikan catatan tentang dependensi, port, dan database yang ada di hasil skrip.

Untuk `tutup`, sebutkan folder yang dihapus, lalu yang dibiarkan beserta alasannya.

Setelah itu berhenti. Jangan mengubah file apa pun, jangan mengerjakan PR di folder itu dari sini, dan jangan membaca isi `.env`.
