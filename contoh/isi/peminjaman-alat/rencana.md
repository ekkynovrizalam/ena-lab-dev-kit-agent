# Rencana: Peminjaman alat

Backend adalah server HTTP Node tanpa framework, dengan data di memori. Frontend adalah halaman web tanpa framework. Keduanya diuji dengan `node --test`.

## Urutan kerja

| PR | Repo | Isi | Kriteria | Mulai setelah | Gabung setelah | Sakelar |
| --- | --- | --- | --- | --- | --- | --- |
| BE-1 | be-contoh | Daftar alat dan pencatatan peminjaman | KP-1, KP-2, KP-3, KP-4 | - | - | - |
| BE-2 | be-contoh | Unduh riwayat sebagai Excel | KP-5 | BE-1 | - | - |
| FE-1 | fe-contoh | Halaman daftar alat | KP-1, KP-3 | - | - | - |
| FE-2 | fe-contoh | Formulir peminjaman dan tombol unduh | KP-2, KP-3, KP-4, KP-5 | FE-1 | - | - |

## File per PR

| PR | File |
| --- | --- |
| BE-1 | `src/alat.js`, `src/peminjaman.js`, `src/server.js`, `test/peminjaman.test.js` |
| BE-2 | `src/riwayat.js`, `src/server.js`, `test/riwayat.test.js` |
| FE-1 | `src/daftar.js`, `src/api.js`, `test/daftar.test.js` |
| FE-2 | `src/formulir.js`, `src/api.js`, `test/formulir.test.js` |

## Potongan

- **BE-1:** hitung jumlah tersedia, lalu `GET /alat`, lalu `POST /peminjaman` beserta penolakannya.
- **BE-2:** susun isi riwayat, lalu `GET /peminjaman/riwayat.xlsx`. Cara membuat file .xlsx belum ditentukan di rencana ini.
- **FE-1:** ambil data lewat `src/api.js`, lalu tampilkan daftar, keadaan kosong, dan keadaan gagal memuat.
- **FE-2:** formulir dengan pemeriksaan NIM, pesan alat habis, dan tautan unduh.

Frontend bekerja dengan jawaban tiruan yang mengikuti `kontrak.md`.
