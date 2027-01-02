# Catatan perubahan

## 0.29.0

Pewawancara melapor sendiri ke Om Koor. Kamu tidak lagi diminta membawa pesannya.

- Setelah `setujui 2`, hasil wawancara dicatat lewat skrip dan langsung terbaca Om Koor, papan, dan tab Riwayat. Om Koor tetap diam sampai kamu bertanya
- Syarat mulai yang tidak ada di tabel urutan PR, misalnya fitur lain harus sudah rilis, ikut dilaporkan. Papan menulis "Belum boleh dimulai sebelum ...", bukan "bisa dimulai"
- Penyerahan ke worker ditahan sampai kamu bilang ke Om Koor bahwa syaratnya sudah terpenuhi. Cukup sekali untuk setiap fitur
- Perbaikan: fitur yang disusun di foldernya sendiri kini tampil benar di papan. Sejak 0.28.0, rencana yang sudah disetujui di sana masih tertulis "Gerbang 1 belum disetujui" dan PR-nya tidak muncul
- Perbaikan: worker yang sudah selesai tidak lagi tertinggal dengan tulisan "sedang bekerja". Sebelumnya, menjawab pertanyaan tepat saat worker lain berhenti bisa melanjutkan worker yang sama dua kali, dan laporan selesainya tertimpa. Catatan yang telanjur salah dibetulkan sendiri bila PR-nya sudah digabung
- `bangun` yang diketik sendiri juga menyebutkan syarat itu sebelum kode ditulis

Setelah memperbarui plugin, ketik `/ena-lab-dev-kit:herdr` sekali supaya panelnya ikut diperbarui.

## 0.28.1

Wawancara yang sesinya sudah ditutup tidak lagi tampak seperti sedang menunggu jawabanmu.

- Tandanya menjadi "belum selesai, sesi ditutup", dengan tombol "Lanjutkan". Yang sesinya hidup tetap "giliranmu"
- Sesi yang ditutup atau terputus tidak dihitung di "Putusan" dan "Perlu dijawab", dan tidak diberi perintah `claude attach`
- Mengklik barisnya hanya membuka rinciannya. Sebelumnya klik itu menghidupkan lagi sesi yang baru ditutup, dengan nomor baru
- Baru: "Batalkan wawancara" di panel, atau lewat Om Koor, untuk fitur yang tidak jadi dikerjakan. Sesinya ditutup dan keluar dari daftar. Dokumen, folder, dan branch-nya tidak dihapus, dan bisa dilanjutkan lagi
- `koordinasi berhenti` menyebutkan wawancara yang masih terbuka beserta cara menutupnya, tanpa ikut menutupnya
- Panel menyebutkan cara menutup sesi: `/stop`. Di sesi latar, `/exit` hanya melepas tampilannya dan sesinya tetap berjalan

Setelah memperbarui plugin, ketik `/ena-lab-dev-kit:herdr` sekali supaya panelnya ikut diperbarui.

## 0.28.0

Satu pekerjaan, satu folder. Persetujuan atau perpindahan branch satu fitur tidak lagi mengubah folder yang dipakai fitur lain.

- Setiap wawancara dibuka di folder dan branch fiturnya sendiri sejak awal, misalnya `be_practicum-rencana-susun-beranda`. Folder utama tidak disentuh, dan folder ini di luar batas jumlah folder
- `setujui 1` dan `setujui 2` beberapa fitur boleh dilakukan dalam urutan apa pun
- Perintah untuk fitur itu yang diketik di folder utama diarahkan ke foldernya, lengkap dengan perintah untuk membukanya
- `bangun` ditahan sekali bila folder itu dipegang Claude lain untuk fitur lain, juga saat Claude itu sedang menunggu jawabanmu. Sebelumnya hanya saat sedang bekerja
- `paralel tutup` juga menghapus folder wawancara yang fiturnya sudah digabung
- Draf lama yang belum di-commit tetap diselesaikan di foldernya semula

## 0.27.0

Koordinator sekarang bernama Om Koor, dan diam sampai ditanya.

