# Analisis: <judul fitur>

## 1. Use case

<Satu kalimat: siapa memakai fitur ini dan untuk apa.>

```mermaid
usecase
direction LR
actor Peminjam
actor Kaur("Kaur lab")
systemBoundary Sistem["Peminjaman alat"]
  Ajukan("Mengajukan peminjaman")
  Cek("Memeriksa ketersediaan")
  Setujui("Menyetujui peminjaman")
  Tolak("Menolak dengan alasan")
end
Peminjam --> Ajukan
Kaur --> Setujui
Ajukan ..> : include Cek
Tolak ..> : extend Setujui
```

| Use case | Pelaku | Tujuan | Kriteria |
| --- | --- | --- | --- |
|  |  |  | KP-1 |

## 2. Proses bisnis

### Sekarang

### Usulan

<Sebutkan yang berbeda dari alur sekarang.>

```mermaid
swimlane LR
subgraph P[Peminjam]
  A[Ajukan peminjaman] 
  E[Ambil alat]
end
subgraph S[Sistem]
  B{Alat tersedia?}
  F[Beri tahu tanggal lain]
end
subgraph K[Kaur lab]
  C{Disetujui?}
end
A --> B
B -->|Tidak| F
B -->|Ya| C
C -->|Ya| E
C -->|Tidak| F
```

## 3. Peran dan hak

| Tindakan | <Peran> | <Peran> |
| --- | --- | --- |

## 4. Perubahan status

<Hapus bila tidak ada data yang berpindah status.>

## 5. Data utama dan hubungannya

## 6. Alur layar

<Hapus bila tidak ada layar.>

## 7. Keadaan khusus

| Keadaan | Yang terjadi | Kriteria |
| --- | --- | --- |

## 8. Pasangan aturan dan kriteria

| Aturan atau hak | Kriteria | Celah |
| --- | --- | --- |
