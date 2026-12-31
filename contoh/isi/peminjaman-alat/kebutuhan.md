# Kebutuhan: Peminjaman alat

Lingkup: bersama

## Masalah

Laboran mencatat peminjaman alat di buku, sehingga sulit tahu alat mana yang sedang keluar dan siapa peminjamnya.

## Pengguna

Laboran, yaitu petugas yang menyerahkan dan menerima kembali alat. Mahasiswa tidak memakai aplikasi ini.

## Kebutuhan

- **FR-1** Laboran melihat daftar alat beserta jumlah yang tersedia.
- **FR-2** Laboran mencatat peminjaman satu alat oleh satu mahasiswa.
- **FR-3** Laboran mengunduh riwayat peminjaman sebagai file Excel.

## Kriteria penerimaan

- **KP-1** Daftar alat memuat nama, jumlah total, dan jumlah tersedia, diurutkan menurut nama.
- **KP-2** Peminjaman yang berhasil mengurangi jumlah tersedia sebanyak satu.
- **KP-3** Alat yang jumlah tersedianya nol tidak bisa dipinjam, dan laboran melihat alasannya.
- **KP-4** NIM wajib diisi dan terdiri dari 8 sampai 12 angka.
- **KP-5** Riwayat terunduh sebagai file .xlsx berisi nama alat, NIM, dan waktu pinjam.

## Di luar lingkup

Pengembalian alat, denda, dan login.
