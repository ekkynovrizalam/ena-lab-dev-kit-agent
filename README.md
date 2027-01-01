# ena-lab-dev-kit

Alur pengembangan software dengan Claude Code untuk berbagai stack: lima tahap, empat gerbang. Claude mengerjakan, meng-commit, dan mengirim kode di branch kerja. Manusia menyetujui setiap gerbang dan menggabungkannya ke branch utama.

Versi saat ini mencakup tahap kebutuhan sampai review, ditambah mode koordinasi dan tampilan Herdr. Keduanya pilihan. Skill `pentest`, `kinerja`, `operasi`, `rilis`, dan `perbaiki` menyusul.

## Yang dibutuhkan

- Claude Code 2.1.295 atau lebih baru
- Node.js 18 atau lebih baru di setiap komputer, apa pun stack project-nya. Tanpa Node, perintah terminal dan penulisan file oleh agent diblokir.
- Git, dengan nama dan email yang benar

## Mencoba tanpa memasang

```bash
claude --plugin-dir <folder-repo-ini>/plugins/ena-lab-dev-kit
```

Untuk mencoba mode koordinasi tanpa menyentuh project asli, buat dulu project contohnya dengan `node contoh/siapkan.mjs <folder baru>`, lalu ikuti petunjuk yang ditampilkan.

## Memasang supaya selalu aktif di satu komputer

`--plugin-dir` hanya berlaku untuk satu sesi. Kalau lupa menulisnya, perintah plugin tidak dikenali dan pengamannya mati. Pasang sekali seperti ini:

```bash
claude plugin marketplace add <folder-repo-ini>
claude plugin install ena-lab-dev-kit@ena-lab
```

Bila memakai lebih dari satu folder pengaturan Claude lewat `CLAUDE_CONFIG_DIR`, ulangi pemasangannya untuk masing-masing folder.

## Memasang di project

```bash
claude plugin marketplace add <organisasi>/<repo> --scope project
claude plugin install ena-lab-dev-kit@ena-lab --scope project
```

Perintah pertama cukup sekali per repo, lalu manusia meng-commit `.claude/settings.json`. Perintah kedua dijalankan setiap anggota. Setelah itu buka Claude Code di folder project dan ketik `/ena-lab-dev-kit:siapkan`.

Pastikan plugin benar-benar aktif sebelum mulai: ketik `/` dan cari perintah `ena-lab-dev-kit`. Bila tidak muncul, buka Claude Code di folder itu secara interaktif dan setujui pertanyaan kepercayaan folder. Selama plugin tidak aktif, pengamannya juga tidak bekerja.

## Memperbarui plugin setiap ada versi baru

Isi setiap versi ada di [CHANGELOG.md](CHANGELOG.md). Baca dulu, karena sebagian versi meminta langkah tambahan di project yang sudah ada.

1. Bila marketplace-nya dipasang dari folder di komputermu, ambil dulu isi terbarunya. Lewati langkah ini bila dipasang dari GitHub (`<organisasi>/<repo>`):

   ```bash
   git -C <folder-repo-ini> pull
   ```

2. Perbarui katalog, lalu plugin-nya:

   ```bash
   claude plugin marketplace update ena-lab
   claude plugin update ena-lab-dev-kit@ena-lab
   ```

   Bila plugin dipasang dengan `--scope project`, jalankan di folder project itu dan tambahkan `--scope project` di perintah kedua.

3. Tutup dan buka ulang Claude Code. Sesi yang masih terbuka tetap memakai versi lama.
4. Periksa versinya dengan `claude plugin list`.
5. Bila memakai Herdr, ketik `/ena-lab-dev-kit:herdr` sekali supaya panelnya ikut baru.

**Lebih dari satu akun Claude.** Setiap folder pengaturan punya salinan plugin sendiri, jadi ulangi langkah 2 untuk masing-masing:

```bash
CLAUDE_CONFIG_DIR=~/.claude-akun2 claude plugin marketplace update ena-lab
CLAUDE_CONFIG_DIR=~/.claude-akun2 claude plugin update ena-lab-dev-kit@ena-lab
```

**Versi baru diterima sebagai zip.** Salin isinya ke repo plugin ini, commit dan push, lalu mulai dari langkah 2:

```bash
cp -R <folder-hasil-ekstrak>/. <folder-repo-ini>/
cd <folder-repo-ini>
grep '"version"' plugins/ena-lab-dev-kit/.claude-plugin/plugin.json
git add -A
git commit -m "feat(dev-kit): perbarui ke versi baru"
git push
```

Cara memakainya ada di [PANDUAN.md](PANDUAN.md).

## Yang dijaga dan batasnya

