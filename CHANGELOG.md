# Catatan perubahan

## 0.8.0

- Perintah `pantau` membuka papan Antre, Diproses, dan Selesai untuk semua fitur dan repo. Halamannya memuat ulang sendiri
- Langkah di dalam setiap PR dicatat selama `bangun`, dan tampil di papan serta `status.md`
- Sesi yang terputus ditandai. Perintah tahap berikutnya memberi tahu Claude langkah terakhir, file terakhir, dan perubahan yang belum di-commit

## 0.7.1

- `setujui` menerima nomor gerbang sebelum atau sesudah nama fitur
- Bila `setujui 1` atau `setujui 2` diketik di repo pasangan, pesannya menyebut folder project inti tempat perintah itu harus diketik
- Skill menyebutkan bentuk perintah `setujui` yang tepat dan tempat mengetiknya
- Agent harus meminta izin sebelum menghapus atau memindahkan dokumen fitur, juga di mode otomatis

## 0.7.0

- Repo pasangan mengambil dokumen yang disetujui dari project inti secara otomatis saat `bangun`, `uji`, `review`, atau `lihat` diketik. `sambungkan` hanya dipakai untuk memulihkan salinan yang telanjur diubah
- `siapkan` menanyakan folder project lain, perannya, dan project intinya sekali saja, lalu mengenalkannya ke repo pasangan
- Dokumen yang masih ditulis di project inti, misalnya hasil uji, tidak lagi menahan repo pasangan

## 0.6.0

- `bangun` dan `setujui 3` mengenali PR-nya sendiri. Nama PR hanya ditulis bila ingin mendahulukan PR lain
- Setelah sebuah PR digabung, `bangun` memilih PR berikutnya dan membuat branch-nya
- `status.md` berisi status semua PR, dengan isi yang sama di setiap repo, dan diperbarui setiap kali perintah dev-kit diketik
- PR yang digabung di GitHub terbaca sendiri, tanpa `git fetch` manual

## 0.5.0

- Urutan PR dijaga di semua repo: `bangun` berhenti bila prasyaratnya belum digabung, dan `setujui 3` berhenti bila PR belum boleh digabung
- Tabel "Urutan kerja" di `rencana.md` punya kolom "Mulai setelah" dan "Gabung setelah", dan diperiksa di gerbang 2
- `bangun` dan `setujui 3` memakai nama PR, misalnya `BE-1`
- `lihat` menampilkan urutan dan status PR di semua repo
- Rencana yang disetujui sebelum versi ini tetap jalan, dengan peringatan bahwa urutannya tidak diperiksa

## 0.4.0

- Perintah `lihat` membuka semua diagram, mockup, dan dokumen fitur sebagai satu halaman di browser, tanpa internet
- `analisis` wajib punya diagram use case dan proses bisnis dengan satu lajur per pelaku
- `rencana` memilih diagram teknis sesuai kebutuhan fitur: urutan, komponen, data, status, atau kelas
- `rencana` membuat mockup layar dan menunggu tanggapan sebelum rencana diselesaikan. Mockup dikunci di gerbang 2 dan ikut tersalin oleh `sambungkan`
- Diagram yang rusak dan mockup yang berisi skrip ditolak sebelum disetujui
- Dokumen yang dihapus setelah disetujui sekarang ketahuan
- Fitur yang gerbangnya sudah disetujui tidak terpengaruh

## 0.3.4

- File otomatis dari Finder dan Windows Explorer, misalnya `.DS_Store`, tidak lagi menahan gerbang dan tidak ikut di-commit

## 0.3.3

- `setujui` dan `sambungkan` kembali berjalan di repo yang memakai larangan membaca di luar repo. Sejak 0.3.1, larangan itu ikut menahan skrip plugin
- Pemeriksaan gerbang di `rencana`, `bangun`, `uji`, dan `review` dijalankan hook saat pengguna mengetik perintah, jadi tidak lagi bergantung pada izin atau pada agent
- Hasil persetujuan langsung tampil di layar

## 0.3.2

- Pengaman wilayah mengenali folder pengaturan Claude yang diganti lewat `CLAUDE_CONFIG_DIR`, sehingga file milik Claude sendiri dan izin di pengaturan akun itu tidak ditanyakan lagi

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
