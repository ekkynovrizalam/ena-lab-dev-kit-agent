---
name: temuan
description: Aturan menempatkan hal yang ditemukan di tengah bangun, uji, review, analisis, atau rencana, misalnya bug, celah, atau usulan yang tidak ada di rencana PR. Pakai begitu ada temuan seperti itu, sebelum menulisnya di mana pun atau memperbaikinya.
user-invocable: false
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/catat-temuan.mjs" *)
---

# Menempatkan temuan

Semua temuan di luar rencana PR dicatat di satu tempat, supaya tidak tercecer di dokumen dan branch yang berbeda. Daftar gabungannya ada di `TEMUAN.md`, dengan isi yang sama di setiap branch dan repo.

## Tentukan tempatnya

| Keadaan | Yang dilakukan |
| --- | --- |
| Kode PR ini sendiri yang salah atau belum memenuhi kriterianya | Bukan temuan. Diperbaiki di branch yang sama, dan ditulis di `hasil-uji.md` atau `hasil-review.md` |
| Di luar rencana PR, dan PR ini tidak benar atau tidak aman tanpa itu, termasuk celah lama yang diperparah PR ini | `--sifat wajib --asal branch-ini`. Dikerjakan di branch baru dari branch ini, lalu digabung kembali |
| Masalah berbahaya yang sudah ada di branch utama sebelum PR ini, dan tidak diperparah PR ini | `--sifat wajib --asal branch-utama`. Dikerjakan di branch baru dari branch utama, supaya bisa dirilis tanpa menunggu fitur. Fiturnya juga tidak menunggu: yang ditahan hanya penggabungan ke branch utama, yaitu PR akhir, atau PR ini bila langsung ke sana |
| Berguna, tetapi PR ini bisa selesai tanpanya | `--sifat catat`. Dicatat saja, dan tidak menahan apa pun |
| Menambah atau mengubah kebutuhan | `--sifat catat`, lalu usulkan sebagai fitur baru lewat `kebutuhan` |

Usulkan tempatnya dengan satu kalimat alasan, dan biarkan pengguna mengoreksi. Bila ragu antara wajib dan catat, tanyakan sekali. Jangan mengerjakan temuan di branch PR.

## Mencatat

Periksa dulu daftarnya, supaya temuan yang sama tidak dicatat dua kali: `node "${CLAUDE_PLUGIN_ROOT}/scripts/catat-temuan.mjs" daftar`

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/catat-temuan.mjs" catat <nama-fitur> --judul "<singkat>" --jenis <kebenaran|keamanan|struktur|layar|rencana|lain> --sifat <wajib|catat> --asal <branch-ini|branch-utama> --ringkasan "<masalah, akibat, dan arah perbaikan>"
```

- Bila perbaikannya di repo lain, tambahkan `--repo <nama repo>`. Jangan membuka atau mengubah repo itu.
- Untuk mengubah: `... ubah <nomor> --sifat catat`, `--status selesai`, atau `--status batal`. Menurunkan temuan wajib menjadi catat atau batal hanya atas permintaan pengguna.
- File di `docs/temuan/` dan `TEMUAN.md` tidak ditulis langsung.
- Temuan keamanan yang masih terbuka ditulis ringkasannya saja. Rinciannya disampaikan di chat.

Di dokumen lain cukup sebut nomornya, misalnya "dicatat sebagai T-1a2b". Jangan menyalin isinya.

Setelah mencatat temuan wajib dengan asal `branch-utama` di PR yang digabung ke branch fitur, lanjutkan PR-nya. Sampaikan nomornya, bahwa yang ditahan adalah PR akhir, dan bahwa perbaikannya bisa diserahkan ke worker dengan `/ena-lab-dev-kit:koordinasi <nomor>`.

Setelah mencatat temuan wajib yang menahan PR ini, commit kode yang sudah ada bila memang ada yang belum di-commit, lalu minta pengguna mengetik `/ena-lab-dev-kit:bangun <nama-fitur>`. Dev-kit menyimpan hasil uji, hasil review, dan catatan temuannya, lalu membuat branch-nya sendiri. Temuan yang hanya dicatat tidak perlu commit.
