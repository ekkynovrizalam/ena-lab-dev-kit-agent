// Uji ringan untuk setiap bagian, uji penuh untuk gabungannya, dan hal yang ditunda tidak hilang.
import assert from "node:assert/strict";
import { test } from "node:test";
import { FITUR, URUTAN, caraLama, g, isiGerbang1, repo, setujui, skrip, tulis, wajibBerhasil } from "./bantu.mjs";

const D = `docs/fitur/${FITUR}`;
const KUMPUL = `feat/${FITUR}`;
const jenis = (akar) => skrip(akar, "hasil-pr.mjs", FITUR).stdout;
const mulai = (akar) => wajibBerhasil(skrip(akar, "cek-urutan.mjs", FITUR));
const DUA = "| BE-1 | contoh | Satu | KP-1 | - | - | - |\n| BE-2 | contoh | Dua | KP-2 | BE-1 | - | - |\n";

function siapkan(tabel, lama = false) {
  const akar = repo({ remote: true });
  isiGerbang1(akar);
  wajibBerhasil(setujui(akar, 1));
  tulis(akar, `${D}/rencana.md`, `# Rencana\n\n${URUTAN}${tabel}`);
  wajibBerhasil(setujui(akar, 2));
  if (lama) caraLama(akar);
  return akar;
}
function selesaikan(akar, id, ujinya) {
  tulis(akar, `src/${id}.js`, "x\n");
  g(akar, "add", "src");
  g(akar, "commit", "-qm", "feat(tugas): kode");
  tulis(akar, `${D}/pr/${id}/hasil-uji.md`, ujinya);
  tulis(akar, `${D}/pr/${id}/hasil-review.md`, "ok\n");
  const r = setujui(akar, 3);
  wajibBerhasil(r);
  return r.stdout;
}
function gabung(akar, dari) {
  g(akar, "switch", "-q", KUMPUL);
  g(akar, "merge", "-q", "--no-edit", dari);
}

test("bagian diuji ringan, dan yang ditunda muncul lagi di uji penuh", () => {
  const akar = siapkan(DUA);
  mulai(akar);
  const satu = jenis(akar);
  assert.match(satu, /JENIS PEMERIKSAAN: RINGAN[\s\S]*sisa pekerjaan dan bukan celah:\n- BE-2 Dua \(KP-2\)/);
  assert.doesNotMatch(satu, /AKHIR/);
  const s = selesaikan(akar, "be-1", "## Harus dicoba manusia\n\n- [x] masuk lalu keluar\n\n## Ditunda ke uji penuh\n\n- [ ] coba di HP tanpa jaringan\n- [ ]\n");
  assert.match(s, /1 hal di hasil uji belum dicentang, dan dibawa ke uji penuh/);
  gabung(akar, `${KUMPUL}-be-1`);
  mulai(akar);
  assert.match(jenis(akar), /RINGAN/);
  selesaikan(akar, "be-2", "ok\n");
  gabung(akar, `${KUMPUL}-be-2`);
  mulai(akar);
  const akhir = jenis(akar);
  assert.match(akhir, /JENIS PEMERIKSAAN: PENUH\. BE-AKHIR[\s\S]*belum dicentang:\n- BE-1: coba di HP tanpa jaringan\nTempat hasil/);
  assert.doesNotMatch(akhir, /masuk lalu keluar/);
  tulis(akar, `${D}/pr/be-akhir/hasil-uji.md`, "- [ ] coba di HP\n");
  tulis(akar, `${D}/pr/be-akhir/hasil-review.md`, "ok\n");
  assert.match(setujui(akar, 3).stdout, /PERHATIKAN: 1 hal di hasil uji belum dicentang[\s\S]*main[\s\S]*- coba di HP/);
});

test("fitur satu PR diuji penuh, dan cara lama mengikuti rencana", () => {
  const tunggal = siapkan("| BE-1 | contoh | Semua | KP-1 | - | - | - |\n");
  mulai(tunggal);
  assert.match(jenis(tunggal), /^JENIS PEMERIKSAAN: PENUH\.\n/);
  const lama = siapkan(DUA, true);
  mulai(lama);
  assert.match(jenis(lama), /TENTUKAN DARI RENCANA[\s\S]*- BE-2 Dua/);
});

test("PR yang belum dimulai bisa digabung menjadi satu di tengah fitur", () => {
  const akar = siapkan(`${DUA}| BE-3 | contoh | Tiga | KP-3 | BE-2 | - | - |\n| BE-4 | contoh | Empat | KP-4 | BE-3 | - | - |\n`);
  mulai(akar);
  selesaikan(akar, "be-1", "ok\n");
  gabung(akar, `${KUMPUL}-be-1`);
  mulai(akar);
  assert.equal(g(akar, "branch", "--show-current"), `${KUMPUL}-be-2`);
  tulis(akar, `${D}/rencana.md`, `# Rencana\n\n${URUTAN}${DUA}| BE-3 | contoh | Tiga dan empat | KP-3, KP-4 | BE-2 | - | - |\n`);
  setujui(akar, 2); // Menampilkan perubahannya dulu.
  wajibBerhasil(setujui(akar, 2));
  mulai(akar);
  assert.match(jenis(akar), /RINGAN[\s\S]*- BE-3 Tiga dan empat/);
  selesaikan(akar, "be-2", "ok\n");
  gabung(akar, `${KUMPUL}-be-2`);
  mulai(akar);
  assert.equal(g(akar, "branch", "--show-current"), `${KUMPUL}-be-3`);
});
