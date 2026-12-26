# Analisis: Pengingat tugas yang tenggatnya hari ini

Sumber: [kebutuhan.md](./kebutuhan.md). Nomor AB dan KP di bawah merujuk ke dokumen itu.

## 1. Alur sekarang dan alur usulan

### Sekarang

Tidak ada langkah yang memberi tahu laboran sebelum tenggat lewat. Semuanya bergantung pada ingatan laboran.

```mermaid
flowchart TD
  A["Aplikasi: tugas rutin dibuat"] --> B{"Laboran: ingat membuka daftar tugas?"}
  B -- Ya --> C["Laboran: mengerjakan dan mengirim hasil"]
  B -- Tidak --> D["Aplikasi: tugas ditandai terlambat"]
  D --> C
  C --> E["Kaur lab: memeriksa hasil"]
```

### Usulan

Langkah bertanda **BARU** adalah perbedaannya. Cara mengerjakan, mengirim, dan memeriksa tugas tidak berubah. Di luar gambar ini, tugas harian tidak lagi dibuat pada akhir pekan dan hari libur (AB-13).

```mermaid
flowchart TD
  A["Aplikasi: pukul 08.00 dan 14.00, cari tugas tenggat hari ini yang belum dikerjakan (BARU)"] --> B{"Aplikasi: ada penanggung jawab yang masih laboran? (BARU)"}
  B -- Tidak --> C["Aplikasi: masukkan ke pesan kaur lab (BARU)"]
  B -- Ya --> D{"Aplikasi: Telegram laboran terhubung memakai kode? (BARU)"}
  D -- Ya --> E["Aplikasi: kirim satu pesan ke laboran (BARU)"]
  D -- "Tidak, namanya belum sampai ke kaur lab hari ini" --> C
  D -- "Tidak, namanya sudah sampai hari ini" --> K["Aplikasi: tidak diulang (BARU)"]
  C --> F["Aplikasi: kirim satu pesan ke kaur lab (BARU)"]
  F --> G["Kaur lab: menunjuk atau mengingatkan laboran"]
  E -- "Terkirim" --> I["Laboran: mengerjakan dan mengirim hasil"]
  E -- "Gagal sampai 1 jam: disebut di waktu kirim berikutnya" --> C
  G --> I
  I --> J["Kaur lab: memeriksa hasil"]
```

## 2. Peran dan hak

Pengelola aplikasi adalah orang yang merawat aplikasi, bukan peran yang dipakai sehari-hari di dalamnya.

| Tindakan | Laboran | Kaur lab | Pengelola aplikasi | Peran lain |
| --- | --- | --- | --- | --- |
| Menghubungkan akun Telegram (wajib memakai kode) | Hanya miliknya sendiri | Hanya miliknya sendiri | Tidak | Hanya miliknya sendiri |
| Memutus hubungan Telegram lewat aplikasi | Hanya miliknya sendiri | Hanya miliknya sendiri | Tidak | Hanya miliknya sendiri |
| Memutus hubungan Telegram lewat bot | Hanya akun Telegram yang dipegangnya | Hanya akun Telegram yang dipegangnya | Tidak | Hanya akun Telegram yang dipegangnya |
| Melihat pemberitahuan menghubungkan ulang di aplikasi | Hanya miliknya sendiri | Hanya miliknya sendiri | Tidak | Tidak |
| Menerima pengingat tugas yang punya penanggung jawab | Hanya miliknya sendiri | Tidak | Tidak | Tidak |
| Menerima daftar tugas yang belum diambil siapa pun | Tidak | Boleh | Tidak | Tidak |
| Mengetahui siapa yang belum terhubung ke Telegram | Hanya miliknya sendiri | Boleh, lewat pesan | Tidak | Hanya miliknya sendiri |
| Melihat catatan pengiriman | Tidak | Tidak | Boleh | Tidak |
| Mengubah catatan pengiriman | Tidak | Tidak | Tidak | Tidak |
| Melihat catatan hubungan Telegram | Tidak | Tidak | Boleh | Tidak |
| Mengubah catatan hubungan Telegram | Tidak | Tidak | Tidak | Tidak |
| Menghapus hubungan Telegram orang yang sudah keluar | Tidak | Tidak | Boleh | Tidak |
| Menambah atau menghapus hari libur | Boleh, tercatat | Boleh, tercatat | Tidak | Tidak |
| Melihat catatan perubahan hari libur | Tidak, tetapi tindakannya terlihat di log aktivitas | Tidak, tetapi tindakannya terlihat di log aktivitas | Boleh | Tidak |
| Melihat log aktivitas (sudah ada) | Boleh, orang ditampilkan sebagai ID | Boleh, orang ditampilkan sebagai ID | Tidak lewat aplikasi | Tidak |
| Mengubah catatan perubahan hari libur | Tidak | Tidak | Tidak | Tidak |
| Melihat angka tepat waktu per laboran | Hanya miliknya sendiri | Boleh | Boleh | Tidak |

