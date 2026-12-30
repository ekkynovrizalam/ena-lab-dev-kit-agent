// Urutan PR sebuah fitur di dua repo: pemilihan PR, prasyarat, branch, dan status.md.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { FITUR, RENCANA, SKRIP, URUTAN, baca, caraLama, g, isiGerbang1, pasangan, perintah, repo, setujui, siapDiInduk, skrip, tulis, wajibBerhasil } from "./bantu.mjs";

const D = `docs/fitur/${FITUR}`;
const sambungkan = (akar) => skrip(akar, "sambungkan.mjs", FITUR);

test("urutan PR dijaga di dua repo sampai prasyaratnya digabung", () => {
  const { be, fe } = pasangan();
  siapDiInduk(be, `${URUTAN}| BE-1 | contoh | Celah | KP-1 | - | - | - |
| BE-2 | contoh | Pengingat | KP-2 | BE-1 | - | - |
| FE-1 | frontend | Tombol | KP-3 | - | BE-1 | - |
| FE-2 | frontend | Layar | KP-4 | BE-2, FE-1 | - | - |
`);
  wajibBerhasil(sambungkan(fe));
  const mulai = (akar, pr) => skrip(akar, "cek-urutan.mjs", FITUR, ...(pr ? [pr] : []));
  const setujui3 = (akar, pr) => skrip(akar, "setujui.mjs", "3", FITUR, ...(pr ? [pr] : []));
  const kerjakan = (akar, file) => {
    tulis(akar, file, "x\n");
    tulis(akar, `${D}/hasil-uji.md`, file);
    tulis(akar, `${D}/hasil-review.md`, file);
    g(akar, "add", "src");
    g(akar, "commit", "-qm", "feat(tugas): kode");
  };
  const gabung = (akar) => {
    const b = g(akar, "branch", "--show-current");
    g(akar, "checkout", "-q", "main");
    g(akar, "merge", "-q", "--squash", b);
    g(akar, "commit", "-qm", "gabung");
    g(akar, "checkout", "-qb", `${b}-lanjut`);
  };

  assert.match(mulai(be, "FE-1").stdout, /bukan PR di repo ini/);
  assert.match(mulai(be, "BE-2").stdout, /belum boleh dimulai[\s\S]*BE-1 Celah: belum selesai[\s\S]*sekarang di repo ini: BE-1/);
  wajibBerhasil(mulai(be, "be-1"));
  // FE boleh mendahului saat membangun, tetapi tidak saat digabung.
  const fe1 = mulai(fe, "FE-1");
  wajibBerhasil(fe1);
  assert.match(fe1.stdout, /baru boleh digabung setelah/);
  assert.match(mulai(fe, "FE-2").stdout, /belum boleh dimulai/);
  kerjakan(fe, "src/tombol.js");
  assert.match(setujui3(fe, "FE-1").stdout, /FE-1 belum boleh digabung/);

  kerjakan(be, "src/celah.js");
  assert.match(setujui3(be, "BE-2").stdout, /BE-2 belum boleh digabung/);
  const lulus = setujui3(be, "BE-1");
  wajibBerhasil(lulus);
  assert.match(lulus.stdout, /menunggu BE-1 digabung: BE-2 \(contoh\), FE-1 \(frontend\)/);
  assert.match(setujui3(fe, "FE-1").stdout, /lolos gerbang 3 di repo contoh, tinggal digabung/);
  const cabang = g(be, "branch", "--show-current");
  gabung(be);
  wajibBerhasil(setujui3(fe, "FE-1"));
  gabung(fe);
  wajibBerhasil(mulai(be, "BE-2"));
  assert.match(mulai(be, "BE-1").stdout, /sudah selesai dan digabung/);
  g(be, "checkout", "-q", cabang);
  g(be, "checkout", "-q", "HEAD~1");
  assert.match(mulai(be, "BE-2").stdout, /tidak berada di branch mana pun/);
  g(be, "checkout", "-q", `${cabang}-lanjut`);
  assert.match(mulai(fe, "FE-2").stdout, /BE-2 Pengingat: sedang dikerjakan di repo contoh/);

  // Persetujuan ulang di induk tidak menghapus catatan PR di pasangan.
  tulis(be, `${D}/kontrak.md`, "# Kontrak 2\n");
  wajibBerhasil(setujui(be, 2));
  wajibBerhasil(sambungkan(fe));
  assert.match(mulai(fe, "FE-1").stdout, /sudah selesai dan digabung/);

  fs.renameSync(be, `${be}-pindah`);
  assert.equal(mulai(fe, "FE-2").status, 1);
});

