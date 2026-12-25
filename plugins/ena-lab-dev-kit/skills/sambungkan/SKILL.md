---
name: sambungkan
description: Mengambil kebutuhan, analisis, rencana, dan kontrak yang sudah disetujui dari repo induk ke repo pasangan, misalnya dari backend ke frontend. Hanya bisa diketik manusia.
disable-model-invocation: true
argument-hint: "<nama-fitur>"
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../../scripts/sambungkan.mjs" *)
---

# Sambungkan fitur dari repo induk

Hasil skrip:

!`node "${CLAUDE_SKILL_DIR}/../../scripts/sambungkan.mjs" $0`

Dokumennya sudah diproses oleh skrip di atas. Jangan menjalankan perintah Git atau skrip lain, dan jangan mengubah dokumen salinannya.

Sampaikan hasilnya dalam satu sampai tiga kalimat. Bila berhasil, baca bagian repo ini di `rencana.md` dan sebutkan PR mana yang bisa dikerjakan sekarang, serta mana yang masih menunggu repo lain. Langkah berikutnya diketik pengguna: `/ena-lab-dev-kit:bangun <nama-fitur>`.
