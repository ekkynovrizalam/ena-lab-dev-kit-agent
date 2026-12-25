---
name: ux-layar
description: Pedoman kemudahan pakai saat merancang, membuat, mengubah, atau memeriksa layar, formulir, alur, navigasi, pesan kesalahan, atau aksesibilitas.
user-invocable: false
---

# UX layar

Yang dinilai adalah apakah orang bisa menyelesaikan tugasnya, bukan apakah layarnya terlihat lengkap.

## Saat merancang

Untuk setiap layar, tulis:

1. pemakainya, perangkatnya, dan keadaannya saat memakai, misalnya berdiri di lab dengan satu tangan;
2. satu tugas utama;
3. jumlah langkah dari membuka aplikasi sampai tugas selesai, dibanding cara sekarang;
4. informasi yang dibutuhkan untuk memutuskan, dan yang bisa disembunyikan;
5. apa yang terjadi setelah selesai.

Kurangi langkah sebelum memperindah. Isi otomatis yang sudah diketahui sistem, ingat pilihan terakhir, dan sediakan tindakan massal untuk pekerjaan berulang.

## Semua keadaan layar

| Keadaan | Yang harus ada |
| --- | --- |
| Memuat | Bentuk isi yang akan muncul; tombol tidak bisa ditekan dua kali |
| Kosong | Alasannya dan tindakan pertama. Bedakan "belum ada data" dan "tidak cocok dengan filter" |
| Gagal | Apa yang terjadi, apakah data tersimpan, dan cara mencoba lagi |
| Tanpa izin | Penjelasan dan siapa yang bisa memberi akses, tanpa membocorkan isi data |
| Koneksi putus | Isian tidak hilang; jelas mana yang belum terkirim |
| Sebagian berhasil | Mana yang berhasil dan mana yang belum |
| Sangat banyak | Pencarian, filter, atau halaman |

## Formulir

- Tanyakan hanya yang dipakai. Tandai isian yang opsional bila sebagian besar wajib.
- Label selalu terlihat, bukan hanya teks contoh di dalam kotak.
- Pesan salah berada di dekat isiannya dan menyebut cara memperbaikinya. Periksa setelah pengguna selesai mengisi, bukan saat baru mengetik.
- Jenis papan ketik dan pengisian otomatis sesuai isiannya.
- Data tidak hilang saat gagal kirim, kembali, atau sesi habis.

## Umpan balik dan tindakan berbahaya

- Setiap tindakan memberi hasil yang terlihat. Yang lama memberi kemajuan.
- Utamakan tombol urungkan. Konfirmasi dipakai hanya untuk yang tidak bisa dibalik, dan menyebut objek serta akibatnya.
- Tulisan tombol menyebut tindakannya: "Hapus tugas", bukan "OK".

## Bahasa

Pakai istilah pemakai dari `kebutuhan.md`, satu istilah untuk satu hal. Kode kesalahan boleh ada untuk pelaporan, tetapi bukan sebagai pesan utama.

## Aksesibilitas

- Kontras teks minimal 4,5:1, dan 3:1 untuk teks besar serta batas komponen.
- Area sentuh minimal 48 × 48 dp di Android dan 44 × 44 pt di iOS.
- Setiap kontrol punya nama untuk pembaca layar. Fokus terlihat, dan urutannya masuk akal.
- Arti tidak hanya disampaikan lewat warna.
- Layar tetap terpakai saat ukuran teks diperbesar.

## Saat memeriksa

Jalankan alur utama sebagai pemakainya, lalu setiap keadaan di atas. Tulis temuan sebagai hambatan: siapa, saat melakukan apa, terhambat oleh apa, dan usulannya. Urutkan menurut akibatnya bagi pemakai.

Penilaian ini tidak menggantikan uji dengan pemakai sungguhan. Sertakan dua sampai empat tugas yang perlu dicoba langsung oleh mereka.