- Om Koor tidak lagi memantau worker atau mengirim laporan yang tidak diminta. Worker melapor sendiri, dan papannya diperbarui otomatis
- Tanya "sampai mana?" bila kehilangan jejak. Jawabannya paling banyak lima baris: yang menunggu kamu, yang berjalan, dan satu langkah yang sebaiknya dikerjakan sekarang. Yang baru sejak terakhir kamu bertanya ikut diperhitungkan
- Tab Riwayat di panel kanan Herdr dimulai dari dokumen yang menjadi dasar kerja worker, misalnya bagian PR-nya di `rencana.md` atau catatan temuannya, beserta arahan tambahanmu bila ada. Di sesi wawancara, yang tampil permintaan awalnya. Setelah itu perjalanannya: langkah, pertanyaan dan jawabannya, keputusan yang diambil worker, commit, dan laporan akhirnya. Sesi wawancara juga punya tab ini. Pertanyaan, keputusan, dan commit tercatat mulai versi ini
- Worker yang mati mendadak dilanjutkan saat kamu bertanya, membuka `pantau`, atau mengklik barisnya di Herdr, bukan lagi setiap menit
- Di Herdr, mengklik worker yang sesinya sudah ditutup hanya membuka rinciannya di kanan. Sebelumnya terminal koordinator ikut tampil dengan judul worker itu
- Bila dua wawancara memakai satu folder, gerbang 1 fitur lain ditahan sampai fitur yang sedang berjalan disetujui di gerbang 2. Gerbang 2 juga ditolak bila foldernya sudah pindah dari branch tempat gerbang 1 disetujui
- Om Koor menyebutkan urutan persetujuan saat membuka wawancara yang berbagi folder

Setelah memperbarui plugin, ketik `/ena-lab-dev-kit:herdr` sekali supaya panelnya ikut diperbarui.

## 0.26.0

Analisis lebih ringkas, dan diagramnya dipilih sesuai kebutuhan fitur.

- Gerbang 1 tidak lagi meminta diagram use case dan proses bisnis. Yang ditolak hanya analisis yang masih kosong
- Di akhir wawancara `kebutuhan`, Claude merekomendasikan diagram yang berguna untuk fitur itu dan kamu memilihnya. Pilihannya dicatat di baris `Diagram:` dan diikuti `analisis`
- Proses ditulis dengan kalimat pendek. Setiap diagram dibatasi sekitar 10 kotak
- Perubahan status memakai tabel, dan data utama memakai daftar singkat.
- Analisis lama tetap berlaku dan diagramnya tetap bisa ditampilkan

## 0.25.1

Koordinator tidak lagi bertanya untuk pekerjaan yang sudah kamu sebut.

- Menyebut nama fitur persis, misalnya `susun-beranda`, cukup untuk menyerahkan fitur itu atau PR-nya. Sebelumnya hanya nomor yang dikenali, jadi menyerahkan seluruh fitur selalu ditanya
- Fitur dan temuan yang sudah disebut diingat selama sesi koordinator. Nomor PR diingat sampai kamu menyebut pekerjaan lain, karena nomor seperti `FE-1` dipakai ulang di fitur lain
- Nama fitur yang hanya satu kata, misalnya `beranda`, tetap ditanya karena tidak bisa dibedakan dari kata biasa
- Perbaikan: mencari atau membaca skrip penyerahan di luar sesi koordinator tidak lagi ditolak

## 0.25.0

Beberapa PR di satu repo bisa dikerjakan bersamaan.

- Pengaturan baru `"koordinasi": { "workerPerRepo": 2 }` di profil repo. Bawaannya tetap 1, jadi project yang sudah berjalan tidak berubah
- Worker tambahan hanya dimulai bila PR-nya tidak menunggu PR lain, filenya tertulis di rencana dan berbeda dari yang sedang dikerjakan, dan keduanya tidak sama-sama membawa migrasi. Selain itu tetap antre
- Perbaikan: bila branch fitur berubah saat test sebuah worker berjalan, hasil yang baru masuk itu bisa hilang dari gabungannya. Kini penggabungannya ditolak, lalu worker mengulang dengan isi terbaru

