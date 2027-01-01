// Papan pull request dari GitHub. Menyetujui dan menggabungkan hanya terjadi setelah pengguna menekan "Ya".
import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { theme } from "herdr";
import { bukaPr } from "./data.js";
import { KERTAS } from "./kertas.js";
import { WARNA, bagian, jam, kartu, kecil, lalu, tag, tombol } from "./gaya.js";

export const KOLOM_PR = [["perlu", "Perlu kamu", WARNA.jingga], ["siap", "Siap digabung", WARNA.hijau], ["tunggu", "Menunggu", WARNA.abu]];
const CI = { gagal: ["CI gagal", WARNA.merah], jalan: ["CI berjalan", WARNA.biru], lulus: ["CI lulus", WARNA.hijau] };
export const daftarPr = (p, kolom) => (p?.github?.daftar ?? []).filter((x) => !kolom || x.kolom === kolom);

const penjelasan = (x, aksi) => (aksi === "setujui"
  ? `Kamu menyetujui #${x.nomor} atas namamu di GitHub. Pastikan perubahannya sudah kamu baca.`
  : `#${x.nomor} digabung ke ${x.ke} di GitHub: +${x.tambah} -${x.hapus} di ${x.file} file.${x.rilis ? ` Ini PR rilis, jadi bisa langsung menjalankan deploy dari ${x.ke}.` : ""} Penggabungan tidak bisa dibatalkan dari sini.`);

function tombolPr(p, x, id, layar) {
  const kunci = (aksi) => `${p.kunci} ${x.repo} ${x.nomor} ${x.sha} ${aksi}`, minta = ["setujui", "gabung"].find((a) => layar.konfirmasi === kunci(a));
  const tekan = (fungsi) => (_e, cx) => { cx.stop_propagation(); fungsi(cx); };
  const tanya = (nilai) => tekan((cx) => { layar.konfirmasi = nilai; cx.notify(); });
  if (minta) {
    return v_flex().gap(8).p(10).bg(KERTAS.lembar).child(kecil(penjelasan(x, minta))).child(h_flex().gap(8).flex_wrap()
      .child(tombol(`ya-${id}`, minta === "gabung" ? `Ya, gabungkan ke ${x.ke}` : "Ya, setujui", tekan((cx) => { layar.konfirmasi = null; layar.jalankan(p)("aksi-pr.mjs", [minta, x.repo, String(x.nomor), x.sha], cx); }), { utama: true }))
      .child(tombol(`batal-${id}`, "Batal", tanya(null))));
  }
  const isi = {
    perbaiki: () => tombol(`perbaiki-${id}`, "Perbaiki", tekan((cx) => bukaPr(p, x, true, layar, cx)), { utama: true }),
    periksa: () => tombol(`periksa-${id}`, "Periksa dengan Claude", tekan((cx) => bukaPr(p, x, false, layar, cx)), { utama: x.kolom === "perlu" && !x.aksi.includes("perbaiki") }),
    setujui: () => tombol(`setujui-${id}`, "Setujui", tanya(kunci("setujui"))),
    gabung: () => tombol(`gabung-${id}`, "Gabungkan", tanya(kunci("gabung")), { utama: x.kolom === "siap" }),
  };
  return h_flex().gap(6).flex_wrap().children(x.aksi.map((a) => isi[a]?.()).filter(Boolean)).child(tombol(`buka-${id}`, "GitHub", tekan((cx) => layar.jalankan(p)("aksi-pr.mjs", ["buka", x.repo, String(x.nomor)], cx))));
}

export function kartuPr(p, x, id, layar) {
  const t = theme(), warna = KOLOM_PR.find(([k]) => k === x.kolom)[2];
  return kartu(`pr-github ${x.repo} ${x.nomor}`, v_flex().gap(6)
    .child(h_flex().gap(8).items_start().child(div().flex_1().min_w(0).font_semibold().child(`#${x.nomor} ${x.judul}`)).child(tag(x.repo, WARNA.abu, { asli: true })))
    .child(div().text_size(12.5).text_color(warna).child(x.sebab))
    .child(h_flex().gap(4).flex_wrap().children([x.rilis ? ["rilis", WARNA.biru] : null, x.draf ? ["draf", WARNA.abu] : null, CI[x.ci], x.lama ? [`${x.lama} hari diam`, WARNA.abu] : null].filter(Boolean).map((y) => tag(...y))))
    .child(kecil(`${x.dari} → ${x.ke}`).truncate().text_color(t.muted))
    .child(kecil(`${x.milik ? "Milikmu" : x.oleh}, diubah ${lalu(x.diperbarui)} lalu, +${x.tambah} -${x.hapus}`).text_color(t.muted))
    .when(Boolean(x.kait), (el) => el.child(kecil(`Untuk ${x.kait?.fitur} ${x.kait?.id}`).text_color(WARNA.biru)))
    .child(tombolPr(p, x, id, layar)));
}

export const gagalPr = (p) => (p?.github?.gagal ?? []).map((g, i) => div().id(`gagal-${i}`).text_size(12).text_color(WARNA.merah).child(`Belum bisa dibaca, ${g}`));

export function halamanPr(p, layar) {
  const t = theme();
  if (!p.github) return div().p(16).text_color(t.muted).child("Belum ada data dari GitHub. Repo project ini harus memakai GitHub, dan perintah gh harus sudah login. Daftarnya diambil setiap dua menit.");
  return v_flex().flex_1().min_h(0).child(v_flex().flex_none().px(16).pt(10).gap(4).child(kecil(`Diambil dari GitHub ${jam(p.github.pada)}`).text_color(t.muted)).children(gagalPr(p)))
    .child(h_flex().id("papan-pr").items_start().flex_1().min_h(0).overflow_y_scroll().p(16).gap(16).children(KOLOM_PR.map(([kunci, nama]) => {
      const isi = daftarPr(p, kunci);
      return v_flex().flex_1().min_w(0).gap(10).child(bagian(nama, isi.length)).children(isi.length ? isi.map((x, i) => kartuPr(p, x, `pr-${kunci}-${i}`, layar)) : [kecil("Tidak ada.").text_color(t.muted)]);
    })));
}
