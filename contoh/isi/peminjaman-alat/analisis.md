# Analisis: Peminjaman alat

## Use case

```mermaid
usecase
actor Laboran
Laboran --> Lihat("Melihat daftar alat")
Laboran --> Pinjam("Mencatat peminjaman")
Laboran --> Unduh("Mengunduh riwayat")
```

## Proses bisnis

```mermaid
flowchart LR
subgraph M[Mahasiswa]
A[Meminta alat]
F[Menerima alat]
end
subgraph L[Laboran]
B[Membuka daftar alat]
C{Masih tersedia?}
D[Mencatat NIM]
E[Menjelaskan alat habis]
end
A --> B --> C
C -- ya --> D --> F
C -- tidak --> E
```

## Data

| Data | Isi |
| --- | --- |
| Alat | id, nama, total |
| Peminjaman | id, alatId, nim, waktu |

Jumlah tersedia dihitung dari total dikurangi jumlah peminjaman, jadi tidak disimpan dua kali.
