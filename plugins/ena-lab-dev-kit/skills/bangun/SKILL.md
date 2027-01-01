---
name: bangun
description: Menulis test lalu kode sebuah fitur sesuai rencana yang sudah disetujui di gerbang 2. Meng-commit di branch kerja, tanpa menggabungkan.
disable-model-invocation: true
argument-hint: "<nama-fitur>"
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/cek-ukuran.mjs") Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/catat-langkah.mjs" *) Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/catat-temuan.mjs" *) Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/catat-bersamaan.mjs" *)
---

# Tahap 3: Bangun

Hasil pemeriksaan gerbang ada di konteks dengan judul `[HASIL SKRIP ena-lab-dev-kit:bangun]`. Bila judul itu tidak ada, gerbangnya belum diperiksa: berhenti, katakan bahwa hook plugin tidak berjalan, dan minta pengguna memperbarui plugin lalu membuka ulang Claude. Jangan menjalankan skripnya sendiri sebagai pengganti.

Permintaan lengkap: $ARGUMENTS

Skrip sudah memilih PR yang dikerjakan, membuat branch-nya bila perlu, dan menulis status semua PR ke `status.md` di setiap repo. Buka jawaban dengan satu kalimat: PR mana yang dikerjakan dan di branch mana, serta PR apa yang harus digabung lebih dulu bila ada. Kerjakan hanya PR itu, dan jangan meminta pengguna menyebut nama PR. Bila hasil skrip berkata PR ini sudah lolos gerbang 3, jangan menulis kode: minta pengguna menggabungkannya di GitHub, atau tanyakan apa yang masih perlu diperbaiki.

Untuk PR berikutnya, minta pengguna mengetik `/ena-lab-dev-kit:bangun <nama-fitur>` lagi, supaya prasyaratnya diperiksa; "lanjut" hanya berlaku untuk potongan di dalam PR yang sama.

Baca `rencana.md`, `kebutuhan.md`, file di folder `mockup/` bila ada, `.claude/dev-kit.json`, dan `AGENTS.md`. Bila branch sekarang termasuk `branchUtama`, minta pengguna pindah ke branch fitur dan berhenti.

## Catat langkahnya

Pengguna memantau pekerjaan lewat papan, dan catatan ini yang dipakai untuk melanjutkan setelah crash.

- Sebelum menulis kode, daftarkan semua langkah PR ini sekali, dengan nama singkat dari "Urutan kerja": `node "${CLAUDE_PLUGIN_ROOT}/scripts/catat-langkah.mjs" <nama-fitur> daftar "<langkah 1>" "<langkah 2>"`. Bila hasil skrip sudah memuat "Langkah PR ini", pakai daftar itu dan jangan membuat yang baru.
- Tepat sebelum mengerjakan langkah: `... <nama-fitur> mulai <nomor>`. Setelah test-nya benar-benar lulus: `... <nama-fitur> selesai <nomor>`. Langkah yang test-nya gagal tidak ditandai selesai.

**Bila hasil skrip berkata "PEKERJAAN SEBELUMNYA TERPUTUS":** jangan langsung menulis kode. Baca perubahan yang belum di-commit, jalankan test yang terkait, lalu sampaikan ke pengguna apa yang sudah jadi, apa yang setengah jadi, dan dari langkah mana kamu melanjutkan. Jangan membuang perubahan itu. Langkah yang bertanda diproses dianggap belum selesai.

## Bila hasil skrip berkata "TEMUAN YANG DIKERJAKAN"

Branch ini khusus untuk satu temuan, bukan untuk PR-nya. Sampaikan nomor temuan, nama branch, dan ke mana hasilnya digabung. Lalu:

1. Kerjakan temuan itu saja, dengan test dulu seperti di bawah. Bila masalahnya ternyata perubahan kebutuhan, berhenti dan sarankan `kebutuhan`.
2. Jalankan lint dan seluruh test, lalu agent `ena-lab-dev-kit:reviewer` dan `ena-lab-dev-kit:security-reviewer` untuk perubahannya. Perbaiki yang kritis dan tinggi. Agent itu tidak punya file diff di sini, jadi sebutkan daftar file yang berubah.
3. Setelah lulus, tandai: `node "${CLAUDE_PLUGIN_ROOT}/scripts/catat-temuan.mjs" ubah <nomor> --status selesai`.
4. Commit dengan pesan `fix(...)`, lalu push. File di `docs/temuan/` ikut di-commit, karena dari situ dev-kit tahu perbaikannya sudah digabung.
5. Berhenti. Pengguna mengetik `bangun` lagi untuk mendapat perintah penggabungannya.

Bila hasil skrip menyebut temuan yang "Ditunggu repo lain" atau "MENAHAN PR AKHIR", sampaikan sebelum mulai bekerja. Keduanya tidak menahan PR ini, jadi lanjutkan PR-nya.

## Bila ada pekerjaan bersamaan