## 0.24.0

Masalah lama di branch utama tidak lagi menahan PR fitur.

- Temuan wajib yang sudah ada di branch utama sebelum fitur kini hanya menahan PR akhir, bukan PR yang digabung ke branch fitur. `bangun` juga tidak lagi memindahkanmu dari PR ke temuan itu. Di fitur yang PR-nya langsung ke branch utama, aturannya tetap seperti semula
- Temuan yang dibuat atau diperparah PR itu sendiri tetap menahan PR-nya
- Worker mencatat masalah lama lalu melanjutkan pekerjaannya, tanpa bertanya lebih dulu
- Koordinator menyebut temuan yang menahan pekerjaan lain paling atas beserta apa yang ditahannya, mengusulkan masalah lama dikerjakan lebih awal, dan mengumpulkan temuan kecil untuk setelah fitur selesai

Temuan yang sudah tercatat langsung mengikuti aturan ini, tanpa perlu diubah.

## 0.23.0

Koordinator, wawancara, dan worker lebih jarang meminta izin. Tidak ada pengaman yang dilonggarkan.

- Koordinator memeriksa worker dengan satu perintah, `kabar.mjs <project> <PR>`, yang memuat langkah, commit, file yang belum di-commit, dan layar terakhir sesinya. Sebelumnya ia menyusun perintah terminal sendiri, dan Claude Code bertanya ke kamu hampir setiap kali
- Kabar dari pemantau hanya berisi yang baru dan daftar worker yang masih berjalan, bukan seluruh keadaan. Perubahan di antara dua pemantau tidak terlewat
- Sesi wawancara langsung bisa menulis dokumen di folder repo-nya. Sebelumnya Claude Code menahannya, lalu sesi itu mengubah `.claude/settings.json` project untuk melewatinya
- Worker tidak lagi ditolak karena menulis `{a,b}` di alamat file, memakai folder sementaranya sendiri, atau memakai `../` di pola `sed`. Membaca skrip dev-kit dengan `sed -n` juga boleh
- Worker yang pertanyaannya sudah kamu jawab kembali ke PR-nya. Sebelumnya, bila pertanyaannya tentang temuan yang menahan PR itu, worker ditolak sebelum sempat menjalankan jawabanmu dan papan tetap bertuliskan "bekerja"

Baris `"worktree": { "bgIsolation": "none" }` yang sempat ditambahkan ke `.claude/settings.json` project tidak diperlukan lagi dan boleh dihapus.

## 0.22.0

- Papan dikelompokkan per tugas. Fitur adalah tugas utama, PR dan temuannya menjadi subtugas di bawahnya. Setiap tugas menampilkan tahap, jumlah PR yang selesai, dan satu langkah berikutnya
- Urutannya menurut kepentingan: yang menunggu kamu, terputus, sedang berjalan, lalu yang belum jalan. Fitur yang sudah selesai dan tinggal temuan dipisah. Temuan diurutkan dari yang wajib, keamanan, kebenaran, lalu lainnya
- Papan PR GitHub untuk semua repo project, dibagi menjadi Perlu kamu, Siap digabung, dan Menunggu. Kamu diberi tahu saat ada PR baru yang perlu ditindak
- Dari papan itu kamu bisa memeriksa PR dengan Claude, memperbaiki PR yang tertahan, menyetujui, dan menggabungkan. Menyetujui dan menggabungkan hanya lewat tombol yang kamu tekan, dan ditolak bila isi PR berubah sejak kamu melihatnya
- Perintah baru `/ena-lab-dev-kit:pr <nomor>` untuk memeriksa satu PR. Claude kini juga tidak bisa menyetujui PR sendiri lewat `gh`
- Papan disusun jauh lebih cepat di project dengan banyak temuan, karena Git tidak lagi ditanya hal yang sama berulang kali

Setelah memperbarui plugin, ketik `/ena-lab-dev-kit:herdr` sekali supaya panelnya ikut diperbarui. Papan PR memerlukan `gh` yang sudah login.

## 0.21.0

