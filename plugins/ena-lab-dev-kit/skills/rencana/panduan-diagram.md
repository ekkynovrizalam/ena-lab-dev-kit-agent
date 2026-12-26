# Diagram teknis

Pilih diagram dari pertanyaan yang harus dijawab, bukan dari daftar jenis UML. Fitur kecil biasanya cukup satu atau dua.

| Buat | Bila | Yang harus terbaca |
| --- | --- | --- |
| Urutan (`sequenceDiagram`) | Ada dua sistem atau lebih yang saling memanggil, pekerjaan di belakang layar, atau percobaan ulang | Jalur berhasil dan jalur gagal (`alt`), serta titik transaksi |
| Komponen (`flowchart LR` dengan `subgraph`) | Ada proses, layanan, atau koneksi baru | Yang baru dibanding yang sudah ada, dan arah panggilannya |
| Data (`erDiagram`) | Skema berubah | Tabel yang berubah dan tetangganya saja, dengan kunci dan kolom yang baru |
| Status (`stateDiagram-v2`) | Status teknis berbeda dari status bisnis di analisis, misalnya antrean kirim | Siapa atau apa yang memindahkan, dan status akhirnya |
| Kelas (`classDiagram`) | Ada beberapa tipe yang berbagi aturan dan hubungannya sulit dijelaskan dengan tabel | Tanggung jawab dan ketergantungan, bukan semua kolom |

Aturan menulis:

- Satu diagram menjawab satu pertanyaan, paling banyak sekitar 15 kotak. Letakkan satu kalimat penjelasan tepat di atasnya, karena kalimat itu ikut tampil di halaman tinjau.
- Tulisan yang memuat tanda kurung, titik dua, atau tanda kutip diberi tanda kutip ganda: `A["Kirim (ulang)"]`.
- Tandai yang baru dengan kata, bukan hanya warna.
- Diagram yang sama tidak diulang dari `analisis.md`.

Contoh urutan dengan jalur gagal:

```mermaid
sequenceDiagram
  actor P as Peminjam
  participant F as Aplikasi
  participant B as Backend
  participant D as Database
  P->>F: Ajukan peminjaman
  F->>B: POST /peminjaman
  B->>D: Kunci alat dan simpan, satu transaksi
  alt Alat masih tersedia
    D-->>B: Tersimpan
    B-->>F: 201
  else Sudah diambil orang lain
    D-->>B: Bentrok
    B-->>F: 409 dengan tanggal kosong berikutnya
  end
```
