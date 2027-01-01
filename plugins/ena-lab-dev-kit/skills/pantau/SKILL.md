---
name: pantau
description: Membuka papan semua fitur beserta subtugasnya, temuan yang tersisa, dan PR di GitHub, di semua repo yang terkait.
disable-model-invocation: true
---

# Pantau proses

Papannya sudah dibuat dan dibuka di browser saat pengguna mengetik perintah ini. Isinya ada di konteks dengan judul `[HASIL SKRIP ena-lab-dev-kit:pantau]`. Bila judul itu tidak ada, katakan bahwa hook plugin tidak berjalan, minta pengguna memperbarui plugin lalu membuka ulang Claude, dan berhenti.

Jawab singkat, tanpa menyalin seluruh papan:

1. yang terputus, bila ada, beserta repo dan perintah untuk melanjutkannya;
2. yang menunggu tindakan pengguna, termasuk PR di GitHub, lalu fitur yang sedang berjalan. Sebut fiturnya dulu, baru subtugasnya;
3. satu hal yang paling masuk akal dikerjakan berikutnya.

Bila hasil skrip berkata panel Herdr belum dipasang, taruh kalimat itu paling atas beserta perintahnya. Bila tertulis "Dibuka di board Herdr", sebutkan board di sebelah kanan jendela Herdr dan jangan menyebut browser.

Jangan mulai mengerjakan apa pun. Alamat halamannya disebutkan sekali, untuk berjaga-jaga bila browser tidak terbuka.