- Koordinator membuka sesi wawancara sendiri untuk kebutuhan, analisis, dan rencana. Sebelumnya kamu disuruh membuka folder repo-nya dan mengetik perintahnya. Cukup sebut nama fiturnya, misalnya "lanjut susun-beranda"
- Sesinya terpisah dari koordinator, jadi pertanyaannya tidak tercampur kabar worker. Di Herdr barisnya bertanda "giliranmu" saat menunggu jawabanmu
- Draf yang sudah ada dilanjutkan di tempatnya, tanpa pindah branch. Branch fitur tetap dibuat saat `setujui 1`
- Tahap berikutnya berjalan sendiri di sesi itu. Kamu hanya menjawab dan mengetik `setujui`

Setelah memperbarui plugin, ketik `/ena-lab-dev-kit:herdr` sekali supaya panelnya ikut diperbarui.

## 0.20.0

- Koordinator menyiapkan area kerjanya sendiri: folder plugin, semua repo project yang dikenal, dan folder worker. Sebelumnya Claude Code meminta izin setiap kali pekerjaan diserahkan ke worker. Project dan worker baru ikut ditambahkan otomatis
- Sesi biasa dan worker mendapat folder plugin dan repo lain di project yang sama, jadi tidak perlu lagi mengetik `/add-dir` untuk repo pasangan
- Skrip dev-kit dipanggil dengan alamat tanpa `..`, karena Claude Code selalu bertanya untuk alamat seperti itu, juga bila foldernya sudah diizinkan
- Isi plugin yang terpasang tidak bisa diubah Claude lewat alat edit file

Area kerja ditulis di `.claude/settings.local.json` di komputermu. Izin lain di file itu tidak diubah, dan file yang dilacak Git tidak disentuh.

## 0.19.0

- Worker yang selesai langsung membuat pull request di GitHub bila pekerjaannya harus digabung ke branch utama. Untuk PR fitur bentuknya draf sampai `setujui 3`, dan untuk perbaikan temuan PR biasa. Tautannya tampil di papan. Merge tetap kamu
- Bagian yang digabung otomatis ke branch fitur tidak dibuatkan PR, begitu juga temuan yang digabung ke branch PR lain di komputermu
- `setujui 3` mengenali PR yang sudah ada, jadi tidak menyuruh membuatnya lagi
- Bila PR gagal dibuat, misalnya karena `gh` belum login, pekerjaan worker tetap tersimpan dan sebabnya ditampilkan

## 0.18.2

- Board dan `status.md` tetap benar bila repo punya nama berbeda di profilnya dan di `repoTerkait` project inti. Sebelumnya fitur yang dokumennya ada di repo frontend tampil sebagai satu kartu lama yang tidak pernah selesai, dan temuannya tidak punya tombol serta terus tertulis "belum digabung"
- Fitur yang sudah digabung tidak kembali ke "Diproses" saat kode di branch utama berubah karena fitur lain
- Catatan lama di repo pasangan tidak lagi menjadi kartu kedua untuk fitur yang sama
- Panel Herdr memeriksa server dan menyusun ulang board setiap dua menit, jadi merge di GitHub terbaca tanpa menekan "Perbarui". Worker tidak dijalankan dari sini
- Koordinator tetap dikenali setelah Claude atau Herdr dibuka ulang
- Worker yang pekerjaannya sudah digabung hilang sendiri dari daftar kiri. Rinciannya tetap bisa dibuka dari kartunya di bagian Selesai
- Judul dan board tidak lagi menampilkan worker lama saat kamu membuka terminal lain

Setelah memperbarui plugin, ketik `/ena-lab-dev-kit:herdr` sekali supaya panelnya ikut diperbarui.

## 0.18.1

- Pengaman tidak lagi lolos bila jalur foldernya ditulis dengan huruf besar-kecil yang berbeda (Mac dan Windows) atau dengan nama pendek Windows seperti `RUNNER~1`. Sebelumnya Claude bisa mengubah repo terkait atau menghapus dokumen fitur tanpa ditanya
- Di Windows, test-writer tidak lagi ditolak saat menulis di folder test, dan folder yang sudah kamu izinkan tidak lagi meminta izin

