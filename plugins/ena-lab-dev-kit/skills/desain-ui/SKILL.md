---
name: desain-ui
description: Arah tampilan saat merancang, membuat, mengubah, atau memeriksa layar, komponen, warna, huruf, atau tata letak. Menjaga tampilan khas project dan mencegah ciri generik buatan AI.
user-invocable: false
---

# Desain UI

Tampilan generik muncul karena keputusan desain diserahkan ke kebiasaan. Ambil keputusan dari `DESIGN.md` dan layar yang sudah ada.

## Sebelum membuat

1. Baca `DESIGN.md`. Bila belum ada, katakan, lalu simpulkan arah dari tema dan layar yang ada. Jangan mengarang identitas baru.
2. Cari komponen dan token yang sudah ada. Membuat yang baru perlu alasan.
3. Tentukan satu hal terpenting di layar. Ukuran, posisi, dan warna mengikuti urutan pentingnya, bukan dibagi rata.
4. Tentukan kepadatannya. Layar kerja yang dibuka setiap hari perlu banyak informasi yang mudah dipindai. Layar yang dibuka sekali perlu bimbingan.

## Ciri generik yang ditolak

- Semua isi dibungkus kartu membulat dengan bayangan yang sama. Pakai tabel, daftar, garis, atau jarak bila lebih cocok.
- Gradasi ungu-biru, efek kaca, cahaya, dan hiasan lain yang tidak punya fungsi.
- Label kecil huruf kapital di atas setiap judul.
- Baris tiga atau empat angka besar di atas dashboard, padahal tidak ada keputusan yang diambil dari angka itu.
- Ikon di setiap judul dan tombol, atau emoji sebagai ikon.
- Semua teks di tengah, semua jarak sama, dan semua sudut membulat sama.
- Animasi masuk di setiap bagian.
- Kalimat promosi seperti "Kelola tugasmu dengan mudah". Tulis yang bisa dilakukan di layar itu.
- Warna status yang berbeda-beda di tiap layar.

Pola di atas boleh dipakai bila `DESIGN.md` memang memintanya.

## Saat membuat

- Warna, huruf, jarak, dan sudut memakai token, bukan angka lepas.
- Satu warna utama untuk tindakan utama. Warna status punya arti tetap dan selalu disertai teks atau ikon.
- Hierarki dibangun dari ukuran, tebal, dan jarak sebelum menambah kotak atau warna.
- Angka di tabel rata kanan dengan lebar digit sama. Teks panjang punya aturan potong.
- Contoh data memakai istilah dan panjang teks yang wajar untuk bidangnya, termasuk nama yang sangat panjang dan daftar kosong. Jangan memakai data orang sungguhan.
- Ikuti kebiasaan platformnya. Pola web tidak dipindah mentah ke aplikasi ponsel, dan sebaliknya.
- Periksa di lebar layar terkecil dan terbesar yang didukung, serta mode gelap bila ada.

## Setelah jadi

Lihat tangkapan layar hasil sebenarnya, bandingkan dengan `DESIGN.md` dan layar lain di aplikasi, lalu jawab:

1. Apakah hal terpenting terlihat lebih dulu?
2. Apa yang bisa dihapus tanpa mengurangi fungsi? Hapus.
3. Bila logonya diganti, apakah layar ini masih terasa milik project ini?

Bila tidak bisa melihat hasilnya, katakan bahwa tampilannya belum diperiksa. Keputusan desain baru yang akan dipakai lagi diusulkan masuk ke `DESIGN.md`.
