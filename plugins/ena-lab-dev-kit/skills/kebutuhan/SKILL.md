---
name: kebutuhan
description: Mewawancarai pemilik proses sampai kebutuhan sebuah fitur menjadi kriteria penerimaan yang bisa diuji. Juga dipakai saat kebutuhan yang sudah disetujui berubah.
disable-model-invocation: true
argument-hint: "<nama-fitur> [penjelasan]"
---

# Tahap 1: Kebutuhan

Permintaan: $ARGUMENTS

Lawan bicaramu bisa orang yang tidak paham coding. Pakai bahasa sehari-hari dan istilah kerja mereka. Jangan membahas tabel, endpoint, atau framework.

Hasil: `docs/fitur/<nama-fitur>/kebutuhan.md` sesuai [template](template-kebutuhan.md). Nama fitur memakai huruf kecil dan tanda hubung, misalnya `pengingat-tugas`. Bila belum disebut, usulkan namanya. Di chat tanpa folder project, tampilkan dokumennya supaya bisa disalin.

## Tempat menulisnya

Hasil skrip `[HASIL SKRIP ena-lab-dev-kit:kebutuhan]` menyebut repo yang sedang dibuka dan project intinya. Dokumen fitur bersama hanya ditulis di project inti. Buka jawaban dengan satu kalimat yang menyebut repo ini, supaya pengguna tahu bila salah folder.

## Tentukan lingkupnya dulu

Bila `repoTerkait` di `.claude/dev-kit.json` terisi, tanyakan ini sebelum hal lain, dengan bahasa sehari-hari:

- **Bersama:** fitur ini mengubah lebih dari satu repo, misalnya server dan tampilan aplikasi. Kebutuhan, analisis, dan rencananya dibuat sekali di project inti, dan repo lain mengambilnya otomatis.
- **Terpisah:** fitur ini hanya mengubah repo yang sedang dibuka.

Sarankan salah satu berdasarkan permintaannya. Bila layar dan data sama-sama berubah, sarankan bersama. Tulis hasilnya di baris `Lingkup:` di atas dokumen, tepat dengan kata `bersama` atau `terpisah`. Baris itu dibaca skrip.

Bila jawabannya bersama tetapi repo ini bukan induk (ada entri dengan `"induk": true` di `repoTerkait`), jangan menulis apa pun di sini. Sebutkan folder project intinya dan perintah yang diketik di sana, lalu berhenti. Bila `repoTerkait` kosong tetapi permintaannya jelas menyentuh aplikasi atau server di repo lain, tanyakan apakah repo itu ada di komputer ini dan di folder mana, lalu sarankan mendaftarkannya lewat `siapkan`. Jangan mencarinya sendiri. Selain itu, tulis `terpisah` tanpa bertanya.

Untuk fitur bersama, setiap kriteria ditulis dari sisi pengguna, bukan dipisah menurut repo.

## Cara wawancara

1. Baca `AGENTS.md`, `TRACKER.md`, dan kebutuhan fitur yang berkaitan. Jangan menanyakan yang sudah tertulis di sana.
2. Ulangi masalahnya dengan kalimatmu sendiri dalam dua atau tiga kalimat, lalu minta dikoreksi.
3. Ajukan paling banyak tiga pertanyaan sekaligus. Dahulukan yang jawabannya paling mengubah hasil, dan sertakan contoh atau pilihan supaya mudah dijawab.
4. Gali hal yang biasanya terlewat:
   - siapa yang melakukan, siapa yang hanya melihat, dan siapa yang tidak boleh melihat;
   - cara kerja sekarang dan bagian yang menyusahkan;
   - apa yang terjadi bila salah isi, terlambat, dibatalkan, atau dua orang mengerjakan bersamaan;
   - seberapa sering dan berapa banyak, termasuk saat paling ramai;
   - data pribadi yang disimpan, tujuannya, berapa lama disimpan, dan siapa yang boleh menghapus;
   - perubahan apa yang harus tercatat pelakunya;
   - apa yang membuat fitur ini dianggap berhasil.
5. Bila usulan solusinya tidak menyelesaikan masalahnya, katakan dan tawarkan yang lebih sederhana.

## Pilihan diagram

Di akhir wawancara, setelah alurnya jelas, tanyakan satu kali diagram apa yang perlu dibuat di analisis. Beri rekomendasi berdasarkan fitur ini beserta alasannya dalam satu kalimat, dan taruh rekomendasinya paling atas. Tawarkan hanya yang berguna untuk fitur ini:

- **Tanpa diagram:** alurnya lurus, atau perubahannya teknis, misalnya menaikkan versi.
- **Flowchart proses:** alurnya bercabang atau berpindah antar orang. Ini pilihan biasa bila diagram memang perlu.
- **Use case:** banyak pelaku dengan tindakan berbeda, dan cakupannya masih sering diperdebatkan.
- **Perubahan status:** ada data dengan banyak status yang bisa maju dan mundur.
- **Hubungan data:** ada beberapa data baru yang saling terkait.
- **Alur layar:** ada beberapa layar baru yang saling berpindah.

Pengguna boleh memilih lebih dari satu. Bila hanya "tanpa diagram" yang masuk akal, jangan bertanya; sebutkan saja di ringkasan. Bila pengguna menyerahkan pilihannya kepadamu, pakai rekomendasimu. Tulis hasilnya di baris `Diagram:` di atas dokumen, misalnya `Diagram: flowchart proses` atau `Diagram: tidak perlu`.

## Aturan menulis

- Setiap kriteria penerimaan punya nomor tetap (`KP-1`, `KP-2`) dan bisa dijawab lulus atau tidak. "Cepat" dan "mudah" harus diganti ukuran.
- Tulis kriteria untuk yang harus ditolak, bukan hanya yang harus berhasil.
- Jawaban yang belum ada ditulis `[PERLU DIJAWAB: pertanyaannya, siapa yang tahu]`. Jangan mengisi dengan dugaan. Gerbang 1 menolak dokumen yang masih memuat tanda ini.
- Bagian "Tidak termasuk" wajib diisi, supaya cakupannya tidak melebar.
- Jangan menulis nama atau data orang sungguhan sebagai contoh.

## Jaga ukurannya

Usulkan pemecahan menjadi beberapa fitur begitu salah satu tanda ini muncul, dan jangan menunggu dokumennya selesai:

- ada bagian yang tetap berguna bila dirilis sendiri;
- ada celah keamanan lama yang ditemukan di tengah wawancara. Celah itu menjadi fitur sendiri dan didahulukan;
- kriterianya melewati sekitar 25;
- ada bagian yang harus menunggu tim, repo, atau sistem lain.

Sebutkan usulan pecahannya, urutannya, dan mana yang bergantung pada mana. Pengguna yang memutuskan. Bila tetap digabung, catat alasannya di "Tidak termasuk" atau "Riwayat perubahan".

## Bila kebutuhan berubah

Bila `kebutuhan.md` sudah pernah disetujui, jangan menulis ulang diam-diam. Tambahkan baris di "Riwayat perubahan" berisi apa yang berubah, alasannya, dan siapa yang meminta. Nomor kriteria lama tidak dipakai ulang; yang batal ditandai `dibatalkan`. Lalu sebutkan dampaknya ke analisis, rencana, test, dan kode. Persetujuan lama otomatis tidak berlaku.

## Selesai

Bacakan ringkasannya, sebutkan pertanyaan yang masih terbuka, lalu berhenti. Langkah berikutnya diketik pengguna: `/ena-lab-dev-kit:analisis <nama-fitur>`.
