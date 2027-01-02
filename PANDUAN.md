# Panduan memakai ena-lab-dev-kit

Setiap fitur melewati lima tahap. Kamu mengetik perintahnya, Claude mengerjakan, lalu Claude berhenti supaya hasilnya bisa diperiksa.

| Urutan | Ketik | Dikerjakan oleh | Hasil |
| --- | --- | --- | --- |
| 1 | `/ena-lab-dev-kit:kebutuhan pengingat-tugas` | Pemilik proses | `kebutuhan.md` |
| 2 | `/ena-lab-dev-kit:analisis pengingat-tugas` | Pemilik proses | `analisis.md` |
| Gerbang 1 | `/ena-lab-dev-kit:setujui 1 pengingat-tugas` | Pemilik proses | Dokumen tersimpan di Git |
| 3 | `/ena-lab-dev-kit:rencana pengingat-tugas` | Tim teknis | `rencana.md` dan mockup layar |
| Gerbang 2 | `/ena-lab-dev-kit:setujui 2 pengingat-tugas` | Penanggung jawab teknis | Dokumen tersimpan di Git |
| 4 | `/ena-lab-dev-kit:bangun pengingat-tugas` | Tim teknis | Test dan kode, di-commit Claude di branch kerja |
| 5 | `/ena-lab-dev-kit:uji pengingat-tugas` | Tim teknis | `pr/be-1/hasil-uji.md` |
| 6 | `/ena-lab-dev-kit:review pengingat-tugas` | Tim teknis | `pr/be-1/hasil-review.md` |
| Gerbang 3 | `/ena-lab-dev-kit:setujui 3 pengingat-tugas` | Penanggung jawab teknis | Kode boleh digabung |

Tahap rilis dan gerbang 4 menyusul di versi berikutnya.

Nama fitur memakai huruf kecil dan tanda hubung. Dokumennya ada di `docs/fitur/<nama-fitur>/`, dan status semua fitur ada di `TRACKER.md`.

## Melihat diagram dan mockup

Ketik `/ena-lab-dev-kit:lihat pengingat-tugas` kapan saja. Browser membuka satu halaman berisi semua diagram, mockup layar, dokumen, dan status gerbangnya. Halaman itu jalan tanpa internet, tidak ikut di-commit, dan bisa disimpan lalu dikirim ke orang yang tidak memakai Claude. Isinya dokumen internal, jadi kirim hanya ke yang berhak.

Untuk fitur yang gerbangnya sudah disetujui, diagram tambahan bisa ditulis di `gambaran.md` di folder fiturnya. File itu tidak dikunci, jadi tidak membuka ulang gerbang.

## Yang diperiksa sebelum menyetujui

**Gerbang 1, kebutuhan.** Tidak perlu paham coding.
- Apakah semua pelaku dan tindakannya sudah disebut?
- Apakah alurnya sama dengan yang terjadi di lapangan?
- Apakah tabel hak benar, terutama siapa yang tidak boleh melihat?
- Bagaimana bila batal, terlambat, atau orangnya berhalangan?
- Apakah setiap kriteria bisa dijawab lulus atau tidak?

**Gerbang 2, rencana.** Ini keputusan yang paling mahal bila salah.
- Apakah mockup layarnya sudah dilihat calon pemakai?
- Apakah ada cara yang lebih sederhana?
- Apa nasib data lama, dan bagaimana mundurnya?
- Apakah setiap kriteria dan larangan punya test?
- Apakah setiap PR memang perlu dipisah? Setiap PR menambah satu putaran uji, review, dan merge.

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
2. Di kedua repo, boleh bersamaan: `bangun`, `uji`, `review`, dan `setujui 3`. Repo pasangan mengambil versi terakhir yang disetujui di project inti secara otomatis, di branch mana pun project inti sedang berada. Revisi yang belum disetujui tidak ikut, dan Claude memberi tahu bila ada. Dev-kit menjaga urutannya, lihat bagian berikutnya.
3. Uji gabungan di staging sebelum rilis.

Bila rencana atau kontrak berubah, setujui ulang di project inti, lalu ketik `bangun` lagi di repo pasangan. Dokumennya diperbarui sendiri, dan Claude menyebutkan apa yang perlu disesuaikan. Salinan di repo pasangan tidak diubah dengan tangan. Bila telanjur berubah, `/ena-lab-dev-kit:sambungkan pengingat-tugas` mengembalikannya.

Dokumennya tetap disalin dan di-commit di repo pasangan, supaya anggota tim yang hanya punya repo itu juga bisa membacanya.

**Pengaturan sekali di awal.** Clone kedua repo di komputer yang sama, lalu jalankan `siapkan` di project inti dulu. Claude menanyakan apakah ada folder project lain, apa perannya, dan mana yang jadi project inti. Setelah itu jalankan `siapkan` di repo pasangan. Letak project intinya sudah diketahui, jadi tidak ditanyakan lagi.

## Fitur yang dipecah menjadi beberapa PR

Setiap PR punya nama di tabel "Urutan kerja" di `rencana.md`, misalnya `BE-1` dan `FE-1`. Tabel itu juga mencatat apa yang ditunggu:

