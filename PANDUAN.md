# Panduan memakai ena-lab-dev-kit

Setiap fitur melewati lima tahap. Kamu mengetik perintahnya, Claude mengerjakan, lalu Claude berhenti supaya hasilnya bisa diperiksa.

| Urutan | Ketik | Dikerjakan oleh | Hasil |
| --- | --- | --- | --- |
| 1 | `/ena-lab-dev-kit:kebutuhan pengingat-tugas` | Pemilik proses | `kebutuhan.md` |
| 2 | `/ena-lab-dev-kit:analisis pengingat-tugas` | Pemilik proses | `analisis.md` |
| Gerbang 1 | `/ena-lab-dev-kit:setujui 1 pengingat-tugas` | Pemilik proses | Dokumen tersimpan di Git |
| 3 | `/ena-lab-dev-kit:rencana pengingat-tugas` | Tim teknis | `rencana.md` dan mockup layar |
| Gerbang 2 | `/ena-lab-dev-kit:setujui 2 pengingat-tugas` | Penanggung jawab teknis | Dokumen tersimpan di Git |
| 4 | `/ena-lab-dev-kit:bangun pengingat-tugas` | Tim teknis | Test dan kode, di-commit manusia |
| 5 | `/ena-lab-dev-kit:uji pengingat-tugas` | Tim teknis | `hasil-uji.md` |
| 6 | `/ena-lab-dev-kit:review pengingat-tugas` | Tim teknis | `hasil-review.md` |
| Gerbang 3 | `/ena-lab-dev-kit:setujui 3 pengingat-tugas` | Penanggung jawab teknis | Kode boleh digabung |

Tahap rilis dan gerbang 4 menyusul di versi berikutnya.

Nama fitur memakai huruf kecil dan tanda hubung. Dokumennya ada di `docs/fitur/<nama-fitur>/`, dan status semua fitur ada di `TRACKER.md`.

## Melihat diagram dan mockup

Ketik `/ena-lab-dev-kit:lihat pengingat-tugas` kapan saja. Browser membuka satu halaman berisi semua diagram, mockup layar, dokumen, dan status gerbangnya. Halaman itu jalan tanpa internet, tidak ikut di-commit, dan bisa disimpan lalu dikirim ke orang yang tidak memakai Claude. Isinya dokumen internal, jadi kirim hanya ke yang berhak.

Untuk fitur yang gerbangnya sudah disetujui, diagram tambahan bisa ditulis di `gambaran.md` di folder fiturnya. File itu tidak dikunci, jadi tidak membuka ulang gerbang.

## Yang diperiksa sebelum menyetujui

**Gerbang 1, kebutuhan.** Tidak perlu paham coding.
- Apakah semua pelaku dan tindakannya ada di diagram use case?
- Apakah alurnya sama dengan yang terjadi di lapangan?
- Apakah tabel hak benar, terutama siapa yang tidak boleh melihat?
- Bagaimana bila batal, terlambat, atau orangnya berhalangan?
- Apakah setiap kriteria bisa dijawab lulus atau tidak?

**Gerbang 2, rencana.** Ini keputusan yang paling mahal bila salah.
- Apakah mockup layarnya sudah dilihat calon pemakai?
- Apakah ada cara yang lebih sederhana?
- Apa nasib data lama, dan bagaimana mundurnya?
- Apakah setiap kriteria dan larangan punya test?

**Gerbang 3, review.**
- Baca diff-nya sendiri, bukan hanya laporannya.
- Tidak ada temuan kritis atau tinggi yang terbuka.
- Hasil test berasal dari commit yang akan digabung.
- File yang dipisah memang punya tanggung jawab berbeda, bukan sekadar dipotong supaya lolos batas.

## Mengerjakan backend dan frontend bersama

Di awal `kebutuhan`, Claude bertanya apakah fiturnya dikerjakan **bersama** atau **terpisah**.

**Terpisah** berarti semua tahap dikerjakan di satu repo, seperti tabel di atas.

**Bersama** berarti kebutuhan, analisis, dan rencana dibuat sekali di project inti, misalnya backend:

1. Di project inti: `kebutuhan`, `analisis`, `setujui 1`, `rencana`, `setujui 2`. Rencananya mencakup kedua repo dan menghasilkan `kontrak.md`.
2. Di kedua repo, boleh bersamaan: `bangun`, `uji`, `review`, dan `setujui 3`. Repo pasangan mengambil dokumen yang sudah disetujui dari project inti secara otomatis. Dev-kit menjaga urutannya, lihat bagian berikutnya.
3. Uji gabungan di staging sebelum rilis.

Bila rencana atau kontrak berubah, setujui ulang di project inti, lalu ketik `bangun` lagi di repo pasangan. Dokumennya diperbarui sendiri, dan Claude menyebutkan apa yang perlu disesuaikan. Salinan di repo pasangan tidak diubah dengan tangan. Bila telanjur berubah, `/ena-lab-dev-kit:sambungkan pengingat-tugas` mengembalikannya.

Dokumennya tetap disalin dan di-commit di repo pasangan, supaya anggota tim yang hanya punya repo itu juga bisa membacanya.

**Pengaturan sekali di awal.** Clone kedua repo di komputer yang sama, lalu jalankan `siapkan` di project inti dulu. Claude menanyakan apakah ada folder project lain, apa perannya, dan mana yang jadi project inti. Setelah itu jalankan `siapkan` di repo pasangan. Letak project intinya sudah diketahui, jadi tidak ditanyakan lagi.