Memutus lewat bot tidak memerlukan masuk ke aplikasi. Siapa pun yang memegang akun Telegram-nya bisa menghentikan pesan ke akun itu, termasuk orang yang salah terhubung (AB-15).

## 3. Status tugas dan pengingat

Fitur ini hanya membaca status tugas dan tidak pernah mengubahnya, jadi tidak ada perpindahan status baru.

| Keadaan tugas yang tenggat hari ini | Diingatkan? | Kepada |
| --- | --- | --- |
| Belum diambil siapa pun | Ya | Kaur lab |
| Sudah punya penanggung jawab, belum dikirim | Ya | Penanggung jawab |
| Dikembalikan kaur lab untuk diperbaiki | Ya | Penanggung jawab |
| Jam tenggatnya sudah lewat, tetapi masih hari yang sama | Ya, dengan tanda "sudah lewat" | Penanggung jawab, atau kaur lab bila belum diambil |
| Menunggu persetujuan | Tidak | - |
| Selesai | Tidak | - |
| Dibatalkan (belum bisa dilakukan untuk tugas rutin di aplikasi sekarang) | Tidak | - |

## 4. Hubungan akun Telegram

### Perpindahan status

Bagian ini berubah: akun lama harus dihubungkan ulang, dan setiap perpindahan dicatat (AB-16, KP-57).

```mermaid
stateDiagram-v2
  state "Belum terhubung" as Belum
  state "Terhubung cara lama" as Lama
  state "Terhubung memakai kode" as Kode
  [*] --> Belum
  [*] --> Lama : sudah terhubung sebelum fitur dipakai
  Belum --> Kode : kode benar
  Lama --> Kode : hubungkan ulang, kode benar
  Kode --> Kode : ganti akun Telegram, kode benar
  Lama --> Belum : diputus atau diambil alih
  Kode --> Belum : diputus atau diambil alih
```

| Status | Pengingat tugas | Kabar peminjaman ruangan | Pemberitahuan di aplikasi (laboran dan kaur lab) |
| --- | --- | --- | --- |
| Belum terhubung | Tidak | Tidak | Hanya bila dulu terhubung cara lama dan belum dihubungkan ulang |
| Terhubung cara lama | Tidak, dianggap belum terhubung | Ya, tanpa kode akses pintu | Ya, sampai dihubungkan ulang |
| Terhubung memakai kode | Ya | Ya, lengkap | Tidak |

| Perpindahan | Yang boleh | Syarat | Bisa kembali? |
| --- | --- | --- | --- |
| Menghubungkan atau menghubungkan ulang | Pemilik akun aplikasi | Kode miliknya benar, belum dipakai, belum lewat 15 menit | Ya, dengan memutus. Tidak bisa kembali ke cara lama |
| Memutus | Pemilik akun aplikasi, pemegang akun Telegram lewat bot, atau pengelola aplikasi bila orangnya sudah keluar | Akun sedang terhubung | Ya, dengan kode baru |
| Diambil alih | Pengguna lain yang memegang akun Telegram itu | Pengguna lain itu memakai kode miliknya sendiri yang benar | Ya, dengan kode baru |

### Alur menghubungkan memakai kode

```mermaid
flowchart TD
  A["Pengguna: masuk ke aplikasi, pilih hubungkan Telegram"] --> B["Aplikasi: tampilkan kode sekali pakai, berlaku 15 menit"]
  B --> C["Pengguna: buka tautan bot dan tekan Start, atau kirim kodenya ke bot"]
  C --> D{"Aplikasi: kode benar dan masih berlaku?"}
  D -- "Tidak, atau tanpa kode (BARU: selalu ditolak)" --> F["Aplikasi: tolak dan jelaskan caranya; hubungan lama tidak berubah (BARU)"]
  F --> A
  D -- Ya --> G["Aplikasi: lepaskan hubungan lama pengguna itu dan akun Telegram itu, bila ada (BARU)"]
  G --> E["Aplikasi: hubungkan akun dan catat kejadiannya (BARU)"]
  E --> H["Aplikasi: bot membalas dan menyebut kedua kegunaannya (BARU)"]
```