- **Mulai setelah:** `bangun` berhenti sampai PR itu digabung.
- **Gabung setelah:** boleh dibangun sekarang, tetapi `setujui 3` berhenti sampai PR itu digabung.

**Ke mana PR digabung.** Bila satu repo punya beberapa PR, semuanya digabung dulu ke branch fitur, misalnya `feat/pengingat-tugas`. Setelah semua jadi, satu PR akhir membawanya ke branch utama. Fitur yang cukup satu PR per repo langsung ke branch utama.

1. `bangun` membuat branch untuk satu PR dari branch fitur.
2. Setelah `setujui 3`, PR itu digabung ke branch fitur. Ketik `bangun` lagi untuk PR berikutnya.
3. Setelah semua PR di repo itu digabung, `bangun` pindah ke branch fitur dan menyiapkan PR akhir, misalnya `BE-AKHIR`. Jalankan `uji`, `review`, dan `setujui 3` sekali lagi untuk gabungannya, kali ini secara penuh, lalu buat PR ke branch utama.

Branch fitur perlu mengambil perubahan dari branch utama supaya tidak bentrok di akhir. `bangun` memberi tahu bila sudah tertinggal, lengkap dengan perintahnya. Di tengah jalan itu hanya pengingat, sedangkan sebelum PR akhir wajib.

Cara ini ditentukan saat `setujui 2` yang pertama. Fitur yang rencananya sudah disetujui sebelum versi 0.11.0 tetap menggabungkan setiap PR langsung ke branch utama sampai selesai. Hal yang sama berlaku bila kedua repo saling menunggu, karena isinya harus masuk branch utama bergantian.

Bila CI hanya berjalan untuk PR ke branch utama, PR kecil tidak ikut diperiksa. `setujui 3` memberi tahu bila itu terjadi di project-mu.

Kamu tidak perlu menyebut nama PR. Perintahnya selalu sama:

```
/ena-lab-dev-kit:bangun pengingat-tugas
/ena-lab-dev-kit:setujui 3 pengingat-tugas
```

`bangun` melanjutkan PR di branch yang sedang dibuka. Setelah PR itu digabung di GitHub, ketik `bangun` lagi: dev-kit memeriksa GitHub, memilih PR berikutnya yang prasyaratnya sudah lengkap, dan membuat branch barunya. Bila belum ada yang bisa dimulai, dev-kit berhenti dan menyebutkan apa yang ditunggu. Untuk mendahulukan PR lain, tambahkan namanya di akhir, misalnya `bangun pengingat-tugas FE-4`.

Status semua PR ada di `docs/fitur/<fitur>/status.md`, dengan isi yang sama di setiap repo. Dev-kit memperbaruinya di semua repo setiap kali perintahnya diketik, di repo mana pun. File ini tidak ikut di-commit, jadi jangan diubah dengan tangan. `/ena-lab-dev-kit:lihat pengingat-tugas` menampilkannya sebagai gambar.

Yang diperiksa adalah penggabungan kode. Apakah server sudah dipasang di staging atau produksi tetap diperiksa orang yang merilis.

### Uji ringan dan uji penuh

Bagian-bagian fitur baru berguna setelah lengkap, jadi pemeriksaan yang mahal dilakukan sekali di akhir. Dev-kit yang menentukan jenisnya, dan perintahnya tetap sama.

| | Setiap bagian: ringan | PR akhir atau fitur satu PR: penuh |
| --- | --- | --- |
| Test otomatis | Semua | Semua |
| Yang dicari | Satu sampai tiga risiko utama bagian itu | Semua kriteria, kasus tepi, dan alur dari awal sampai akhir |
| Coba manual | Hanya bila menyentuh login, hak akses, atau data pengguna, paling lama lima menit | Semua, termasuk yang ditunda dari setiap bagian |
| Review | Kebenaran kode. Keamanan ikut bila bagian itu menyentuhnya | Kode, keamanan, dan layar |

Hal yang ditunda ditulis di `hasil-uji.md`, dan dev-kit menampilkannya lagi saat uji penuh sampai dicentang. Akibatnya, masalah yang hanya terlihat di HP bisa baru ketahuan di akhir. Bila kamu ingin satu bagian diuji penuh, katakan setelah mengetik perintahnya.

Di fitur yang PR-nya digabung langsung ke branch utama, uji ringan dipakai hanya bila `rencana.md` menulis bahwa PR itu harus dirilis bersama PR lain yang belum selesai.

Di laporan, **celah** berarti masalah yang belum ada di rencana. **Sisa pekerjaan** berarti sudah dijadwalkan di PR lain dan tidak menahan PR ini.

Kerjakan satu PR sampai `setujui 3` dan merge, baru lanjut ke berikutnya. Gerbang 1 dan 2 tidak perlu diulang selama dokumennya tidak berubah.

## Mengerjakan beberapa hal bersamaan

Satu folder hanya bisa membuka satu branch, jadi pekerjaan kedua memakai folder kedua. Dev-kit yang menyiapkannya:

```
/ena-lab-dev-kit:paralel pengingat-tugas
```

