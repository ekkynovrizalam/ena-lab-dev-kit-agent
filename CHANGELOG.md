# Catatan perubahan

## 0.2.2

Perbaikan dari uji coba fitur pertama di INGRAM:

- `kebutuhan` mengusulkan pemecahan saat cakupan melebar
- `analisis` memasangkan setiap aturan dan hak dengan kriteria
- `rencana` membagi kerja menjadi PR yang aman dirilis sendiri, mendahulukan celah keamanan, dan menaruh test penting di CI
- Panduan untuk fitur yang dipecah menjadi beberapa PR

## 0.2.1

- Perintah yang hanya menampilkan daftar tag, misalnya `git tag --sort=-creatordate`, tidak lagi diblokir

## 0.2.0

- Skill otomatis `struktur-kode`
- Batas ukuran file: diingatkan saat file ditulis dan ditahan di gerbang 3

## 0.1.0

- Perintah `siapkan`, `kebutuhan`, `analisis`, `rencana`, `bangun`, `uji`, `review`, dan `setujui`
- Skill otomatis `keamanan`, `desain-ui`, dan `ux-layar`
- Lima agent, pengaman commit, pemeriksa gerbang, dan template profil