## 5. Data utama dan hubungannya

Satu pengingat adalah satu pesan untuk satu penerima pada satu waktu kirim, dan bisa memuat banyak tugas. Satu orang punya paling banyak satu hubungan Telegram, dan sebaliknya (AB-14). Catatan pengiriman dan catatan hubungan disimpan 1 tahun (KP-21, KP-62).

```mermaid
erDiagram
  ORANG ||--o{ TUGAS : "bertanggung jawab atas"
  ORANG ||--o| HUBUNGAN_TELEGRAM : "punya"
  ORANG ||--o{ CATATAN_HUBUNGAN : "hubungannya berubah"
  ORANG ||--o{ PENGINGAT : "menerima"
  PENGINGAT }o--o{ TUGAS : "memuat"
  PENGINGAT ||--|| CATATAN_PENGIRIMAN : "dicatat dalam"
```

## 6. Keadaan khusus

| Keadaan | Yang terjadi | Dasar |
| --- | --- | --- |
| Tugas dikirim sebelum pukul 14.00 | Tidak ada di pesan pukul 14.00 | AB-3, KP-2, KP-3 |
| Tugas dialihkan ke laboran lain | Pengingat berikutnya ke penanggung jawab baru | AB-4, KP-7 |
| Laboran cuti atau izin | Tetap diingatkan sampai perpanjangan disetujui atau tugas dialihkan | AB-8, KP-15, KP-16 |
| Laboran belum terhubung, atau masih terhubung cara lama, dan punya tugas yang harus diingatkan | Disebut di pesan kaur lab, sekali sehari | AB-7, AB-12, KP-13, KP-24, KP-25, KP-45 |
| Pesan kaur lab yang menyebut laboran itu gagal terkirim | Laboran itu disebut lagi di pesan berikutnya pada hari yang sama | AB-7, KP-56 |
| Pengiriman dijalankan dua kali atau bersamaan | Penerima tetap mendapat satu pesan | KP-9, KP-26 |
| Pesan ke satu orang gagal | Orang lain tetap menerima, kegagalan dicatat. Dicoba lagi sampai 1 jam, lalu kaur lab diberi tahu pada waktu kirim berikutnya | AB-9, KP-10, KP-35, KP-36 |
| Tugas harian, atau mingguan tanpa pilihan hari, bertenggat otomatis di akhir pekan | Tidak diingatkan ke siapa pun | AB-2, KP-17, KP-18, KP-28 |
| Tugas bulanan, atau mingguan yang harinya dipilih, jatuh di akhir pekan atau hari libur | Tetap dibuat, diingatkan, dan dihitung di target | AB-2, AB-13, KP-44 |
| Tenggat dipindah ke akhir pekan oleh atau dengan persetujuan kaur lab | Diingatkan | AB-2, KP-27 |
| Tugas tidak jadi dikerjakan | Kaur lab mengubah tenggatnya dan memberi tahu pengelola aplikasi supaya tidak dihitung di target | Hasil yang diharapkan |
| Pesan kaur lab yang menyebut laboran gagal dikirimi juga gagal | Nama itu diulang di pesan berikutnya | AB-9, KP-71 |
| Hari libur salah didaftarkan | Tugas harian hari itu tidak dibuat; pelakunya bisa ditelusuri di catatan | AB-17, KP-69 |
| Orang yang terhubung sudah keluar | Pengelola aplikasi menghapus hubungannya paling lambat 1 bulan | AB-18, KP-72 |
| Kaur lab belum terhubung atau berhalangan | Tidak ada pengganti. Pesan yang tidak bisa dikirim hanya tercatat. Risiko: tugas yang belum diambil bisa tidak diketahui siapa pun | AB-10, KP-37 |
| Penanggung jawab sudah bukan laboran | Ia tidak dikirimi, tugasnya masuk ke pesan kaur lab | AB-4, KP-32 |
| Hari libur yang terdaftar di pengaturan aplikasi | Seperti akhir pekan | AB-2, KP-33, KP-34 |
| Akhir pekan atau hari libur yang terdaftar | Tugas harian baru tidak dibuat; tugas lembur dibuat sendiri oleh kaur lab | AB-13, KP-42, KP-44 |
| Akun terhubung sebelum fitur ini dipakai | Tidak menerima pengingat sampai dihubungkan ulang. Pemberitahuan tampil terus di aplikasi dan dikirim satu kali lewat Telegram. Kabar peminjaman ruangan tetap jalan tanpa kode akses pintu | AB-12, KP-45 sampai KP-49, KP-60, KP-66 |
| Kaur lab sendiri masih terhubung cara lama | Dianggap belum terhubung: pesannya tidak terkirim dan hanya tercatat | AB-10, AB-12, KP-37, KP-47 |
| Akun cara lama diputus tanpa dihubungkan ulang | Pemberitahuan di aplikasi tetap tampil | AB-12, KP-63 |
| Pesan pukul 14.00 ke laboran gagal | Kaur lab diberi tahu pada pukul 08.00 hari berikutnya, walaupun itu akhir pekan | AB-9 |
| Kode dikirim dari grup | Ditolak | AB-1, AB-11, KP-64 |
| Nama laboran tidak tertulis karena pesan kaur lab terlalu panjang | Belum dianggap disebut | AB-7, KP-65 |
| Pengguna mengganti akun Telegram | Akun baru menggantikan yang lama setelah kodenya benar | AB-14, KP-50, KP-52 |
| Akun Telegram yang sama dihubungkan ke pengguna lain | Pindah ke pengguna baru; pengguna lama menjadi belum terhubung dan diberi tahu di aplikasi | AB-14, KP-51, KP-68 |
| Pengguna memutus hubungan lewat aplikasi atau bot | Semua pesan ke akun itu berhenti, termasuk kabar peminjaman ruangan. Bila lewat bot, penggunanya diberi tahu di aplikasi | AB-15, KP-53, KP-58, KP-68 |
| Mencoba memutus milik orang lain, atau memutus akun yang tidak terhubung | Tidak ada hubungan yang berubah | AB-15, KP-54, KP-59 |
| Daftar tugas terlalu panjang untuk satu pesan | Tetap satu pesan, dengan jumlah tugas yang tidak tertulis | AB-6, KP-55 |
| Hari libur belum didaftarkan | Dianggap hari biasa: tugas harian dibuat dan diingatkan | AB-2, AB-13 |
| Menghubungkan Telegram tanpa kode, atau kodenya salah atau kedaluwarsa | Ditolak, bot menjelaskan caranya | AB-11, KP-39, KP-40 |