1. Dev-kit memilih PR berikutnya yang tidak menunggu PR lain, lalu membuat folder di sebelah folder project, misalnya `be_practicum-2`.
2. Claude membaca rencana dan kode kedua PR, lalu mengatakan apakah aman, bisa dengan catatan, atau sebaiknya berurutan. Yang terbukti di kode dipisahkan dari yang masih dugaan. Kamu yang memutuskan.
3. Kamu membuka terminal baru dan menempel perintah yang ditampilkan. Perintah itu menyalin `.env`, masuk ke foldernya, dan membuka Claude yang langsung menjalankan `bangun`.
4. Di setiap terminal, lanjutkan seperti biasa: `uji`, `review`, `setujui 3`, PR, lalu `bangun` lagi. Folder yang PR-nya sudah digabung langsung melanjutkan PR berikutnya.
5. Setelah tidak dibutuhkan, atau bila kamu batal memakainya, ketik `/ena-lab-dev-kit:paralel tutup` di folder utama. Folder yang masih punya pekerjaan atau `.env` yang berbeda tidak dihapus.

Untuk merencanakan fitur lain selama menunggu, tulis nama fiturnya: `/ena-lab-dev-kit:paralel nama-fitur-lain`.

- `bangun` menyebutkan PR mana yang bisa dikerjakan bersamaan. Dua terminal tidak akan mendapat PR yang sama.
- PR yang masih menunggu PR lain di rencana ditolak. Ketergantungan yang tidak tertulis di rencana dicari di kode, tetapi pemeriksaannya hanya membaca, jadi CI dan uji gabungan tetap diperlukan.
- Hasil pemeriksaannya ikut dibaca Claude di terminal kedua.
- Paling banyak tiga folder sekaligus, termasuk folder utama. Ubah di `"paralel": { "maks": 3 }` pada profil.
- Port, database lokal, dan Docker tetap dipakai bersama. Jalankan aplikasi dan migrasi di satu folder dulu.
- Dependensi dipasang sekali di setiap folder baru.
- Bila dua PR mengubah file yang sama, dev-kit memberi tahu di awal. `setujui 3` berhenti bila PR-nya bentrok dengan yang sudah digabung, lengkap dengan cara menyelesaikannya.
- Untuk menyalin file rahasia selain `.env`, daftarkan namanya di `.worktreeinclude`.

## Mode koordinasi

Dengan cara biasa, kamu mengetik setiap tahap di setiap repo. Dengan mode koordinasi, kamu cukup menyetujui kebutuhan dan rencana, lalu menjawab hal yang krusial. Sisanya dikerjakan worker.

```
/ena-lab-dev-kit:koordinasi
```

Perintah itu membuka **Om Koor**, koordinator untuk semua project, dan boleh diketik dari folder mana pun. Setelah itu, sebut saja pekerjaannya:

- "kerjakan T-bca5" untuk satu temuan
- "kerjakan FE-2 di redesign-home-page" untuk satu PR
- "lanjutkan pengingat-tugas di INGRAM" untuk seluruh fitur

Om Koor mencari project dan repo-nya, lalu membuat worker di sana. Bila nomor atau nama fiturnya belum pernah kamu sebut di sesi itu, kamu diminta izin sekali. Boleh juga langsung ditulis, misalnya `/ena-lab-dev-kit:koordinasi T-bca5` atau `/ena-lab-dev-kit:koordinasi INGRAM pengingat-tugas FE-2`.

Om Koor tidak memantau worker dan tidak mengirim laporan sendiri. Worker yang melapor, dan papannya diperbarui otomatis. Bila kamu kehilangan jejak, tanya saja "sampai mana?". Jawabannya singkat: yang menunggu kamu, yang sedang berjalan, dan satu langkah yang sebaiknya dikerjakan sekarang. Worker yang mati mendadak dilanjutkan saat kamu bertanya, membuka `pantau`, atau mengklik barisnya di Herdr.

PR yang sudah kamu mulai sendiri juga bisa diserahkan dengan menyebut nomornya. Syaratnya: branch-nya tidak terbuka di folder utama, tidak ada Claude yang terbuka di foldernya, dan perubahannya sudah di-commit.

PR baru bisa dikerjakan worker setelah `setujui 2`. Temuan tidak perlu menunggu gerbang.

Untuk fitur baru atau yang belum disetujui, sebut saja namanya, misalnya "lanjut susun-beranda". Om Koor membuka sesi wawancara di folder dan branch khusus fitur itu, misalnya `be_practicum-rencana-susun-beranda`, terpisah dari kabar worker:

1. Claude di sesi itu membaca draf yang ada, lalu menyiapkan pertanyaan. Di Herdr barisnya bernama "Wawancara susun-beranda", dengan tanda "giliranmu" saat menunggu jawabanmu. Klik, lalu jawab di sana. Tanpa Herdr, tempel perintah `claude attach` yang ditampilkan Om Koor.
2. Kebutuhan dan analisis ditulis di branch yang sedang terbuka di repo itu, misalnya `development`. Branch fitur baru dibuat saat kamu mengetik `setujui 1`.
3. `setujui 1`, `setujui 2`, dan `lihat` diketik di sesi wawancara itu. Tahap berikutnya berjalan sendiri.
4. Setelah `setujui 2`, pewawancara melapor sendiri ke Om Koor, jadi kamu tidak perlu membawa pesan apa pun. Kapan pun siap, minta Om Koor menyerahkannya ke worker. Bila ada syarat yang tidak bisa diperiksa skrip, misalnya fitur lain harus sudah rilis, penyerahannya ditahan sampai kamu bilang syaratnya sudah terpenuhi.

