# Panduan memakai ena-lab-dev-kit

Setiap fitur melewati lima tahap. Kamu mengetik perintahnya, Claude mengerjakan, lalu Claude berhenti supaya hasilnya bisa diperiksa.

| Urutan | Ketik | Dikerjakan oleh | Hasil |
| --- | --- | --- | --- |
| 1 | `/ena-lab-dev-kit:kebutuhan pengingat-tugas` | Pemilik proses | `kebutuhan.md` |
| 2 | `/ena-lab-dev-kit:analisis pengingat-tugas` | Pemilik proses | `analisis.md` |
| Gerbang 1 | `/ena-lab-dev-kit:setujui 1 pengingat-tugas` | Pemilik proses | Dokumen tersimpan di Git |
| 3 | `/ena-lab-dev-kit:rencana pengingat-tugas` | Tim teknis | `rencana.md` |
| Gerbang 2 | `/ena-lab-dev-kit:setujui 2 pengingat-tugas` | Penanggung jawab teknis | Dokumen tersimpan di Git |
| 4 | `/ena-lab-dev-kit:bangun pengingat-tugas` | Tim teknis | Test dan kode, di-commit manusia |
| 5 | `/ena-lab-dev-kit:uji pengingat-tugas` | Tim teknis | `hasil-uji.md` |
| 6 | `/ena-lab-dev-kit:review pengingat-tugas` | Tim teknis | `hasil-review.md` |
| Gerbang 3 | `/ena-lab-dev-kit:setujui 3 pengingat-tugas` | Penanggung jawab teknis | Kode boleh digabung |

Tahap rilis dan gerbang 4 menyusul di versi berikutnya.

Nama fitur memakai huruf kecil dan tanda hubung. Dokumennya ada di `docs/fitur/<nama-fitur>/`, dan status semua fitur ada di `TRACKER.md`.

## Yang diperiksa sebelum menyetujui

**Gerbang 1, kebutuhan.** Tidak perlu paham coding.
- Apakah alurnya sama dengan yang terjadi di lapangan?
- Apakah tabel hak benar, terutama siapa yang tidak boleh melihat?
- Bagaimana bila batal, terlambat, atau orangnya berhalangan?
- Apakah setiap kriteria bisa dijawab lulus atau tidak?

**Gerbang 2, rencana.** Ini keputusan yang paling mahal bila salah.
- Apakah ada cara yang lebih sederhana?
- Apa nasib data lama, dan bagaimana mundurnya?
- Apakah setiap kriteria dan larangan punya test?

**Gerbang 3, review.**
- Baca diff-nya sendiri, bukan hanya laporannya.
- Tidak ada temuan kritis atau tinggi yang terbuka.
- Hasil test berasal dari commit yang akan digabung.
- File yang dipisah memang punya tanggung jawab berbeda, bukan sekadar dipotong supaya lolos batas.

## Fitur yang dipecah menjadi beberapa PR

Kerjakan satu PR sampai `setujui 3` dan merge. Untuk PR berikutnya, buat branch baru dari branch utama terbaru, misalnya `fitur/pengingat-tugas-2`, lalu ulangi `bangun`, `uji`, `review`, dan `setujui 3`. Gerbang 1 dan 2 tidak perlu diulang selama dokumennya tidak berubah.

## Yang sering terjadi

**"Gerbang 1 perlu disetujui ulang."** Dokumennya berubah setelah disetujui. Baca perubahannya, lalu ketik `setujui` lagi. Gerbang sesudahnya ikut dibuka ulang.

**"Masih punya pertanyaan terbuka."** Cari tanda `[PERLU DIJAWAB` di dokumen, jawab, lalu hapus tandanya.

**"Ada file lain yang sudah di-stage."** Ada kode yang siap di-commit. Anggota teknis perlu meng-commit atau melepasnya dulu.

**"Ada file yang terlalu besar."** Minta Claude memisahkannya menurut tanggung jawab, commit, lalu jalankan `uji` dan `review` lagi. Batasnya ada di `ukuranFile` pada `.claude/dev-kit.json`, dan hanya manusia yang memutuskan untuk melonggarkannya.

**"Belum dikirim ke server."** Dokumen sudah tersimpan di komputermu, tetapi branch-nya juga membawa kode. Anggota teknis yang mengirimnya.

**"A variable in this command can't be checked before it runs."** Nama fitur atau nomor gerbangnya belum ditulis. Contoh yang lengkap: `/ena-lab-dev-kit:setujui 1 pengingat-tugas`.

**Claude tidak mau commit.** Itu memang aturannya. Salin perintah yang disiapkan, lalu jalankan sendiri di terminal.

## Untuk anggota non-teknis

Perintah `setujui` membutuhkan Claude Code yang membuka folder project, misalnya lewat aplikasi desktop. Minta bantuan sekali untuk memasang Git, Node.js, dan akses ke repo. Setelah itu kamu cukup memakai perintah `kebutuhan`, `analisis`, dan `setujui 1`.
