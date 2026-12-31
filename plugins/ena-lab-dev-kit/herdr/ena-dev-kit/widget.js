// Widget kecil di atas board: suasana hari, dan dua meteran batas paket Claude dengan tanda waktu sekarang.
import { PathBuilder, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { theme } from "herdr";
import { WARNA, jam, kartu, kecil } from "./gaya.js";
import { KERTAS, acak, bingkai, sekali } from "./kertas.js";

const L = 104, T = 74; // Ukuran gambar suasana.
const JAM = 3600000;
// Bentuk dalam satu suasana selalu sama, jadi jalurnya disimpan dan hanya elemennya yang dibuat ulang.
const bentuk = (jalur, warna) => ({ jalur, warna });
const lukis = ({ jalur, warna }) => globalThis.window.paint_path(jalur, warna).absolute().top(0).left(0).size_full();
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

// Titik-titik lingkaran dengan jari-jari yang sedikit goyah, supaya tampak digambar tangan.
function titikBulat(nama, x, y, r, dari = 0, sampai = Math.PI * 2) {
  const a = acak(nama), n = 26;
  return Array.from({ length: n + 1 }, (_, i) => { const s = dari + ((sampai - dari) * i) / n, j = r + (a() - 0.5) * 0.7; return [x + Math.cos(s) * j, y + Math.sin(s) * j]; });
}
function rangkai(p, titik, tutup) {
  titik.forEach((k, i) => (i ? p.line_to(...k) : p.move_to(...k)));
  return (tutup ? p.close() : p).build();
}
const bulat = (nama, x, y, r, warna) => bentuk(rangkai(PathBuilder.fill(), titikBulat(nama, x, y, r), true), warna);
const tepi = (nama, x, y, r, warna = KERTAS.tinta) => bentuk(rangkai(PathBuilder.stroke(1.2), titikBulat(`${nama}t`, x, y, r)), warna);
const goresan = (titik, warna, tebal = 1.3) => bentuk(rangkai(PathBuilder.stroke(tebal), titik), warna);

const matahari = (x, y, r, warna, sinar = 10) => [bulat("matahari", x, y, r, warna), tepi("matahari", x, y, r),
  ...Array.from({ length: sinar }, (_, i) => { const s = (i * Math.PI * 2) / sinar, d = r + 4, e = r + (i % 2 ? 8 : 10); return goresan([[x + Math.cos(s) * d, y + Math.sin(s) * d], [x + Math.cos(s) * e, y + Math.sin(s) * e]], warna, 1.8); })];
const awan = (nama, x, y, warna = KERTAS.kartu) => {
  const p = [...titikBulat(nama, x, y, 6, Math.PI * 0.6, Math.PI * 1.5), ...titikBulat(`${nama}2`, x + 9, y - 4, 8, Math.PI * 1.1, Math.PI * 1.9), ...titikBulat(`${nama}3`, x + 19, y, 6, Math.PI * 1.5, Math.PI * 2.4)];
  return [bentuk(rangkai(PathBuilder.fill(), p, true), warna), bentuk(rangkai(PathBuilder.stroke(1.1), [...p, p[0]]), KERTAS.pensil)];
};
const burung = (x, y) => bentuk(PathBuilder.stroke(1.3).move_to(x - 5, y - 2).curve_to(x, y + 1, x - 2, y - 4).curve_to(x + 5, y - 2, x + 2, y - 4).build(), KERTAS.tinta);
const bintang = (x, y, r = 2.6) => [[1, 0], [0, 1]].map(([a, b]) => goresan([[x - a * r, y - b * r], [x + a * r, y + b * r]], "#f5e28a", 1.2));
// Sabit: busur luar, lalu kembali lewat busur dalam yang pusatnya digeser.
const sabit = (x, y, r) => {
  const p = [...titikBulat("sabit", x, y, r, Math.PI * 0.32, Math.PI * 1.68), ...titikBulat("sabit2", x + r * 0.62, y, r * 0.86, Math.PI * 1.42, Math.PI * 0.58)];
  return bentuk(rangkai(PathBuilder.fill(), p, true), "#f5e28a");
};
const bukit = (warna, depan) => [
  bentuk(PathBuilder.fill().move_to(0, 58).curve_to(56, 56, 26, 40).curve_to(L, 52, 82, 44).line_to(L, T).line_to(0, T).close().build(), warna),
  bentuk(PathBuilder.fill().move_to(0, 67).curve_to(L, 63, 58, 52).line_to(L, T).line_to(0, T).close().build(), depan),
];
const rumah = (lampu) => goresan([[74, 62], [74, 53], [80, 47], [86, 53], [86, 62], [74, 62]], lampu ? "#d9d2c0" : "#8089b5", 1.2);
const jendela = (warna) => div().absolute().left(78).top(54).size(4).bg(warna);

const SUASANA = {
  pagi: { sapa: "Selamat pagi", langit: "#fbe3c4", isi: () => [...matahari(32, 46, 11, "#f2b04a"), ...bukit("#b9d3a4", "#97bd85"), burung(66, 18), burung(80, 26), burung(54, 28)] },
  siang: { sapa: "Selamat siang", langit: "#cfe6f3", isi: () => [...matahari(30, 24, 11, "#f5c93f"), ...awan("awan1", 62, 24), ...awan("awan2", 48, 42), ...bukit("#a9cf97", "#86b878")] },
  sore: { sapa: "Selamat sore", langit: "#f6bd91", isi: () => [...matahari(66, 46, 12, "#e2653a"), ...awan("awan3", 18, 22, "#fbdcc0"), ...bukit("#a98a72", "#8b6f5c"), burung(48, 32), burung(38, 38)] },
  malam: { sapa: "Selamat malam", langit: "#34436f", isi: () => [sabit(30, 25, 12), ...[[56, 14], [72, 28], [90, 12], [52, 36]].flatMap(([x, y]) => bintang(x, y)), ...bukit("#2a3a55", "#22304a"), rumah(true)], tambahan: () => [jendela("#ffd766")] },
  larut: { sapa: "Sudah larut, istirahat dulu ya", langit: "#1d2340", isi: () => [sabit(74, 22, 11), ...[[14, 14], [30, 30], [46, 12], [52, 34], [62, 12], [22, 44]].flatMap(([x, y], i) => bintang(x, y, i % 2 ? 1.8 : 2.8)), ...bukit("#191f36", "#13182b"), rumah(false)],
    tambahan: () => [jendela("#8b8474"), div().absolute().left(88).top(42).text_size(9).text_color("#aab2d8").child("z"), div().absolute().left(93).top(33).text_size(12).text_color("#aab2d8").child("z")] },
};
export const waktuHari = (j) => (j < 4 || j >= 23 ? "larut" : j < 11 ? "pagi" : j < 15 ? "siang" : j < 18 ? "sore" : "malam");
const gambar = (w) => bingkai(div().relative().flex_none().w(L).h(T).overflow_hidden().bg(SUASANA[w].langit).children(sekali(`suasana ${w}`, SUASANA[w].isi).map(lukis)).children(SUASANA[w].tambahan?.() ?? []), `suasana-${w}`);

// Satu meteran. Garis tegak menandai seberapa jauh waktunya sudah berjalan, jadi isi yang melewati garis berarti pemakaian lebih cepat dari waktunya.
function meteran(judul, b, panjang) {
  const t = theme(), dua = (n) => String(n).padStart(2, "0"), kini = Date.now();
  const reset = b?.reset ? new Date(b.reset) : null, lewat = reset && reset <= kini;
  const jalan = reset && !lewat ? Math.min(1, Math.max(0, 1 - (reset - kini) / panjang)) : null;
  const pukul = reset && `${dua(reset.getHours())}.${dua(reset.getMinutes())}`;
  const keterangan = !b ? "belum terbaca" : lewat ? "sudah direset" : reset ? `reset ${panjang > 24 * JAM ? `${HARI[reset.getDay()]} ` : ""}${pukul}` : "";
  const persen = b && !lewat ? b.persen : 0, warna = persen >= 90 ? WARNA.merah : persen >= 75 ? WARNA.jingga : WARNA.biru;
  return v_flex().gap(3)
    .child(h_flex().gap(6).items_center().child(kecil(judul).font_semibold()).child(div().flex_1().min_w(0).truncate().text_size(11).text_color(t.muted).child(keterangan)).child(kecil(b && !lewat ? `${b.persen}%` : "-").font_semibold()))
    .child(div().relative().h(11).w_full()
      .child(div().absolute().left(0).top(3).w_full().h(5).rounded(3).bg("#e2dac8"))
      .when(persen > 0, (el) => el.child(div().absolute().left(0).top(3).h(5).w(`${Math.min(100, persen)}%`).rounded(3).bg(warna)))
      .when(jalan !== null, (el) => el.child(div().absolute().top(0).left(`${jalan * 98.5}%`).w(2).h(11).bg(KERTAS.tinta))));
}

export function widget(data, w = waktuHari(new Date().getHours())) {
  const t = theme(), batas = (n) => data?.batas?.find((b) => b.nama === n);
  const catatan = [data?.akun ? `Akun ${data.akun}` : null, data?.pada ? `dibaca ${jam(data.pada)}` : "Batas paket belum terbaca"].filter(Boolean).join(", ");
  return kartu("widget", h_flex().id(`widget-${w}`).gap(12).items_center()).flex_none().p(9).tooltip(catatan).child(gambar(w))
    .child(v_flex().flex_1().min_w(0).gap(5).child(kecil(SUASANA[w].sapa, 11.5).truncate().text_color(t.muted))
      .child(meteran("Sesi", batas("sesi"), 5 * JAM)).child(meteran("Minggu", batas("minggu"), 7 * 24 * JAM)));
}