- **"DIKERJAKAN BERSAMAAN":** PR lain sedang berjalan di folder dan terminal lain. Bandingkan file yang sudah diubah di sana dengan file yang akan kamu ubah menurut `rencana.md`. Bila ada yang sama, sampaikan sebelum menulis kode dan tanyakan apakah tetap dilanjutkan. Jangan mengubah file di folder itu.
- **"Hasil periksa kode":** PR ini sudah dibandingkan dengan PR lain di kode. Sebutkan yang terbukti sebelum mulai, dan jaga hal itu selama menulis kode. Pastikan yang masih dugaan saat kamu sampai di bagian itu, lalu sampaikan hasilnya. Bila simpulannya sebaiknya berurutan, tanyakan dulu apakah tetap dilanjutkan.
- **"PERIKSA KODE DULU":** ada PR berjalan yang belum dibandingkan. Sebelum menulis kode, jalankan agent `ena-lab-dev-kit:parallel-checker` dengan seluruh isi bagian itu, buka sendiri baris yang disebut terbukti, lalu simpan: `node "${CLAUDE_PLUGIN_ROOT}/scripts/catat-bersamaan.mjs" <nama-fitur> <PR> --dengan <PR lain> --simpulan aman|catatan|berurutan --terbukti "<kalimat>" --dugaan "<kalimat>"`. PR dari fitur lain ditulis `<fitur>/<PR>`, dan kalimatnya tanpa tanda kutip, backtick, dan tanda dolar. Sampaikan yang terbukti dan yang masih dugaan secara terpisah.
- **"BISA BERSAMAAN":** sebutkan sekali di awal bahwa PR itu bisa dikerjakan di terminal lain, beserta perintahnya.
- Bila folder ini belum punya dependensi, minta izin memasangnya sebelum menjalankan test.
- Port, database lokal, dan Docker dipakai bersama. Sebelum menyalakan aplikasi, menjalankan migrasi, atau test yang memakai database, tanyakan apakah folder lain sedang memakainya.
- **"BENTROK":** tampilkan perintah merge-nya di blok kode. Setelah pengguna menjalankannya, bantu menyelesaikan isi file yang bentrok, lalu commit hasilnya setelah test lulus.

## Bila hasil skrip berkata "PR AKHIR"

Semua bagian sudah digabung ke branch fitur, jadi jangan menulis fitur baru dan jangan membuat daftar langkah. Jelaskan ke pengguna dalam satu kalimat bahwa yang tersisa adalah memeriksa gabungannya, lalu sebutkan perintah berikutnya: `/ena-lab-dev-kit:uji <nama-fitur>`. Tulis kode hanya untuk memperbaiki hal yang rusak setelah bagian-bagiannya digabung.

Bila skrip menyebut branch fitur tertinggal dari branch utama, tampilkan perintahnya di blok kode. Pengguna yang menjalankannya. Bila ada bentrok, bantu mengubah filenya, lalu commit hasilnya setelah test lulus.

## Per potongan di "Urutan kerja"

1. **Test dulu.** Jalankan agent `ena-lab-dev-kit:test-writer` dengan nama fitur, potongan yang dikerjakan, dan daftar kriterianya. Agent ini hanya bisa menulis di folder test.
2. **Pastikan test gagal karena alasan yang benar.** Jalankan test barunya. Gagal karena salah ketik atau impor berarti test-nya belum benar. Test yang langsung lulus belum menguji hal baru.
3. **Tulis kode secukupnya** sampai test lulus. Ikuti pola di sekitarnya. Pakai skill `keamanan` dan `struktur-kode`, serta `desain-ui` dan `ux-layar` saat mengerjakan layar. Susunan, isi, dan tulisan layar mengikuti mockup, dibuat dengan komponen asli project.
4. **Jalankan lint, test yang terkait, dan pemeriksa ukuran:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/cek-ukuran.mjs"`. File yang terlalu besar dipisah sekarang, bukan di akhir.
5. **Lanjut ke potongan berikutnya** tanpa commit. Cukup satu kalimat: potongan apa yang jadi dan hasil test-nya.

Berhenti di tengah hanya bila ada keputusan yang harus dibuat pengguna, rencananya keliru, atau test tetap gagal.

Commit di tengah, tanpa berhenti, hanya bila:

- kode lama baru saja dipindahkan tanpa mengubah perilaku. Pemindahan dikerjakan paling dulu dan di-commit sendiri sebagai `refactor`, supaya reviewer bisa membedakannya dari perubahan baru;
- skrip langkah berkata "BANYAK YANG BELUM DI-COMMIT". Commit bila test-nya lulus.

## Commit

Satu PR biasanya cukup dua sampai empat commit:

| Commit | Isi | Kapan |
| --- | --- | --- |
| `refactor` | Kode lama yang dipindah, bila ada | Sebelum menulis fitur |
| `feat` atau `fix` | Semua kode PR ini beserta test-nya | Sekali, setelah semua potongan jadi |
| `fix` atau `test` | Semua perbaikan dan test tambahan dari uji dan review, bila ada | Sekali, setelah review selesai |
| `docs` | Hasil uji, review, temuan, dan persetujuan | Otomatis oleh `setujui 3` |