## 0.18.0

- Claude boleh commit dan push sendiri di branch kerja. Merge, tag, force push, serta commit dan push langsung di branch utama tetap oleh manusia. Worker tetap memakai skripnya, yang memeriksa hal krusial lebih dulu. Untuk project yang sudah ada, hapus `"Bash(git commit *)"` dan `"Bash(git push *)"` dari `.claude/settings.json`
- Kartu di board dan Papan Herdr punya tombol: "Kerjakan" dan "Serahkan ke worker" membuat worker setelah kamu memastikannya, "Lanjutkan" membuka Claude di folder pekerjaan itu, dan "Buka untuk disetujui" membuka folder yang menunggu gerbang 3
- PR yang sudah punya branch bisa diserahkan ke worker bila nomornya disebut, asalkan foldernya bukan folder utama, tidak ada Claude yang terbuka di sana, dan semua perubahannya sudah di-commit
- Nama "Koordinator" di panel hanya untuk sesi yang perannya aktif. Sebelumnya Claude mana pun di folder yang sama bisa diberi nama itu. Mengkliknya langsung menyalakan perannya
- "Terminal lain" menampilkan folder kerjanya, dan nama PR yang kamu kerjakan sendiri di sana
- Klik ganda pada worker tidak lagi membuka dua tab
- "Coba lagi" di board hanya mengulang PR atau temuan itu, bukan menyalakan seluruh fitur

## 0.17.0

- Koordinator tidak lagi terikat ke satu project. `koordinasi` bisa diketik dari folder mana pun, menampilkan semua project yang dikenal, dan menjalankan worker di repo yang benar
- Di sesi koordinator, pekerjaan cukup disebut dengan bahasa biasa, misalnya "kerjakan T-bca5". Claude yang membuat workernya. Bila nomornya tidak disebut di pesan terakhir, kamu diminta izin sekali
- Worker bisa mengerjakan satu temuan saja, atau satu PR saja, tanpa menyalakan seluruh fitur. Perbaikan temuan tidak pernah digabung otomatis
- Fitur yang dokumennya ada di repo frontend juga bisa dikerjakan worker
- Project dikenal otomatis setelah dev-kit dipakai di sana. `koordinasi kenalkan <nama> <folder>` memberi nama yang lebih mudah disebut
- Perintah dijalankan di folder tempat Claude dibuka. Sebelumnya bisa salah repo bila Claude sempat berpindah folder saat membaca kode
- Panel Herdr: satu Koordinator di atas, semua project di bawahnya, dan pilihan project di board

## 0.16.1

- Kartu di board dan Papan Herdr menampilkan nama fiturnya. Sebelumnya hanya tertulis "Fitur"
- Temuan dipisah dari antrean PR, dan setiap daftar yang panjang dipotong di board. Lengkapnya ada di Papan
- Keterangan yang menyebut banyak file dipersingkat

## 0.16.0

- `koordinasi <fitur>` menyalakan worker backend dan frontend yang mengerjakan PR sendiri setelah gerbang 2, masing-masing di folder terpisah. Bila sebuah repo punya beberapa PR, bagian yang lolos lint, test, uji, dan review digabung otomatis ke branch fitur. Penggabungan ke branch utama tetap oleh manusia
- Worker bertanya hanya untuk hal krusial: kebutuhan atau kontrak berubah, data bisa hilang, celah serius, library baru, aturan atau test yang dilonggarkan, dan pekerjaan yang buntu. Dijawab dengan `jawab`
- Keputusan kecil yang diambil worker dicatat di `keputusan.md` per PR
- `pantau` menampilkan "Perlu kamu jawab" dan daftar worker, termasuk izin yang sedang diminta
- `herdr` memasang tampilan dev-kit di aplikasi Herdr desktop: koordinator dan worker di kiri, sesi Claude di tengah, board di kanan. Dokumen, diagram, dan mockup tampil di sana. `herdr lepas` mengembalikan tampilan semula. Tanpa Herdr, semuanya tetap di browser
- Board Herdr menampilkan meteran sesi 5 jam dan mingguan milik akun Claude yang menjalankan worker
- Sesi worker dibuka dengan akun Claude yang memulainya, dan sesi yang hilang dilanjutkan otomatis
- Project contoh untuk mencoba mode koordinasi: `node contoh/siapkan.mjs <folder baru>`