| Penjaga | Yang dicegah |
| --- | --- |
| Hook perintah | Agent menjalankan tag, merge, force push, commit atau push langsung di branch utama, atau perintah `gh` yang mengubah isi repo. Membuat pull request hanya bila diminta, kecuali oleh skrip worker setelah pekerjaannya lolos |
| Hook wilayah | Agent membuka folder di luar repo tanpa izin. Pengguna ditanya dulu, juga di mode otomatis |
| Hook file | Agent menulis `persetujuan.json` atau mengubah repo terkait; `test-writer` menulis di luar folder test |
| Pemeriksa gerbang | `rencana` sebelum gerbang 1, serta `bangun`, `uji`, dan `review` sebelum gerbang 2 |
| Mode koordinasi | Worker menggabungkan bagian yang test-nya gagal, punya temuan kritis atau tinggi, atau mengubah hal krusial tanpa jawaban pengguna. Branch utama tidak pernah disentuh |
| Skrip `sinkron` | Repo pasangan memakai dokumen yang belum disetujui atau sudah ketinggalan |
| Izin membuang perubahan | Perintah Git yang menghapus perubahan yang belum di-commit, tanpa izin pengguna |
| Skrip `setujui` | Commit yang berisi file selain dokumen fitur dan `TRACKER.md`, dokumen fitur lain yang ikut masuk PR, dan rincian celah terbuka di tabel temuan |
| Folder kerja | Dua terminal mengambil PR yang sama, dan agent mengubah file di folder kerja PR lain |
| Aturan branch | Agent membuat branch dengan nama di luar aturan. Branch yang dibuat orang tidak diperiksa |
| Daftar temuan | Gerbang 3 selama temuan wajib belum selesai dan digabung. Masalah lama di branch utama hanya menahan PR yang menuju branch utama |
| Pemeriksa sumber | `kebutuhan`, `analisis`, dan `rencana` diketik di repo yang salah, atau fitur yang sama dibuat dua kali |
| Hook Git `commit-msg` | Pesan commit di luar `tipe(scope): ringkasan`, di clone yang pernah menjalankan `bangun` |
| Pemeriksa gambar | Gerbang 1 tanpa diagram use case dan proses bisnis, gerbang 2 tanpa mockup untuk fitur yang punya layar, diagram yang tidak bisa digambar, dan mockup yang berisi skrip atau isi dari internet |
| Pemeriksa ukuran | File baru yang melewati batas, dan file lama yang besar tetapi terus bertambah, di gerbang 3 |

Batas ukuran diatur di `ukuranFile` pada `.claude/dev-kit.json`. Bawaannya 300 baris berisi per file, dan baris kosong tidak dihitung.

Fitur yang mengubah backend dan frontend sekaligus bisa direncanakan sekali di project inti. Folder dan peran pasangannya ditanyakan sekali oleh `siapkan` di project inti, dan repo pasangan mengambil dokumennya otomatis.

Persetujuan menyimpan sidik isi dokumen. Dokumen yang berubah setelah disetujui harus disetujui ulang.

Area kerja Claude disiapkan dev-kit sendiri di `.claude/settings.local.json`, yang tidak ikut di-commit. Isinya folder plugin dan repo lain di project yang sama, beserta folder kerjanya. Setelah `koordinasi` diketik di sebuah folder, semua project yang dikenal ikut ditambahkan di folder itu, dan tetap berlaku untuk sesi berikutnya di sana. Yang ditambahkan hanya project yang sudah pernah kamu pakai dengan dev-kit di komputer ini, dan foldernya sendiri harus memakai dev-kit. Daftar `repoTerkait` di profil saja belum memberi izin. Folder lain tetap ditanyakan, atau kamu izinkan dengan `/add-dir <folder>`. Mengubah file di repo atau project lain lewat alat edit tetap ditolak hook.

Hook tidak bisa mengenali semua cara. Skrip yang membuka file sendiri bisa membaca di luar repo. Saat plugin tidak aktif, `blockReadsOutsideWorkingDirectories` menahan alat baca file, tetapi sebagian perintah terminal masih bisa lolos di mode otomatis. Skrip project yang menjalankan Git di dalamnya bisa lolos, dan identitas penyetuju diambil dari pengaturan Git di komputer masing-masing. Karena itu setiap repo tetap wajib memasang proteksi branch utama dan review oleh manusia di GitHub.

## Mengembangkan plugin

```bash
claude plugin validate . --strict
cd plugins/ena-lab-dev-kit
node --test uji/*.test.mjs
claude plugin eval .
```

Dua perintah terakhir berbeda: `node --test` memeriksa skrip pengaman, sedangkan `claude plugin eval` memeriksa jawaban Claude dan memakai kuota akun. Naikkan `version` di `plugin.json` dan isi `CHANGELOG.md` setiap rilis.