test("tabel urutan yang salah ditolak di gerbang 2, dan rencana lama hanya diberi peringatan", () => {
  const { be } = pasangan();
  isiGerbang1(be);
  wajibBerhasil(setujui(be, 1));
  tulis(be, `${D}/mockup/01-daftar.html`, "<title>Daftar</title>\n");
  const coba = (isi) => { tulis(be, `${D}/rencana.md`, isi); return setujui(be, 2).stdout; };
  assert.match(coba("# Rencana\n"), /harus punya kolom/);
  assert.match(coba(`${URUTAN}| BE-1 | contoh | A | - | BE-2 | - | - |\n| BE-2 | contoh | B | - | - | BE-1 | - |\n`), /BE-1, BE-2 saling menunggu/);
  assert.match(coba(`${URUTAN}| BE-1 | lain | A | - | BE-9 | - | - |\n`), /repo "lain" tidak dikenal[\s\S]*"BE-9" bukan nama PR/);
  assert.match(coba(URUTAN), /masih kosong/);
  assert.doesNotMatch(coba(RENCANA), /DITOLAK/);
  tulis(be, `${D}/rencana.md`, "# Rencana lama\n");
  wajibBerhasil(setujui(be, 2));
  const lama = skrip(be, "cek-urutan.mjs", FITUR);
  wajibBerhasil(lama);
  assert.match(lama.stdout, /tidak bisa diperiksa otomatis/);
});

