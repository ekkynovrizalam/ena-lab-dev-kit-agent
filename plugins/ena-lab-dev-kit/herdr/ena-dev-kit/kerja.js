// Tombol di kartu board dan Papan: menyerahkan pekerjaan ke worker, atau membuka Claude di folder yang benar.
import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { bukaPekerjaan } from "./data.js";
import { KERTAS } from "./kertas.js";
import { adalahTemuan, kecil, namaKartu, tombol } from "./gaya.js";

export const kunciKartu = (p, k) => `${p.kunci} ${k.fitur} ${k.id}`;
// Nomor temuan sudah cukup. Nama fitur di depannya bisa terbaca sebagai nama project.
export const argSerah = (fitur, id) => ["serahkan", ...(/^T-/.test(id) ? [id] : [fitur, id])];

function perintahLanjut(k) {
  if (k.id === "Fitur") return `/ena-lab-dev-kit:${k.tahap === "uji" ? "uji" : "bangun"} ${k.fitur}`;
  return k.tahap === "uji" && k.buka && !adalahTemuan(k) ? `/ena-lab-dev-kit:uji ${k.fitur}` : `/ena-lab-dev-kit:bangun ${k.fitur} ${k.id}`;
}

// Hasil skripnya panjang. Yang ditampilkan hanya penolakannya, atau worker mana yang mulai.
export function ringkasSerah(teks) {
  if (/^(DITOLAK|Gagal|GAGAL)/m.test(teks)) return teks;
  const penting = teks.split("\n").filter((b) => /: worker |menunggu giliran|file pribadinya belum ada/.test(b));
  return penting.join("\n") || "Sudah diserahkan ke worker.";
}

const izin = (k) => (adalahTemuan(k)
  ? "Worker boleh commit dan push di branch perbaikannya, dan membuat PR-nya bila tujuannya branch utama. Penggabungannya tetap kamu."
  : "Worker boleh commit dan push di branch PR-nya. Bila fitur ini punya branch fitur, PR yang lolos uji dan review digabung otomatis ke sana. Bila tidak, worker membuat PR draf ke branch utama. Penggabungan ke branch utama tetap kamu.");

// layar: board atau Papan. Kartu yang sedang meminta kepastian dicatat di layar.konfirmasi.
export function tombolKartu(p, k, id, layar) {
  const aksi = k.aksi ?? [];
  if (!aksi.length) return [];
  const tekan = (fungsi) => (_e, cx) => { cx.stop_propagation(); fungsi(cx); };
  const pastikan = (nilai) => tekan((cx) => { layar.konfirmasi = nilai; cx.notify(); });
  if (layar.konfirmasi === kunciKartu(p, k)) {
    return [v_flex().gap(8).p(10).bg(KERTAS.lembar).child(kecil(izin(k)))
      .child(h_flex().gap(8).flex_wrap()
        .child(tombol(`ya-${id}`, `Ya, mulai ${k.id}`, tekan((cx) => { layar.konfirmasi = null; layar.jalankan(p)("koordinasi.mjs", argSerah(k.fitur, k.id), cx); }), { utama: true }))
        .child(tombol(`batal-${id}`, "Batal", pastikan(null))))];
  }
  const isi = {
    kerjakan: () => tombol(`kerjakan-${id}`, "Kerjakan", pastikan(kunciKartu(p, k)), { utama: !k.tingkat || k.tingkat === 1 }),
    lanjutkan: () => tombol(`lanjutkan-${id}`, "Lanjutkan", tekan(() => bukaPekerjaan(p, k, namaKartu(k), perintahLanjut(k)))),
    serahkan: () => tombol(`serahkan-${id}`, "Serahkan ke worker", pastikan(kunciKartu(p, k))),
    setujui: () => tombol(`setujui-${id}`, "Buka untuk disetujui", tekan(() => bukaPekerjaan(p, k, namaKartu(k)))),
  };
  return [h_flex().gap(8).pt(2).flex_wrap().children(aksi.map((a) => isi[a]?.()).filter(Boolean))];
}