Untuk berhenti sementara, ketik `/stop` di sesi wawancara itu, atau `claude stop <nomor sesi>` di terminal. `/exit` hanya melepas tampilannya, dan sesinya tetap menunggu. Setelah ditutup, tandanya menjadi "belum selesai, sesi ditutup" dan tidak lagi dihitung di "Putusan". Lanjutkan kapan saja dengan tombol "Lanjutkan" atau lewat Om Koor.

Bila fiturnya tidak jadi dikerjakan, tekan "Batalkan wawancara" di panel atau minta ke Om Koor. Wawancaranya keluar dari daftar, tetapi dokumen, folder, dan branch-nya tidak dihapus. Untuk memulainya lagi, minta Om Koor melanjutkan fitur itu.

Beberapa fitur boleh diwawancarai bersamaan. Foldernya terpisah, jadi persetujuan satu fitur tidak menunggu dan tidak mengubah fitur lain.

- Folder wawancara tidak dihitung dalam batas jumlah folder.
- Folder itu tetap ada setelah rencananya disetujui, karena worker mengambil dokumennya dari sana. PR akhir juga diperiksa di sana. Bila kamu mengetik `bangun` di folder utama, dev-kit menunjukkan foldernya.
- Setelah fiturnya digabung ke branch utama, hapus dengan `/ena-lab-dev-kit:paralel tutup` di folder utama.
- Draf yang sudah ditulis di folder utama sebelum versi 0.28.0 diselesaikan di sana. Bila dua draf lama berbagi folder, `setujui 1` fitur kedua menunggu sampai rencana fitur pertama disetujui.

### Mengenalkan project

Project masuk daftar sendiri setelah dev-kit dipakai di sana. Untuk memberi nama yang lebih mudah disebut, ketik sekali dengan folder project intinya:

```
/ena-lab-dev-kit:koordinasi kenalkan INGRAM ~/Repositories/be_practicum
```

`koordinasi lupakan INGRAM` mengeluarkannya dari daftar. Daftarnya ada di `~/.config/ena-lab-dev-kit`. Dev-kit tidak mencari folder lain di laptopmu.

### Pembagian kerjanya

Dev-kit membagi PR dari `rencana.md`: satu worker untuk setiap repo, jadi backend dan frontend berjalan bersamaan. PR yang saling menunggu tetap berurutan.

Supaya beberapa PR di repo yang sama juga berjalan bersamaan, tulis batasnya di `.claude/dev-kit.json` repo itu:

```json
"koordinasi": { "workerPerRepo": 2 }
```

Worker tambahan hanya dimulai bila file PR-nya tertulis di tabel file `rencana.md`, berbeda dari file yang sedang dikerjakan worker lain, dan keduanya tidak sama-sama membawa migrasi. Selain itu, PR-nya tetap antre. Temuan tidak dikerjakan bersamaan dengan PR lain di repo dan fitur yang sama.

- Naikkan hanya di repo yang test-nya tidak berebut port atau database lokal.
- File yang berbeda belum tentu bebas masalah, misalnya bila satu PR mengubah fungsi yang dipakai PR lain. Isi "Mulai setelah" di rencana untuk kasus seperti itu.
- Jumlah folder dibatasi `"paralel": { "maks": 3 }`, termasuk folder utama. Untuk tiga worker, naikkan menjadi 4.

| Peran | Tugasnya |
| --- | --- |
| Om Koor | Claude di terminalmu. Menjawab saat ditanya, dan menyerahkan pekerjaan yang kamu sebut |
| Worker backend dan frontend | Menulis test dan kode, menguji, memperbaiki temuan, lalu menyerahkan PR-nya |
| Pemeriksa | Agent terpisah yang membaca kode worker, sama seperti di `review` |
| Kamu | Menyetujui kebutuhan dan rencana, menjawab hal krusial, memeriksa gabungannya, dan merge ke branch utama |

### Yang kamu izinkan saat menyalakannya

- Worker commit dan push di branch PR-nya.
- PR yang lolos digabung ke branch fitur. Skrip menjalankan lint dan seluruh test sendiri sebelum menggabungkan, jadi tidak hanya percaya pada laporan worker.
- PR yang langsung ke branch utama dibuatkan pull request draf di GitHub.

Untuk satu temuan, izinnya hanya commit dan push di branch perbaikannya, lalu membuat pull request bila tujuannya branch utama. Penggabungannya selalu kamu.

Penggabungan ke branch utama tetap kamu yang melakukan, setelah `uji`, `review`, dan `setujui 3` untuk PR akhir. Fitur yang PR-nya langsung ke branch utama tidak digabung otomatis: worker membuat PR draf, lalu menunggu `setujui 3`. Setelah kamu setujui, Claude mengirim catatannya dan mengeluarkan PR itu dari draf.

PR tidak dibuat bila memang tidak diperlukan, yaitu untuk bagian yang sudah digabung ke branch fitur, dan untuk temuan yang digabung ke branch PR lain di komputermu. Pembuatan PR membutuhkan `gh` yang sudah login. Bila gagal, pekerjaan worker tetap tersimpan dan sebabnya tampil di papan.

