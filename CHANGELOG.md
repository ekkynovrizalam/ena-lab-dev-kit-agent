# Catatan perubahan

## 0.3.1

- Claude menanyakan letak repo pasangan dan tidak mencarinya sendiri di komputer pengguna
- Membuka folder di luar repo harus seizin pengguna, juga di mode otomatis
- `siapkan` memasang larangan membaca di luar repo di `.claude/settings.json`, sehingga tetap berlaku saat plugin tidak aktif
- Bila perintah plugin tidak dikenali, `AGENTS.md` menyuruh Claude berhenti
- Cara memasang plugin supaya selalu aktif di satu komputer

## 0.3.0

- Backend dan frontend bisa direncanakan bersama: satu kebutuhan, analisis, dan rencana di repo induk
- Perintah `sambungkan` menyalin dokumen yang sudah disetujui ke repo pasangan
- `kontrak.md` wajib untuk fitur bersama dan dikunci di gerbang 2
- Agent hanya boleh membaca repo terkait, tidak mengubahnya
- Mode terpisah tetap berjalan seperti sebelumnya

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
