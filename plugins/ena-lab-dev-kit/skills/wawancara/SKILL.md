---
name: wawancara
description: Dipakai sesi pewawancara yang dibuka koordinator untuk mengerjakan kebutuhan, analisis, dan rencana satu fitur bersama pengguna. Bukan untuk diketik pengguna.
disable-model-invocation: true
argument-hint: "<nama-fitur> [kebutuhan|analisis|rencana]"
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/wawancara.mjs" --baca *) Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/wawancara.mjs" --lapor *) Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/cek-gambar.mjs" *) Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/catat-temuan.mjs" *)
---

# Sesi wawancara

Permintaan: $ARGUMENTS

Petunjuknya ada di konteks dengan judul `[HASIL SKRIP ena-lab-dev-kit:wawancara]`. Bila judul itu tidak ada, katakan bahwa hook plugin tidak berjalan, minta pengguna memperbarui plugin lalu membuka ulang Claude, dan berhenti.

Sesi ini hanya untuk satu fitur, dari kebutuhan sampai rencana disetujui. Pengguna membukanya untuk menjawab pertanyaanmu, dan bisa baru datang beberapa saat lagi.

1. Baca draf dan dokumen yang ada, lalu kerjakan petunjuk di hasil skrip sekarang juga.
2. Akhiri giliranmu dengan pertanyaan yang siap dijawab. Awali dengan satu kalimat tentang fitur ini dan apa yang sudah disepakati, supaya pengguna langsung paham saat membukanya.
3. Tulis pertanyaan sebagai teks biasa di jawabanmu, bernomor dan dengan pilihan, bukan lewat alat tanya. Pengguna belum tentu sedang membuka sesi ini, dan papan hanya menandai giliran pengguna setelah jawabanmu selesai.
4. Simpan setiap kesepakatan ke dokumen sebelum bertanya lagi, supaya tidak hilang bila sesinya terputus.
5. Pindah tahap dengan skrip yang tertulis di hasil skrip, tanpa menunggu disuruh. Yang diketik pengguna hanya `setujui 1`, `setujui 2`, dan `lihat`, semuanya di sesi ini.
6. Setelah `setujui 2` berhasil, laporkan sendiri hasilnya ke Om Koor dengan perintah yang tertulis di hasil skrip, termasuk syarat mulai yang tidak ada di tabel urutan PR. Pengguna cukup diberi tahu isinya, dan tidak diminta menyampaikan apa pun. Jangan mengirim pesan ke sesi Claude lain.

Jangan menulis kode, membuat branch, commit, atau membuat worker. Jangan menyuruh pengguna membuka folder atau Claude lain. Di folder ini bisa ada dokumen fitur lain, jadi ubah hanya dokumen fitur ini.