## 0.15.0

- Commit per PR lebih sedikit: satu untuk semua kode dan test setelah `bangun` selesai, satu untuk semua perbaikan setelah `review`, dan dokumennya disimpan otomatis oleh `setujui 3`. Pemindahan kode lama tetap commit tersendiri
- `bangun` mengerjakan semua potongan tanpa berhenti di setiap potongan, dan menawarkan commit di tengah bila perubahan yang belum tersimpan sudah besar
- Claude harus meminta izin sebelum menjalankan perintah Git yang membuang perubahan yang belum di-commit

## 0.14.0

- Setiap bagian dari fitur yang dipecah diuji dan direview ringan. Uji penuh, termasuk coba manual di perangkat, dilakukan sekali untuk gabungannya. Bagian yang menyentuh login, hak akses, atau data pengguna tetap dicoba manual sebentar
- Hal yang ditunda dibawa otomatis ke uji penuh, dan `setujui 3` mengingatkan yang belum dicentang
- Laporan memisahkan celah, yaitu masalah yang belum ada di rencana, dari sisa pekerjaan yang sudah dijadwalkan di PR lain
- `rencana` memecah PR hanya bila bagiannya bisa dirilis sendiri atau terlalu besar untuk direview sekaligus
- Perbaikan kecil setelah review ringan tidak perlu mengulang `uji` dan `review`

## 0.13.0

- `paralel` memeriksa kode dulu sebelum menampilkan perintah untuk terminal kedua: file yang sama, fungsi yang sedang diubah PR lain, migrasi, dan alur yang bertemu. Hasilnya memisahkan yang terbukti di kode dari yang masih dugaan. Rencana lama yang belum menulis file per PR ikut tercakup
- `bangun` di terminal kedua membaca hasil pemeriksaan itu, dan memeriksa sendiri bila PR-nya dimulai tanpa `paralel`
- `paralel tutup` juga menghapus folder dan branch yang batal dipakai, selama belum ada pekerjaan di sana
- Folder yang baru disiapkan tidak diambil alih oleh perintah `paralel` berikutnya, dan mengetik perintah yang sama menampilkan lagi petunjuknya

## 0.12.0

- Perintah `paralel` menyiapkan folder kerja terpisah, supaya beberapa PR atau fitur bisa dikerjakan bersamaan di terminal berbeda. `paralel tutup` menghapus folder yang sudah selesai
- Dua terminal tidak bisa mengambil PR yang sama, dan `bangun` menyebutkan PR yang bisa dikerjakan bersamaan
- Hasil uji, hasil review, dan persetujuan setiap PR disimpan di `docs/fitur/<fitur>/pr/<pr>/`, supaya PR yang berjalan bersamaan tidak bentrok. Hasil di tempat lama tetap dibaca
- `setujui 3` berhenti bila PR bentrok dengan isi terbaru branch tujuannya
- `bangun` mengingatkan bila Claude di terminal lain masih bekerja di folder yang sama
- Cara memperbarui plugin ditulis lengkap di README

## 0.11.0

- Fitur dengan beberapa PR dalam satu repo: PR kecil digabung ke branch fitur, lalu satu PR akhir ke branch utama setelah gabungannya diuji dan direview. Fitur satu PR tetap langsung ke branch utama
- Fitur yang rencananya sudah disetujui sebelum versi ini tetap memakai cara lama
- `bangun` memberi tahu bila branch fitur tertinggal dari branch utama, dan menahan PR akhir sampai perubahannya diambil
- `setujui 3` memberi tahu bila CI tidak berjalan untuk PR ke branch fitur
- Claude boleh membuat pull request bila pengguna memintanya. Merge tetap dilakukan manusia

## 0.10.0