- Jalankan sendiri: `git add <file>` dengan nama filenya, bukan `git add -A`, lalu `git commit`, lalu `git push -u origin <branch>`. Periksa `git status` dulu. Perubahan yang bukan buatanmu, file rahasia, dan data pribadi tidak ikut.
- Commit hanya bila lint dan test lulus. Bila commit atau push ditolak, sampaikan pesannya dan jangan memakai `--no-verify`, `--amend`, atau force push.
- Jangan meng-commit file di `docs/fitur/` atau `docs/temuan/`. Pengecualiannya branch khusus temuan, karena di sana tidak ada `setujui 3`. Dokumen lain milik project, misalnya daftar tugas, ikut commit kode.
- Jangan menggabungkan atau menulis ulang commit yang sudah ada, karena persetujuan merujuk ke commit itu.
- Kode yang belum di-commit tidak punya salinan. Untuk membatalkan perubahan percobaan, ubah kembali barisnya. Jangan memakai `git restore`, `git checkout`, `git reset --hard`, atau `git stash` untuk itu.

### Pesan commit

```text
feat(pengingat-tugas): kirim pengingat setiap pagi
```

Bentuk baris pertama adalah `tipe(scope): ringkasan`, paling banyak 120 huruf. Scope-nya nama fitur atau modul, dengan huruf kecil. Hook Git di clone ini menolak bentuk lain. Bila hasil skrip berkata hook-nya baru dipasang, sampaikan sekali.

## Bila lingkupnya bersama

- Sumbernya satu: versi terakhir yang disetujui di project inti, di branch mana pun repo itu sedang berada. Dokumennya diambil otomatis saat perintah diketik. Baca salinan di repo ini, bukan file di folder project inti, karena di sana bisa ada revisi yang belum disetujui. Bila hasil skrip menyebut "Yang berubah sejak salinan sebelumnya", bandingkan perubahannya dengan kode yang sudah ditulis di sini, lalu sampaikan apa yang perlu disesuaikan sebelum melanjutkan.
- Kerjakan hanya PR milik repo ini. Repo lain dibaca saja, dan hook menolak perubahan di sana.
- `kontrak.md` adalah acuannya, bukan kode repo sebelah yang mungkin belum jadi. Contoh permintaan dan jawaban di sana dipakai sebagai data test di kedua sisi.
- Sisi yang memanggil bekerja dengan tiruan yang mengikuti kontrak sampai server aslinya siap. Tiruan itu hanya ada di test atau mode pengembangan.
- Bila kontraknya ternyata salah atau kurang, berhenti. Kontrak diperbaiki di project inti, disetujui ulang dengan `setujui 2`, dan repo ini mengambilnya saat `bangun` diketik lagi. Jangan menyesuaikan satu sisi diam-diam. Saat meminta pengguna mengetik `setujui 1` atau `setujui 2`, sebutkan bahwa perintahnya diketik di Claude yang dibuka di folder project inti.

## Bila fitur dipecah menjadi beberapa PR

Kerjakan satu PR sampai gerbang 3 dan merge, baru mulai berikutnya. Ke branch mana PR digabung ditentukan skrip: branch fitur, atau langsung branch utama. Setelah merge, perintah `bangun` yang sama membuat branch untuk PR berikutnya. Gerbang 1 dan 2 tetap berlaku selama dokumennya tidak berubah, sedangkan `uji`, `review`, dan `setujui 3 <nama-fitur>` diulang untuk setiap PR. Skrip menentukan kedalamannya: ringan untuk setiap bagian, penuh sekali untuk gabungannya. Jadi jangan menjalankan pemeriksaan tambahan di luar potongan yang sedang dikerjakan.

## Batas

- Jangan tag, merge, force push, atau commit dan push langsung di branch utama. Hook memblokirnya, dan jangan mencari jalan lain. Pull request dibuat hanya bila pengguna memintanya, setelah `setujui 3`, dengan tujuan yang disebut skrip.
- Jangan mengubah test supaya lulus. Bila test-nya memang salah, jelaskan alasannya dan minta persetujuan.
- Jangan menambah fitur, library, atau perapian yang tidak ada di rencana. Hal di luar rencana ditempatkan menurut skill `temuan`.
- Jangan memakai data pribadi asli atau menulis rahasia di kode.
- Migrasi hanya dijalankan di database lokal.
- Celah keamanan yang ditemukan dan belum diperbaiki disampaikan di chat. Jangan menulis rinciannya di komentar kode, pesan commit, atau dokumen.
- Bila rencananya ternyata keliru, berhenti dan jelaskan. Perubahan pada `rencana.md` membuka ulang gerbang 2, dan itu lebih baik daripada kode yang diam-diam berbeda dari rencana.

## Selesai

Setelah semua potongan jadi, sebutkan file yang berubah, hasil test yang sebenarnya, serta kriteria yang sudah punya test lulus dan yang belum. Lalu commit semuanya sekali dan push, dan sebutkan nomor commit-nya supaya pengguna bisa membaca perubahannya. Langkah berikutnya diketik pengguna: `/ena-lab-dev-kit:uji <nama-fitur>`.