## Fitur yang dipecah menjadi beberapa PR

Setiap PR punya nama di tabel "Urutan kerja" di `rencana.md`, misalnya `BE-1` dan `FE-1`. Tabel itu juga mencatat apa yang ditunggu:

- **Mulai setelah:** `bangun` berhenti sampai PR itu digabung ke branch utama.
- **Gabung setelah:** boleh dibangun sekarang, tetapi `setujui 3` berhenti sampai PR itu digabung.

Kamu tidak perlu menyebut nama PR. Perintahnya selalu sama:

```
/ena-lab-dev-kit:bangun pengingat-tugas
/ena-lab-dev-kit:setujui 3 pengingat-tugas
```

`bangun` melanjutkan PR di branch yang sedang dibuka. Setelah PR itu digabung di GitHub, ketik `bangun` lagi: dev-kit memeriksa GitHub, memilih PR berikutnya yang prasyaratnya sudah lengkap, dan membuat branch barunya. Bila belum ada yang bisa dimulai, dev-kit berhenti dan menyebutkan apa yang ditunggu. Untuk mendahulukan PR lain, tambahkan namanya di akhir, misalnya `bangun pengingat-tugas FE-4`.

Status semua PR ada di `docs/fitur/<fitur>/status.md`, dengan isi yang sama di setiap repo. Dev-kit memperbaruinya di semua repo setiap kali perintahnya diketik, di repo mana pun. File ini tidak ikut di-commit, jadi jangan diubah dengan tangan. `/ena-lab-dev-kit:lihat pengingat-tugas` menampilkannya sebagai gambar.

Yang diperiksa adalah penggabungan kode. Apakah server sudah dipasang di staging atau produksi tetap diperiksa orang yang merilis.

Kerjakan satu PR sampai `setujui 3` dan merge, baru lanjut ke berikutnya. Gerbang 1 dan 2 tidak perlu diulang selama dokumennya tidak berubah.

## Memantau proses

Ketik `/ena-lab-dev-kit:pantau` di repo mana pun. Browser membuka papan berisi tiga kolom: **Antre**, **Diproses**, dan **Selesai**, untuk semua fitur di semua repo yang terkait. Biarkan halamannya terbuka, karena isinya memuat ulang sendiri. Setiap pekerjaan yang diproses menampilkan tahap, langkah, dan apakah Claude sedang bekerja, menunggu kamu, atau terputus.

**Bila terjadi crash,** buka Claude lagi di repo itu dan ketik perintah tahap yang sama, misalnya `/ena-lab-dev-kit:bangun pengingat-tugas`. Dev-kit memberi tahu Claude langkah terakhir, file terakhir yang diubah, dan perubahan yang belum di-commit. Claude memeriksa itu dulu sebelum melanjutkan.

- Sesi yang ditutup di tengah kerja atau gagal langsung ditandai terputus. Bila komputernya mati mendadak, tandanya muncul saat `pantau` diketik lagi, atau setelah 10 menit di halaman yang terbuka.
- Catatannya ada di `.git/dev-kit` di komputermu dan tidak ikut di-commit. Rekan di komputer lain melihat status PR, tetapi tidak melihat langkah dan sesi di komputermu.
- Isi percakapan dan perintah yang dijalankan Claude tidak disimpan.

## Yang sering terjadi

**"Unknown skill" atau perintahnya tidak muncul.** Plugin tidak aktif di sesi itu, jadi pengamannya juga mati. Hentikan sesinya, lalu pasang plugin supaya selalu aktif seperti di README.

**"Claude ingin membuka ... di luar repo ini."** Izinkan hanya bila kamu memang memintanya. Bila tidak, tolak.

**"Gerbang 1 perlu disetujui ulang."** Dokumennya berubah setelah disetujui. Baca perubahannya, lalu ketik `setujui` lagi. Gerbang sesudahnya ikut dibuka ulang.

**"Masih punya pertanyaan terbuka."** Cari tanda `[PERLU DIJAWAB` di dokumen, jawab, lalu hapus tandanya.

**"Ada file lain yang sudah di-stage."** Ada kode yang siap di-commit. Anggota teknis perlu meng-commit atau melepasnya dulu.

**"Ada file yang terlalu besar."** Minta Claude memisahkannya menurut tanggung jawab, commit, lalu jalankan `uji` dan `review` lagi. Batasnya ada di `ukuranFile` pada `.claude/dev-kit.json`, dan hanya manusia yang memutuskan untuk melonggarkannya.

**"Belum dikirim ke server."** Dokumen sudah tersimpan di komputermu, tetapi branch-nya juga membawa kode. Anggota teknis yang mengirimnya.

**"Hook plugin tidak berjalan."** Persetujuan atau pemeriksaan gerbangnya belum terjadi. Perbarui plugin, tutup dan buka ulang Claude, lalu ketik perintahnya lagi.

**Claude tidak mau commit.** Itu memang aturannya. Salin perintah yang disiapkan, lalu jalankan sendiri di terminal.

## Untuk anggota non-teknis

Perintah `setujui` membutuhkan Claude Code yang membuka folder project, misalnya lewat aplikasi desktop. Minta bantuan sekali untuk memasang Git, Node.js, dan akses ke repo. Setelah itu kamu cukup memakai perintah `kebutuhan`, `analisis`, dan `setujui 1`.