### Yang ditanyakan kepadamu

| Hal | Contoh |
| --- | --- |
| Kebutuhan atau kontrak berubah | Kolom baru di jawaban API |
| Data bisa hilang | Migrasi yang menghapus kolom |
| Celah keamanan serius | Celah yang dibuat atau diperparah PR itu, dan tidak bisa ditutup di sana |
| Biaya atau library baru | Paket yang tidak ada di rencana |
| Aturan atau test dilonggarkan | Test dihapus, atau CI diubah |
| Pekerjaan buntu | Test tetap gagal setelah beberapa cara |

Jawab dengan nomor pilihan, `/ena-lab-dev-kit:jawab T1 2`, atau dengan kalimat, `/ena-lab-dev-kit:jawab T1 pakai CSV saja`. Kalimat yang diawali "tidak" atau "jangan" berarti perubahannya ditolak. Worker lain tetap berjalan selama kamu belum menjawab. Hal kecil yang diputuskan worker tercatat di `pr/<pr>/keputusan.md`, jadi baca itu saat memeriksa PR akhir.

### Yang perlu disiapkan

- **Kepercayaan folder:** buka `claude` sekali di folder utama setiap repo dan pilih "Yes". Dev-kit memberi tahu bila belum.
- **`.env`:** dev-kit tidak menyalinnya. Bila repo punya `.env`, perintah `cp` ditampilkan untuk kamu jalankan sekali per folder kerja.
- **Kuota:** dua worker dan pemeriksanya berjalan bersamaan, jadi kuota Claude lebih cepat habis daripada cara biasa.
- **Laptop:** worker berjalan di komputermu dan berhenti saat komputer mati atau tidur. Ketik `koordinasi` lagi untuk melanjutkan.

### Melihat dan menghentikan

- `/ena-lab-dev-kit:pantau` menampilkan "Perlu kamu jawab" dan keadaan setiap worker.
- `claude attach <kode>` membuka percakapan worker. Kodenya ada di papan.
- Izin yang ditanyakan dev-kit, misalnya membuka folder di luar repo, langsung ditolak untuk worker, lalu worker mencari cara lain. Izin yang diminta Claude Code sendiri tetap menunggu kamu. Isinya tampil di papan, dan kamu menjawabnya lewat `claude attach <kode>`.
- Wawancara yang masih terbuka tidak ikut ditutup oleh `koordinasi berhenti`, tetapi disebutkan beserta cara menutupnya.
- `/ena-lab-dev-kit:koordinasi berhenti` mematikan mode di project yang sedang dibuka, atau di semua project bila diketik dari folder lain. Tambahkan nama project atau fitur untuk menghentikan sebagian. Pekerjaan yang belum selesai tetap ada di foldernya, dan semua aturan biasa berlaku lagi.

Model dan izin worker bisa diatur di profil: `"koordinasi": { "model": "sonnet", "izin": "auto" }`. Tanpa itu, worker memakai model bawaanmu dan mode otomatis.

## Memakai Herdr

Herdr adalah aplikasi untuk menjalankan banyak terminal dan agent dalam satu jendela. Dev-kit bisa menampilkan papan, dokumen, diagram, dan mockup di sana. Ini pilihan: tanpa Herdr, `pantau` dan `lihat` tetap memakai browser.

### Memasang sekali

1. Pasang **Herdr desktop**, bukan versi terminalnya. Di Mac dengan chip Apple: `brew install --cask herdr-app`, atau unduh dari situs resminya. Untuk Mac Intel belum ada unduhan siap pakai.
2. Buka aplikasinya, lalu buat space di folder project inti. Pengiriman data pemakaian menyala dari awal. Bila tidak mau, matikan di Settings, bagian Privacy.
3. Buka Claude di terminal Herdr itu, lalu ketik:

```
/ena-lab-dev-kit:herdr
```

Tampilan Herdr berganti ke susunan bernama "Dev-kit", dengan warnanya sendiri. Susunan lamamu tidak dihapus, dan `ctrl-shift-l` (di Mac bisa dicari lewat "Search or run") berpindah antar susunan. Project lain yang sudah dikenal ikut tampil. Ulangi perintah ini setelah dev-kit diperbarui.

### Isi layar

| Tempat | Isinya |
| --- | --- |
| Kiri | Satu Koordinator, lalu para worker per project, beserta tahap dan hal yang ditunggu. Terminal lain ada di bawahnya |
| Tengah | Sesi Claude yang sedang dibuka |
| Kanan | Board semua worker. Saat satu worker dibuka, isinya rincian worker itu: Ringkas, Detail, dan Riwayat |
| Atas | Tombol Perlu dijawab, Dokumen, Tugas, Riwayat, PR, Files, Changes, dan Board |

