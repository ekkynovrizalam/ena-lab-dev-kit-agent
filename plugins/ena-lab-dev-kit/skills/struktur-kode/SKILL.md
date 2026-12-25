---
name: struktur-kode
description: Menjaga kode tetap terpisah menurut tanggung jawab dan mudah diubah. Pakai saat merencanakan file baru, menulis atau memperbesar kode, memisahkan file yang terlalu besar, atau memeriksa struktur.
user-invocable: false
---

# Struktur kode

Kode menjadi kusut karena tanggung jawab bercampur dan ketergantungannya ke segala arah. File yang panjang adalah gejalanya. Memotong file tanpa memisahkan tanggung jawab hanya memindahkan kekusutan.

## Batas ukuran

Batasnya ada di `ukuranFile` pada `.claude/dev-kit.json`, bawaannya 300 baris berisi. Aturan arsitektur di `AGENTS.md` selalu didahulukan.

- **Mendekati batas, sekitar 80%:** tentukan pemisahannya sebelum menambah kode.
- **Melewati batas:** pisahkan sekarang. Gerbang 3 menolak file ini.
- **File lama yang sudah melewati batas:** tidak boleh bertambah. Taruh kode baru di file sendiri, dan pindahkan satu bagian yang memang disentuh fitur ini.
- Jangan mengakali angka dengan memadatkan baris, menghapus penjelasan yang berguna, menaikkan batas, atau menambah pengecualian. Bila sebuah file memang wajar panjang, misalnya tabel data, jelaskan dan biarkan manusia mengubah profilnya.

## Kapan dipisah, berapa pun ukurannya

- Penjelasan satu kalimat tentang file itu memerlukan kata "dan".
- Dua bagian berubah karena alasan atau permintaan orang yang berbeda.
- Aturan bisnis bercampur dengan tampilan, akses database, atau format permintaan.
- Test sebuah aturan harus menyiapkan banyak hal yang tidak berhubungan.

Sebaliknya, jangan memisahkan yang selalu berubah bersama. Sepuluh file kecil yang harus dibuka bersamaan sama kusutnya dengan satu file besar.

## Cara memisahkan

1. Daftar tanggung jawab di file itu, lalu kelompokkan fungsi yang memakai data yang sama.
2. Ikuti lapisan yang sudah ada di project. Jangan memperkenalkan pola baru hanya untuk satu file.
3. Beri nama menurut isinya, misalnya `hitung-denda`. Hindari `utils`, `helper`, `common`, `bagian2`, dan `lanjutan`.
4. Pastikan arah ketergantungannya satu. Bila dua file saling mengimpor, batasnya salah.
5. Buka hanya yang dipakai dari luar.
6. Pada kode lama, pastikan ada test untuk perilaku sekarang sebelum memindahkan apa pun.
7. Pindahkan tanpa mengubah perilaku, jalankan test, lalu serahkan sebagai commit terpisah dari fitur baru. Reviewer tidak bisa membaca pemindahan dan perubahan yang bercampur.

## Di dalam file

- Satu fungsi mengerjakan satu hal. Periksa ulang bila lebih dari sekitar 40 baris atau lebih dari tiga tingkat percabangan.
- Tolak keadaan yang salah di awal, supaya alur utamanya lurus.
- Parameter benar/salah yang mengubah jalannya fungsi biasanya berarti dua fungsi.
- Keadaan bersama yang bisa diubah dari mana saja dihindari. Efek samping dikumpulkan di tepi.
- Salinan ketiga dari aturan yang sama disatukan. Kemiripan bentuk saja bukan alasan untuk menyatukan.
- Jangan membuat abstraksi untuk kebutuhan yang belum ada.

## Saat memeriksa

Sebutkan tanggung jawab yang bercampur beserta barisnya, akibat nyatanya saat kode diubah, dan usulan pemisahannya. Ukuran yang lolos batas belum berarti strukturnya baik.