- Repo pasangan selalu memakai versi terakhir yang disetujui di project inti, di branch mana pun project inti sedang berada
- `kebutuhan`, `analisis`, dan `rencana` berhenti bila diketik di repo yang salah, dan menyebut folder yang benar. Fitur yang sama tidak bisa dibuat dua kali
- Hal di luar rencana PR dicatat sebagai temuan di `docs/temuan/`, dengan daftar gabungan `TEMUAN.md` yang sama di semua branch dan repo
- Temuan wajib dikerjakan di branch baru dan menahan gerbang 3 sampai digabung. Yang lain hanya dicatat
- Satu aturan nama branch untuk semua repo: `feat/<fitur>`, `feat/<fitur>-<pr>`, `fix/<fitur>-<temuan>`, dan `fix/<temuan>`. Branch lama tetap dikenali

## 0.9.0

- Rincian celah keamanan yang masih terbuka hanya disampaikan di chat. `hasil-review.md` dan `hasil-uji.md` memuat ringkasannya, dan rincian di tabel temuan ditolak saat file ditulis serta di gerbang 3
- `uji` membandingkan versi alat yang terpasang dengan versi project dan CI sebelum test dijalankan
- Gerbang 3 berhenti bila branch membawa dokumen fitur lain. Dokumen fitur baru juga tidak lagi di-commit ke branch milik fitur lain
- Persetujuan ulang gerbang 1 dan 2 menampilkan bagian yang berubah dulu. Perintah yang diketik tanpa perubahan dokumen tidak lagi membuka gerbang sesudahnya
- Hook Git `commit-msg` dipasang saat `bangun` dan menolak pesan di luar `tipe(scope): ringkasan`. Matikan dengan `"formatCommit": false` di profil
- `setujui 3` menyiapkan judul, deskripsi, dan tautan PR, serta menyebutkan apa yang diketik setelah merge
- Pull request dibuat manusia, dan aturan ini sekarang sama di skill, hook, serta contoh `AGENTS.md`

## 0.8.0

- Perintah `pantau` membuka papan Antre, Diproses, dan Selesai untuk semua fitur dan repo. Halamannya memuat ulang sendiri
- Langkah di dalam setiap PR dicatat selama `bangun`, dan tampil di papan serta `status.md`
- Sesi yang terputus ditandai. Perintah tahap berikutnya memberi tahu Claude langkah terakhir, file terakhir, dan perubahan yang belum di-commit

## 0.7.1

- `setujui` menerima nomor gerbang sebelum atau sesudah nama fitur
- Bila `setujui 1` atau `setujui 2` diketik di repo pasangan, pesannya menyebut folder project inti tempat perintah itu harus diketik
- Skill menyebutkan bentuk perintah `setujui` yang tepat dan tempat mengetiknya
- Agent harus meminta izin sebelum menghapus atau memindahkan dokumen fitur, juga di mode otomatis

## 0.7.0

- Repo pasangan mengambil dokumen yang disetujui dari project inti secara otomatis saat `bangun`, `uji`, `review`, atau `lihat` diketik. `sambungkan` hanya dipakai untuk memulihkan salinan yang telanjur diubah
- `siapkan` menanyakan folder project lain, perannya, dan project intinya sekali saja, lalu mengenalkannya ke repo pasangan
- Dokumen yang masih ditulis di project inti, misalnya hasil uji, tidak lagi menahan repo pasangan

## 0.6.0

- `bangun` dan `setujui 3` mengenali PR-nya sendiri. Nama PR hanya ditulis bila ingin mendahulukan PR lain
- Setelah sebuah PR digabung, `bangun` memilih PR berikutnya dan membuat branch-nya
- `status.md` berisi status semua PR, dengan isi yang sama di setiap repo, dan diperbarui setiap kali perintah dev-kit diketik
- PR yang digabung di GitHub terbaca sendiri, tanpa `git fetch` manual

## 0.5.0