- Klik satu worker untuk membuka sesinya di tengah. Izin yang diminta worker dijawab di sana.
- Pertanyaan worker dijawab dengan tombol di board.
- Pekerjaan bisa dimulai dari kartunya, di board atau di Papan tugas. "Kerjakan" dan "Serahkan ke worker" menampilkan izin worker dulu, lalu menunggu kamu menekan "Ya". "Lanjutkan" membuka Claude di folder pekerjaan itu dan menjalankan perintahnya. "Buka untuk disetujui" hanya membuka foldernya, dan `setujui 3` tetap kamu ketik.
- Nama "Koordinator" menandai sesi tempat kamu mengetik `koordinasi`. Bila belum ada, klik barisnya untuk membuka Claude yang langsung menjadi koordinator.
- "Terminal lain" berisi sesi yang bukan worker, dengan nama folder kerjanya. Klik nama project untuk melihat board-nya.
- Menutup tab worker tidak menghentikan worker. Klik lagi untuk membukanya kembali. Bila sesinya sudah hilang, misalnya setelah laptop dimatikan, worker dilanjutkan dulu lalu sesinya dibuka.
- Setelah worker selesai, tabnya menutup sendiri. Setelah pekerjaannya digabung, namanya juga hilang dari daftar kiri. Rinciannya tetap ada di Papan tugas, di bagian "Sudah selesai" pada fiturnya.
- Widget di atas board menampilkan suasana hari menurut jam laptop, dan dua meteran batas paket Claude: sesi 5 jam dan mingguan. Garis tegak menandai waktu sekarang. Bila isinya sudah melewati garis itu, pemakaianmu lebih cepat daripada waktunya. Angkanya dibaca lewat `/usage` milik Claude Code, paling sering setiap lima menit dan tanpa memakai token, dari akun yang menjalankan worker.
- Temanya terang. Bila tulisan Claude di tengah sulit dibaca, ketik `/theme` di Claude, lalu pilih "Auto (match terminal)" atau tema terang.
- Dokumen dibuat saat kamu mengetik `/ena-lab-dev-kit:lihat <nama-fitur>` atau menekan "Perbarui". Tombol "Buka di browser" menampilkan versi lengkapnya.

### Tugas utama dan subtugas

Satu fitur adalah satu tugas utama. Bagian pekerjaannya (PR) dan temuannya adalah subtugas. Tombol **Tugas** membuka daftar semua tugas di kiri dan subtugas dari tugas yang dipilih di kanan. Baris "Berikutnya" menulis satu langkah yang paling penting untuk tugas itu.

### PR di GitHub

Tombol **PR** menampilkan semua PR yang terbuka di repo project:

| Kolom | Isinya |
| --- | --- |
| Perlu kamu | PR orang lain yang belum kamu tinjau, dan PR milikmu yang bentrok, gagal pemeriksaan, atau diminta berubah |
| Siap digabung | Tidak ada yang menahan |
| Menunggu | Draf, menunggu orang lain atau pemeriksaan otomatis, gerbang 3 belum disetujui, atau sudah 30 hari tidak berubah |

- **Periksa dengan Claude** membuka sesi yang membaca PR itu dan melaporkan apakah aman digabung. Sesi ini tidak mengubah kode.
- **Perbaiki** menyiapkan folder di branch PR itu, lalu membuka Claude di sana. Folder kerjamu tidak berpindah branch. Tombol ini tidak ada di PR rilis dan PR dari fork.
- **Setujui** dan **Gabungkan** selalu meminta kepastian dan menyebut branch tujuannya. PR dibaca ulang dari GitHub sebelum dijalankan, dan ditolak bila isinya berubah sejak kamu melihatnya. Aturan repo di GitHub tetap berlaku. Branch PR tidak dihapus.
- PR rilis, misalnya `development` ke `main`, selalu digabung dengan merge commit. PR lain memakai cara bawaan repo.

Claude tidak bisa menekan tombol ini atau menjalankan skripnya sendiri.

Tanpa Herdr, daftar PR tetap tampil di papan browser, dan `/ena-lab-dev-kit:pr 225` memeriksa satu PR di repo yang sedang dibuka.

### Yang perlu diketahui

- Panel Herdr adalah program yang berjalan dengan izin akunmu, bukan di ruang tertutup. Panel dev-kit hanya membaca data di foldernya. Skrip dev-kit dan sesi Claude dijalankan saat kamu menekan tombol atau barisnya. Pengecualiannya satu: setiap dua menit panel menjalankan `git fetch` di repo project, membaca daftar PR lewat `gh`, dan menyusun ulang board, supaya merge di GitHub terbaca. Panel juga menutup tab worker yang sudah selesai, selama tidak ada program yang berjalan di sana.
- Herdr tidak bisa menampilkan halaman web, jadi diagram dan mockup dipotret dulu. `lihat` menjalankan Chrome atau Edge tanpa jendela selama beberapa detik, dengan profil sementara. Bila keduanya tidak ada, gambarnya hanya bisa dilihat di browser.
- Data panel ada di `~/.config/herdr-app/ena-dev-kit` dan tidak masuk Git. `/ena-lab-dev-kit:herdr lepas` menghapusnya dan mengembalikan tampilan Herdr sebelumnya.
- Tombol jawaban berlaku sama dengan mengetik `jawab`, jadi tekan setelah membaca pilihannya.

## Nama branch

Semua repo memakai aturan yang sama, dengan huruf kecil dan tanda hubung. Branch-nya dibuat dev-kit, jadi kamu tidak perlu mengetik namanya.

