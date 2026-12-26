---
name: bangun
description: Menulis test lalu kode sebuah fitur sesuai rencana yang sudah disetujui di gerbang 2. Tidak meng-commit apa pun.
disable-model-invocation: true
argument-hint: "<nama-fitur>"
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../../scripts/cek-ukuran.mjs") Bash(node "${CLAUDE_SKILL_DIR}/../../scripts/catat-langkah.mjs" *)
---

# Tahap 3: Bangun

Hasil pemeriksaan gerbang ada di konteks dengan judul `[HASIL SKRIP ena-lab-dev-kit:bangun]`. Bila judul itu tidak ada, gerbangnya belum diperiksa: berhenti, katakan bahwa hook plugin tidak berjalan, dan minta pengguna memperbarui plugin lalu membuka ulang Claude. Jangan menjalankan skripnya sendiri sebagai pengganti.

Permintaan lengkap: $ARGUMENTS

Skrip sudah memilih PR yang dikerjakan, membuat branch-nya bila perlu, dan menulis status semua PR ke `status.md` di setiap repo. Buka jawaban dengan satu kalimat: PR mana yang dikerjakan dan di branch mana, serta PR apa yang harus digabung lebih dulu bila ada. Kerjakan hanya PR itu, dan jangan meminta pengguna menyebut nama PR. Bila hasil skrip berkata PR ini sudah lolos gerbang 3, jangan menulis kode: minta pengguna menggabungkannya di GitHub, atau tanyakan apa yang masih perlu diperbaiki.

Untuk PR berikutnya, minta pengguna mengetik `/ena-lab-dev-kit:bangun <nama-fitur>` lagi, supaya prasyaratnya diperiksa; "lanjut" hanya berlaku untuk potongan di dalam PR yang sama.

Baca `rencana.md`, `kebutuhan.md`, file di folder `mockup/` bila ada, `.claude/dev-kit.json`, dan `AGENTS.md`. Bila branch sekarang termasuk `branchUtama`, minta pengguna pindah ke branch fitur dan berhenti.

## Catat langkahnya

Pengguna memantau pekerjaan lewat papan, dan catatan ini yang dipakai untuk melanjutkan setelah crash.

- Sebelum menulis kode, daftarkan semua langkah PR ini sekali, dengan nama singkat dari "Urutan kerja": `node "${CLAUDE_SKILL_DIR}/../../scripts/catat-langkah.mjs" <nama-fitur> daftar "<langkah 1>" "<langkah 2>"`. Bila hasil skrip sudah memuat "Langkah PR ini", pakai daftar itu dan jangan membuat yang baru.
- Tepat sebelum mengerjakan langkah: `... <nama-fitur> mulai <nomor>`. Setelah test-nya benar-benar lulus: `... <nama-fitur> selesai <nomor>`. Langkah yang test-nya gagal tidak ditandai selesai.

**Bila hasil skrip berkata "PEKERJAAN SEBELUMNYA TERPUTUS":** jangan langsung menulis kode. Baca perubahan yang belum di-commit, jalankan test yang terkait, lalu sampaikan ke pengguna apa yang sudah jadi, apa yang setengah jadi, dan dari langkah mana kamu melanjutkan. Jangan membuang perubahan itu. Langkah yang bertanda diproses dianggap belum selesai.

## Per potongan di "Urutan kerja"

1. **Test dulu.** Jalankan agent `ena-lab-dev-kit:test-writer` dengan nama fitur, potongan yang dikerjakan, dan daftar kriterianya. Agent ini hanya bisa menulis di folder test.
2. **Pastikan test gagal karena alasan yang benar.** Jalankan test barunya. Gagal karena salah ketik atau impor berarti test-nya belum benar. Test yang langsung lulus belum menguji hal baru.
3. **Tulis kode secukupnya** sampai test lulus. Ikuti pola di sekitarnya. Pakai skill `keamanan` dan `struktur-kode`, serta `desain-ui` dan `ux-layar` saat mengerjakan layar. Susunan, isi, dan tulisan layar mengikuti mockup, dibuat dengan komponen asli project.
4. **Jalankan lint, test yang terkait, dan pemeriksa ukuran:** `node "${CLAUDE_SKILL_DIR}/../../scripts/cek-ukuran.mjs"`. File yang terlalu besar dipisah sekarang, bukan di akhir.
5. **Berhenti dan serahkan potongan itu.** Sebutkan file yang berubah, hasil test yang sebenarnya, dan usulan pesan commit. Manusia membaca, lalu commit sendiri.

Lanjut ke potongan berikutnya setelah pengguna memintanya.

## Bila lingkupnya bersama

- Dokumennya diambil otomatis dari project inti saat perintah diketik. Bila hasil skrip menyebut "Yang berubah sejak salinan sebelumnya", bandingkan perubahannya dengan kode yang sudah ditulis di sini, lalu sampaikan apa yang perlu disesuaikan sebelum melanjutkan.
- Kerjakan hanya PR milik repo ini. Repo lain dibaca saja, dan hook menolak perubahan di sana.
- `kontrak.md` adalah acuannya, bukan kode repo sebelah yang mungkin belum jadi. Contoh permintaan dan jawaban di sana dipakai sebagai data test di kedua sisi.
- Sisi yang memanggil bekerja dengan tiruan yang mengikuti kontrak sampai server aslinya siap. Tiruan itu hanya ada di test atau mode pengembangan.
- Bila kontraknya ternyata salah atau kurang, berhenti. Kontrak diperbaiki di project inti, disetujui ulang dengan `setujui 2`, dan repo ini mengambilnya saat `bangun` diketik lagi. Jangan menyesuaikan satu sisi diam-diam. Saat meminta pengguna mengetik `setujui 1` atau `setujui 2`, sebutkan bahwa perintahnya diketik di Claude yang dibuka di folder project inti.

## Bila fitur dipecah menjadi beberapa PR

Kerjakan satu PR sampai gerbang 3 dan merge, baru mulai berikutnya. Setelah merge, perintah `bangun` yang sama membuat branch untuk PR berikutnya. Gerbang 1 dan 2 tetap berlaku selama dokumennya tidak berubah, sedangkan `uji`, `review`, dan `setujui 3 <nama-fitur>` diulang untuk setiap PR.

## Batas

- Jangan commit, push, tag, atau merge. Hook memblokirnya, dan jangan mencari jalan lain.
- Jangan mengubah test supaya lulus. Bila test-nya memang salah, jelaskan alasannya dan minta persetujuan.
- Jangan menambah fitur, library, atau perapian yang tidak ada di rencana. Catat sebagai usulan.
- Jangan memakai data pribadi asli atau menulis rahasia di kode.
- Migrasi hanya dijalankan di database lokal.
- Bila rencananya ternyata keliru, berhenti dan jelaskan. Perubahan pada `rencana.md` membuka ulang gerbang 2, dan itu lebih baik daripada kode yang diam-diam berbeda dari rencana.

## Selesai

Setelah semua potongan jadi, daftar kriteria yang sudah punya test lulus dan yang belum. Langkah berikutnya diketik pengguna: `/ena-lab-dev-kit:uji <nama-fitur>`.