test("PR dikenali sendiri, branch berikutnya dibuat, dan status.md sama di dua repo", () => {
  const { be, fe } = pasangan();
  siapDiInduk(be, `${URUTAN}| BE-1 | contoh | Celah | KP-1 | - | - | - |
| BE-2 | contoh | Pengingat | KP-2 | BE-1 | - | - |
| FE-1 | frontend | Tombol | KP-3 | - | BE-1 | - |
| FE-2 | frontend | Layar | KP-4 | BE-2 | - | - |
`);
  caraLama(be);
  const ketik = (akar, nama, args) => {
    const r = spawnSync("node", [path.join(SKRIP, "jalankan-perintah.mjs")], {
      cwd: akar, encoding: "utf8", input: JSON.stringify({ command_name: `ena-lab-dev-kit:${nama}`, command_args: args, cwd: akar }),
    });
    const h = JSON.parse(r.stdout);
    return h.reason ?? h.hookSpecificOutput.additionalContext;
  };
  const status = (akar) => baca(akar, `${D}/status.md`);
  const kerjakan = (akar, file) => {
    tulis(akar, file, "x\n");
    tulis(akar, `${D}/hasil-uji.md`, file);
    tulis(akar, `${D}/hasil-review.md`, file);
    g(akar, "add", "src");
    g(akar, "commit", "-qm", "feat(tugas): kode");
  };
  ketik(fe, "sambungkan", FITUR);
  assert.match(ketik(be, "bangun", FITUR), /PR yang dikerjakan: BE-1[\s\S]*status\.md diperbarui di: contoh, frontend/);
  assert.equal(status(be), status(fe));
  assert.match(status(fe), /BE-1 \| contoh \| Celah \| sedang dikerjakan/);
  assert.equal(g(fe, "status", "--porcelain"), "");
  assert.match(ketik(fe, "bangun", FITUR), /PR yang dikerjakan: FE-1/);
  assert.match(status(be), /FE-1 \| frontend \| Tombol \| sedang dikerjakan/);

  kerjakan(be, "src/celah.js");
  assert.match(ketik(be, "bangun", FITUR), /PR yang dikerjakan: BE-1/);
  assert.match(ketik(be, "setujui", `3 ${FITUR}`), /BERHASIL: .* BE-1 disetujui/);
  assert.match(ketik(be, "bangun", FITUR), /tinggal digabung di GitHub/);
  assert.match(status(fe), /BE-1 \| contoh \| Celah \| lolos gerbang 3/);

  // Digabung di server: hanya remote yang berubah, clone di komputer ini belum tahu.
  const remote = fs.mkdtempSync(path.join(os.tmpdir(), "devkit-remote-"));
  g(remote, "init", "-q", "--bare", "-b", "main");
  g(be, "remote", "add", "origin", remote);
  g(be, "push", "-q", "origin", "HEAD:kerja", "main");
  const rekan = `${remote}-rekan`;
  g(os.tmpdir(), "clone", "-q", remote, rekan);
  g(rekan, "config", "user.name", "Rekan");
  g(rekan, "config", "user.email", "rekan@contoh.test");
  g(rekan, "config", "commit.gpgsign", "false");
  g(rekan, "merge", "-q", "--squash", "origin/kerja");
  g(rekan, "commit", "-qm", "PR");
  g(rekan, "push", "-q", "origin", "main");
  kerjakan(fe, "src/tombol.js");
  assert.match(ketik(fe, "setujui", `3 ${FITUR}`), /BERHASIL: .* FE-1 disetujui/);
  assert.match(ketik(fe, "bangun", FITUR), /FE-1 sudah lolos/);

  tulis(be, "src/sisa.js", "y\n");
  assert.match(ketik(be, "bangun", FITUR), /BE-2 perlu branch baru, tetapi masih ada perubahan[\s\S]*src\/sisa\.js/);
  fs.rmSync(path.join(be, "src/sisa.js"));
  assert.match(ketik(be, "bangun", FITUR), /Branch baru dibuat untuk BE-2[\s\S]*PR yang dikerjakan: BE-2/);
  assert.equal(g(be, "branch", "--show-current"), `feat/${FITUR}-be-2`);
  assert.match(status(fe), /Selesai 1 dari 4 PR/);
  assert.equal(status(be), status(fe));

  // Setelah FE-1 digabung, FE-2 masih menunggu BE-2.
  const cabang = g(fe, "branch", "--show-current");
  g(fe, "push", "-q", "origin", `${cabang}:main`);
  g(fe, "switch", "-q", cabang);
  assert.match(ketik(fe, "bangun", FITUR), /Belum ada PR yang bisa dimulai[\s\S]*BE-2 Pengingat: sedang dikerjakan di repo contoh/);
});

test("branch berisi kode yang belum tercatat ditanyakan sekali, dan status.md buatan orang tidak ditimpa", () => {
  const { be, fe } = pasangan();
  siapDiInduk(be, `${URUTAN}| BE-1 | contoh | A | - | - | - | - |\n| FE-1 | frontend | B | - | - | - | - |\n| FE-2 | frontend | C | - | - | - | - |\n`);
  wajibBerhasil(sambungkan(fe));
  tulis(fe, "src/lama.js", "x\n");
  const mulai = (...pr) => skrip(fe, "cek-urutan.mjs", FITUR, ...pr);
  assert.match(mulai().stdout, /belum tercatat untuk PR yang mana[\s\S]*FE-2/);
  assert.match(setujui(fe, 3).stdout, /belum tercatat untuk PR yang mana/);
  wajibBerhasil(mulai("FE-2"));
  assert.match(mulai().stdout, /PR yang dikerjakan: FE-2/);
  tulis(be, `${D}/status.md`, "catatan saya\n");
  wajibBerhasil(skrip(fe, "perbarui-status.mjs", FITUR));
  assert.equal(baca(be, `${D}/status.md`), "catatan saya\n");
  assert.match(baca(fe, `${D}/status.md`), /FE-2 \| frontend \| C \| sedang dikerjakan/);
  assert.equal(perintah('node "/x/scripts/cek-urutan.mjs" a'), "deny");
});