| Nama | Untuk | Dibuat dari | Dibuat saat |
| --- | --- | --- | --- |
| `feat/pengingat-tugas` | Kebutuhan sampai rencana, lalu tempat mengumpulkan PR | Branch utama | `setujui 1` di project inti, atau `bangun` pertama di repo pasangan |
| `feat/pengingat-tugas-be-2` | Pekerjaan satu PR | Branch fitur | `bangun`, setelah PR sebelumnya digabung |
| `fix/pengingat-tugas-t-1a2b` | Temuan wajib di tengah fitur | Branch yang sedang dikerjakan | `bangun`, bila ada temuan wajib |
| `fix/t-1a2b` | Masalah lama, atau catatan yang dikerjakan belakangan | Branch utama | `bangun` |

Bila fiturnya cukup satu PR, kodenya ditulis langsung di `feat/pengingat-tugas`, bersama dokumennya. Awalan `feat` diatur sekali di `awalanBranch` pada profil project inti, dan repo pasangan mengikutinya. Branch lama dengan awalan `fitur/` atau `feature/` tetap dikenali dan tidak perlu diganti namanya.

Claude ditolak bila membuat branch di luar aturan ini. Untuk pekerjaan lain, yang diterima adalah `fix/`, `hotfix/`, `chore/`, `docs/`, `refactor/`, `test/`, `perf/`, `build/`, `ci/`, dan `release/`. Branch yang kamu buat sendiri di terminal tidak diperiksa.

## Bila ada temuan di tengah jalan

Saat `uji` atau `review`, sering ada masalah yang bukan bagian dari PR. Claude mengusulkan tempatnya, dan kamu bisa mengoreksi:

| Keadaan | Yang terjadi |
| --- | --- |
| Kode PR ini sendiri yang salah | Diperbaiki di branch yang sama |
| Harus beres supaya PR ini benar | Dicatat sebagai **wajib**, lalu dikerjakan di branch baru dari branch ini |
| Masalah berbahaya yang sudah lama ada | Dicatat sebagai **wajib**, lalu dikerjakan di branch baru dari branch utama. PR ke branch fitur tetap jalan, dan yang menunggu hanya PR akhir |
| Bisa menunggu | **Dicatat** saja, dan tidak menahan apa pun |

Untuk temuan wajib yang menahan PR ini, commit dulu kode yang ada bila ada yang belum di-commit, lalu ketik `bangun` seperti biasa. Dev-kit menyimpan catatan uji dan review, lalu membuat branch perbaikannya. Setelah selesai dan di-commit, ketik `bangun` lagi untuk mendapat perintah penggabungannya. `setujui 3` menunggu sampai temuan wajib benar-benar digabung.

Masalah lama bisa diserahkan ke worker kapan saja dengan `koordinasi T-1a2b`, sementara PR fiturnya diteruskan. Kerjakan sebelum semua bagian selesai, supaya PR akhir tidak tertahan. Bila PR fiturnya langsung ke branch utama, PR itulah yang menunggu.

Untuk mengerjakan catatan yang tidak wajib, sebutkan nomornya: `bangun pengingat-tugas T-1a2b`.

Semua temuan dari semua branch, di BE dan FE, terkumpul di satu file: `TEMUAN.md`. Isinya sama di mana pun dibuka, dan dibuat ulang otomatis, jadi tidak ikut di-commit. Yang di-commit adalah satu file kecil per temuan di `docs/temuan/`. Salinannya juga disimpan di komputermu, jadi catatan tidak hilang bila branch-nya dihapus.

## Kapan commit

Satu PR biasanya cukup dua sampai empat commit. Claude membuatnya sendiri di branch kerja setelah test lulus, lalu mengirimnya ke server. Kamu membaca perubahannya sebelum `setujui 3`.

| Kapan | Isi |
| --- | --- |
| Setelah kode lama dipindah, bila ada | `refactor`, supaya mudah direview |
| Setelah `bangun` selesai | `feat`: semua kode dan test PR itu |
| Setelah `review` selesai, bila ada yang diperbaiki | `fix`: semua perbaikan dan test tambahan |
| Saat `setujui 3` | `docs`: hasil uji, review, dan temuan. Otomatis |

Di PR yang besar, Claude membuat satu commit di tengah bila perubahan yang belum tersimpan sudah lebih dari sekitar 400 baris. Kamu juga boleh commit kapan saja. Commit langsung di branch utama, force push, tag, dan merge tetap ditolak. Claude harus meminta izin dulu sebelum menjalankan perintah Git yang membuang perubahan yang belum di-commit.

## Setelah gerbang 3

Setelah `setujui 3`, Claude mengirim kodenya, lalu menampilkan judul, deskripsi, dan tautan PR. Buat PR lewat tautan itu atau ketik "buatkan PR-nya" ke Claude. Merge selalu kamu yang melakukan. Setelah merge, tetap di branch itu dan ketik `bangun`. Dev-kit membuat branch untuk PR berikutnya.

PR yang dikerjakan worker sudah dibuatkan sebelumnya. Di luar itu, Claude membuat PR hanya bila kamu memintanya di pesan terakhir. Selain itu, kamu ditanya dulu. Kamu juga ditanya bila branch tujuannya tidak sesuai alur atau gerbang 3-nya belum disetujui. Merge tetap ditolak. Di GitHub, Claude membutuhkan `gh` yang sudah login atau konektor GitHub.

