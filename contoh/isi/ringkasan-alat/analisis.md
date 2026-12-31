# Analisis: Ringkasan alat

## Use case

```mermaid
usecase
actor Laboran
Laboran --> Lihat("Melihat ringkasan alat")
```

## Proses bisnis

```mermaid
flowchart LR
subgraph L[Laboran]
A[Membuka ringkasan]
D[Membaca jumlahnya]
end
subgraph S[Sistem]
B[Menghitung jenis dan unit]
end
A --> B --> D
```

## Data

Tidak ada data baru. Jumlahnya dihitung dari daftar alat yang sudah ada.