- Urutan PR dijaga di semua repo: `bangun` berhenti bila prasyaratnya belum digabung, dan `setujui 3` berhenti bila PR belum boleh digabung
- Tabel "Urutan kerja" di `rencana.md` punya kolom "Mulai setelah" dan "Gabung setelah", dan diperiksa di gerbang 2
- `bangun` dan `setujui 3` memakai nama PR, misalnya `BE-1`
- `lihat` menampilkan urutan dan status PR di semua repo
- Rencana yang disetujui sebelum versi ini tetap jalan, dengan peringatan bahwa urutannya tidak diperiksa

## 0.4.0

- Perintah `lihat` membuka semua diagram, mockup, dan dokumen fitur sebagai satu halaman di browser, tanpa internet
- `analisis` wajib punya diagram use case dan proses bisnis dengan satu lajur per pelaku
- `rencana` memilih diagram teknis sesuai kebutuhan fitur: urutan, komponen, data, status, atau kelas
- `rencana` membuat mockup layar dan menunggu tanggapan sebelum rencana diselesaikan. Mockup dikunci di gerbang 2 dan ikut tersalin oleh `sambungkan`
- Diagram yang rusak dan mockup yang berisi skrip ditolak sebelum disetujui
- Dokumen yang dihapus setelah disetujui sekarang ketahuan
- Fitur yang gerbangnya sudah disetujui tidak terpengaruh

## 0.3.4

- File otomatis dari Finder dan Windows Explorer, misalnya `.DS_Store`, tidak lagi menahan gerbang dan tidak ikut di-commit

## 0.3.3

- `setujui` dan `sambungkan` kembali berjalan di repo yang memakai larangan membaca di luar repo. Sejak 0.3.1, larangan itu ikut menahan skrip plugin
- Pemeriksaan gerbang di `rencana`, `bangun`, `uji`, dan `review` dijalankan hook saat pengguna mengetik perintah, jadi tidak lagi bergantung pada izin atau pada agent
- Hasil persetujuan langsung tampil di layar

## 0.3.2

- Pengaman wilayah mengenali folder pengaturan Claude yang diganti lewat `CLAUDE_CONFIG_DIR`, sehingga file milik Claude sendiri dan izin di pengaturan akun itu tidak ditanyakan lagi

## 0.3.1

- Claude menanyakan letak repo pasangan dan tidak mencarinya sendiri di komputer pengguna
- Membuka folder di luar repo harus seizin pengguna, juga di mode otomatis
- `siapkan` memasang larangan membaca di luar repo di `.claude/settings.json`, sehingga tetap berlaku saat plugin tidak aktif
- Bila perintah plugin tidak dikenali, `AGENTS.md` menyuruh Claude berhenti
- Cara memasang plugin supaya selalu aktif di satu komputer

## 0.3.0

- Backend dan frontend bisa direncanakan bersama: satu kebutuhan, analisis, dan rencana di repo induk
- Perintah `sambungkan` menyalin dokumen yang sudah disetujui ke repo pasangan
- `kontrak.md` wajib untuk fitur bersama dan dikunci di gerbang 2
- Agent hanya boleh membaca repo terkait, tidak mengubahnya
- Mode terpisah tetap berjalan seperti sebelumnya

## 0.2.2

Perbaikan dari uji coba fitur pertama di INGRAM:

- `kebutuhan` mengusulkan pemecahan saat cakupan melebar
- `analisis` memasangkan setiap aturan dan hak dengan kriteria
- `rencana` membagi kerja menjadi PR yang aman dirilis sendiri, mendahulukan celah keamanan, dan menaruh test penting di CI
- Panduan untuk fitur yang dipecah menjadi beberapa PR

## 0.2.1

- Perintah yang hanya menampilkan daftar tag, misalnya `git tag --sort=-creatordate`, tidak lagi diblokir

## 0.2.0

- Skill otomatis `struktur-kode`
- Batas ukuran file: diingatkan saat file ditulis dan ditahan di gerbang 3

## 0.1.0

- Perintah `siapkan`, `kebutuhan`, `analisis`, `rencana`, `bangun`, `uji`, `review`, dan `setujui`
- Skill otomatis `keamanan`, `desain-ui`, dan `ux-layar`
- Lima agent, pengaman commit, pemeriksa gerbang, dan template profil