## Celah keamanan yang belum diperbaiki

Rinciannya hanya disampaikan di chat, karena file di Git tidak bisa ditarik kembali. Salin ke tempat tertutup milik tim sebelum mengetik `/clear`. Di `hasil-review.md` hanya ada ringkasannya. Dev-kit memeriksa tabel temuannya saja, jadi tetap baca bagian lain sebelum menyetujui.

## Memantau proses

Ketik `/ena-lab-dev-kit:pantau` di repo mana pun. Browser membuka papan berisi semua fitur di semua repo yang terkait, dalam tiga kelompok: **Sedang berjalan**, **Selesai, masih ada temuan**, dan **Selesai semua**. PR dan temuan tampil sebagai subtugas di bawah fiturnya. PR yang terbuka di GitHub ikut tampil. Biarkan halamannya terbuka, karena isinya memuat ulang sendiri. Setiap pekerjaan yang diproses menampilkan tahap, langkah, dan apakah Claude sedang bekerja, menunggu kamu, atau terputus.

**Bila terjadi crash,** buka Claude lagi di repo itu dan ketik perintah tahap yang sama, misalnya `/ena-lab-dev-kit:bangun pengingat-tugas`. Dev-kit memberi tahu Claude langkah terakhir, file terakhir yang diubah, dan perubahan yang belum di-commit. Claude memeriksa itu dulu sebelum melanjutkan.

- Sesi yang ditutup di tengah kerja atau gagal langsung ditandai terputus. Bila komputernya mati mendadak, tandanya muncul saat `pantau` diketik lagi, atau setelah 10 menit di halaman yang terbuka.
- Catatannya ada di `.git/dev-kit` di komputermu dan tidak ikut di-commit. Rekan di komputer lain melihat status PR, tetapi tidak melihat langkah dan sesi di komputermu.
- Isi percakapan dan perintah yang dijalankan Claude tidak disimpan.

## Yang sering terjadi

**"Unknown skill" atau perintahnya tidak muncul.** Plugin tidak aktif di sesi itu, jadi pengamannya juga mati. Hentikan sesinya, lalu pasang plugin supaya selalu aktif seperti di README.

**"Claude ingin membuka ... di luar repo ini."** Izinkan hanya bila kamu memang memintanya. Bila tidak, tolak.

**"Gerbang 1 perlu disetujui ulang."** Dokumennya berubah setelah disetujui. Dev-kit menampilkan bagian yang berubah saja. Baca, lalu ketik `setujui` lagi. Gerbang sesudahnya ikut dibuka ulang.

**"Belum dicatat."** Dev-kit baru menampilkan perubahannya. Bila sudah dibaca dan benar, ketik perintah yang sama sekali lagi.

**"Branch ini juga membawa dokumen fitur lain."** Jalankan perintah yang ditampilkan untuk mengeluarkannya. Filenya tetap ada di komputermu. Bila memang harus ikut, ketik `setujui 3 <fitur> sertakan <fitur-lain>`.

**"Versi berbeda."** Alat di komputermu tidak sama dengan yang dipakai project atau CI, jadi hasil test-nya bisa berbeda. Pindah versi dulu, lalu ketik `uji` lagi.

**"Commit ditolak."** Baris pertama pesannya harus seperti `feat(pengingat-tugas): kirim pengingat harian`. Biasanya yang tersalin adalah teks lain dari chat.

**"Masih punya pertanyaan terbuka."** Cari tanda `[PERLU DIJAWAB` di dokumen, jawab, lalu hapus tandanya.

**"Ada file lain yang sudah di-stage."** Ada kode yang siap di-commit. Anggota teknis perlu meng-commit atau melepasnya dulu.

**"Ada file yang terlalu besar."** Minta Claude memisahkannya menurut tanggung jawab, commit, lalu jalankan `uji` dan `review` lagi. Batasnya ada di `ukuranFile` pada `.claude/dev-kit.json`, dan hanya manusia yang memutuskan untuk melonggarkannya.

**"Belum dikirim ke server."** Dokumen sudah tersimpan di komputermu, tetapi branch-nya juga membawa kode. Anggota teknis yang mengirimnya.

**"Hook plugin tidak berjalan."** Persetujuan atau pemeriksaan gerbangnya belum terjadi. Perbarui plugin menurut "Memperbarui plugin setiap ada versi baru" di README, tutup dan buka ulang Claude, lalu ketik perintahnya lagi.

**Claude tidak bisa commit atau push.** Baca alasannya. Biasanya sesi itu sedang di branch utama, atau `.claude/settings.json` dari versi lama masih memuat `"Bash(git commit *)"` dan `"Bash(git push *)"`. Hapus dua baris itu, lalu buka ulang Claude.

## Untuk anggota non-teknis

Perintah `setujui` membutuhkan Claude Code yang membuka folder project, misalnya lewat aplikasi desktop. Minta bantuan sekali untuk memasang Git, Node.js, dan akses ke repo. Setelah itu kamu cukup memakai perintah `kebutuhan`, `analisis`, dan `setujui 1`.
