---
name: setujui
description: Mencatat persetujuan manusia untuk satu gerbang, lalu menyimpan dokumennya ke Git. Hanya bisa diketik manusia.
disable-model-invocation: true
argument-hint: "<nomor gerbang 1-3> <nama-fitur>"
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../../scripts/setujui.mjs" *)
---

# Setujui gerbang

Hasil skrip:

!`node "${CLAUDE_SKILL_DIR}/../../scripts/setujui.mjs" $0 $1`

Persetujuan sudah diproses oleh skrip di atas. Jangan menjalankan perintah Git atau skrip lain.

Sampaikan hasilnya dalam satu sampai tiga kalimat dengan bahasa sederhana. Bila dokumennya belum terkirim ke server, sebutkan perintah yang perlu dijalankan anggota teknis. Lalu sebutkan langkah berikutnya untuk fitur itu dan berhenti:

- setelah gerbang 1: `/ena-lab-dev-kit:rencana <nama-fitur>`
- setelah gerbang 2: `/ena-lab-dev-kit:bangun <nama-fitur>`
- setelah gerbang 3: manusia membuat pull request dan melakukan merge di GitHub