## 7. Celah yang tersisa

Tidak ada keputusan yang masih ditunggu. Yang diterima apa adanya:

- Target 80% dihitung di luar aplikasi oleh pengelola aplikasi, sehingga tidak punya kriteria penerimaan.
- Kaur lab tidak punya pengganti (AB-10).
- Tugas mingguan yang harinya tidak dipilih tidak pernah diingatkan sampai kaur lab memilih harinya (AB-2).


## 8. Pasangan aturan dan kriteria

| Aturan | Kriteria |
| --- | --- |
| AB-1 pesan pribadi | KP-22 |
| AB-2 waktu kirim, akhir pekan, hari libur | KP-1, KP-2, KP-12, KP-17, KP-18, KP-19, KP-27, KP-28, KP-33, KP-34 |
| AB-3 tugas yang diingatkan | KP-1, KP-2, KP-3, KP-6, KP-8, KP-31 |
| AB-4 penanggung jawab | KP-4, KP-7, KP-32 |
| AB-5 belum diambil | KP-5 |
| AB-6 satu pesan per penerima | KP-1, KP-3, KP-9, KP-23, KP-26, KP-55 |
| AB-7 laboran belum terhubung | KP-13, KP-14, KP-24, KP-25, KP-45, KP-56, KP-65 |
| AB-8 perpanjangan | KP-15, KP-16 |
| AB-9 gagal terkirim | KP-10, KP-35, KP-36, KP-71 |
| AB-10 kaur lab tanpa pengganti | KP-37 |
| AB-11 wajib kode | KP-38, KP-39, KP-40, KP-64 |
| AB-12 akun lama | KP-45 sampai KP-49, KP-60, KP-63, KP-66, KP-67 |
| AB-13 tugas harian | KP-42, KP-43, KP-44 |
| AB-14 satu akun satu pengguna | KP-50, KP-51, KP-52, KP-68 |
| AB-15 memutus hubungan | KP-53, KP-54, KP-58, KP-59, KP-68 |
| AB-16 catatan hubungan | KP-57, KP-61, KP-62 |
| AB-17 perubahan hari libur | KP-69, KP-70 |
| AB-18 orang yang sudah keluar | KP-72 |
| AB-19 log aktivitas | KP-73, KP-74 |
| AB-20 log tanpa nama | KP-75 |
| Catatan pengiriman | KP-20, KP-21, KP-29, KP-30 |
| Tiket keluhan tidak termasuk | KP-11 |
