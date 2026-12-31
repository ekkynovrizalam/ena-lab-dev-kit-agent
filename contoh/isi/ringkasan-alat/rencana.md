# Rencana: Ringkasan alat

Dua fungsi kecil, satu di setiap repo, diuji dengan `node --test`. Tidak ada library baru dan tidak ada server yang perlu dijalankan.

## Urutan kerja

| PR | Repo | Isi | Kriteria | Mulai setelah | Gabung setelah | Sakelar |
| --- | --- | --- | --- | --- | --- | --- |
| BE-1 | be-contoh | Hitung ringkasan alat | KP-1 | - | - | - |
| FE-1 | fe-contoh | Kartu ringkasan alat | KP-1, KP-2 | - | - | - |

## File per PR

| PR | File |
| --- | --- |
| BE-1 | `src/ringkasan.js`, `test/ringkasan.test.js` |
| FE-1 | `src/ringkasan.js`, `test/ringkasan.test.js` |

## Potongan

- **BE-1:** fungsi `ringkasan(alat)` yang mengembalikan isi sesuai `kontrak.md`.
- **FE-1:** fungsi `kartuRingkasan(data)` yang mengembalikan teks HTML, termasuk keadaan belum ada alat.
