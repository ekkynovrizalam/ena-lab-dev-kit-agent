# Kontrak API: Peminjaman alat

## GET /alat

```json
[{ "id": 1, "nama": "Multimeter", "total": 3, "tersedia": 2 }]
```

## POST /peminjaman

Permintaan:

```json
{ "alatId": 1, "nim": "1301210001" }
```

| Status | Isi | Kapan |
| --- | --- | --- |
| 201 | `{ "id": 7, "alatId": 1, "nim": "1301210001", "waktu": "2027-01-04T02:00:00.000Z" }` | Berhasil |
| 400 | `{ "kode": "NIM_TIDAK_SAH", "pesan": "NIM terdiri dari 8 sampai 12 angka." }` | NIM kosong atau salah bentuk |
| 404 | `{ "kode": "ALAT_TIDAK_ADA", "pesan": "Alat tidak ditemukan." }` | `alatId` tidak dikenal |
| 409 | `{ "kode": "ALAT_HABIS", "pesan": "Semua Multimeter sedang dipinjam." }` | Tidak ada yang tersedia |

## GET /peminjaman/riwayat.xlsx

Jawaban berupa file dengan jenis `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`. Kolomnya Nama alat, NIM, dan Waktu pinjam.
