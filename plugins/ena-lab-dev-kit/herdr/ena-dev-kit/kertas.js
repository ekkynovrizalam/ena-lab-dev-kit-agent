// Goresan tangan untuk tema kertas: garis pensil, sapuan stabilo, dan tepi sobek. Semuanya digambar, tanpa file gambar.
// Koordinat di sepanjang garis memakai persen dan simpangannya memakai piksel, supaya goyangannya sama di kotak kecil maupun besar.
import { PathBuilder, div } from "gpui-kit";

export const KERTAS = { meja: "#dad2c1", samping: "#eee7d8", lembar: "#faf7f0", kartu: "#fdfbf6", tinta: "#2b2925", pensil: "#5d574c", stabilo: "#f5e28a" };

// Angka acak yang selalu sama untuk nama yang sama, supaya garisnya tidak bergerak setiap kali digambar ulang.
export function acak(nama) {
  let h = 2166136261;
  for (const c of nama) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5 | 0;
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
  };
}

// Herdr membatasi waktu menggambar satu panel, jadi goresan yang sama hanya dihitung sekali.
const jadi = new Map();
export function sekali(kunci, buat) {
  if (!jadi.has(kunci)) {
    if (jadi.size > 1500) jadi.clear();
    jadi.set(kunci, buat());
  }
  return jadi.get(kunci);
}

const lapis = (jalur, warna) => globalThis.window.paint_path(jalur, warna).absolute();

// Satu garis pensil. sisi: atas, bawah, kiri, atau kanan.
export function garis(nama, sisi, warna = KERTAS.pensil, tebal = 1.2, goyang = 1) {
  const tegak = sisi === "kiri" || sisi === "kanan";
  const el = lapis(sekali(`garis ${nama} ${sisi} ${tebal} ${goyang}`, () => {
    const a = acak(nama + sisi), titik = goyang < 1 ? 2 : 4, p = PathBuilder.stroke(tebal);
    const letak = (u, v) => (tegak ? [v, `${u}%`] : [`${u}%`, v]);
    const v = () => 2 + a() * 1.6 * goyang;
    p.move_to(...letak(0, v()));
    for (let i = 1; i <= titik; i++) p.curve_to(...letak((i * 100) / titik, v()), ...letak(((i - 0.5) * 100) / titik, 2 - 0.8 * goyang + a() * 3.2 * goyang));
    return p.build();
  }), warna);
  return tegak ? el.top(0).h_full().w(6)[sisi === "kiri" ? "left" : "right"](-2) : el.left(0).w_full().h(6)[sisi === "atas" ? "top" : "bottom"](-2);
}

// Bingkai pensil di sekeliling elemen. Garis bawah dan kanan digores dua kali supaya terasa terangkat.
export function bingkai(el, nama, warna = KERTAS.pensil, tebal = 1.2, goyang = 1) {
  return el.relative().children([
    ...["atas", "bawah", "kiri", "kanan"].map((s) => garis(nama, s, warna, tebal, goyang)),
    garis(`${nama}2`, "bawah", warna, tebal, goyang), garis(`${nama}2`, "kanan", warna, tebal, goyang),
  ]);
}

// Sapuan stabilo di belakang isi. Ujungnya tidak rata.
export function stabilo(nama, warna = KERTAS.stabilo) {
  return lapis(sekali(`stabilo ${nama}`, () => jalurStabilo(nama)), warna).top(0).left(0).size_full();
}
function jalurStabilo(nama) {
  const a = acak(nama), p = PathBuilder.fill();
  const x = (dasar, arah) => `${dasar + arah * a() * 1.2}%`, y = (dasar, arah) => `${dasar + arah * a() * 9}%`;
  return p.move_to(x(0, 1), y(4, 1)).curve_to(x(100, -1), y(2, 1), "50%", y(-3, 1)).line_to(x(99, 1), y(50, 1)).line_to(x(100, -1), y(97, -1))
    .curve_to(x(0, 1), y(99, -1), "48%", y(103, -1)).line_to(x(1, -1), y(48, 1)).close().build();
}

// Garis bawah bergelombang, dipakai sekali di judul halaman.
export function gelombang(nama, warna = "#cf6a45") {
  const a = acak(nama), p = PathBuilder.stroke(2.4);
  p.move_to("0%", 6);
  for (let i = 1; i <= 4; i++) p.curve_to(`${i * 25}%`, 4 + a() * 3, `${i * 25 - 12}%`, i % 2 ? 0 : 10);
  return globalThis.window.paint_path(p.build(), warna).h(10);
}

export function putus(nama, warna = KERTAS.pensil) {
  const a = acak(nama), p = PathBuilder.stroke(1.2).dash_array([7, 5]);
  p.move_to("0%", 2).curve_to("100%", 2 + a() * 2, "50%", 1 + a() * 3);
  return globalThis.window.paint_path(p.build(), warna).h(6).w_full().flex_none();
}

// Tepi kertas yang sobek: warna meja menutup pinggir kertas dengan garis bergerigi.
export function sobek(nama, sisi, warna = KERTAS.meja) {
  const tegak = sisi === "kiri" || sisi === "kanan", L = 7;
  const el = lapis(sekali(`sobek ${nama} ${sisi}`, () => {
    const a = acak(nama + sisi), n = tegak ? 90 : 60, balik = sisi === "kanan" || sisi === "bawah", dalam = (v) => (balik ? L - v : v);
    const letak = (u, v) => (tegak ? [dalam(v), `${u}%`] : [`${u}%`, dalam(v)]);
    const p = PathBuilder.fill();
    p.move_to(...letak(0, 0));
    for (let i = 0; i <= n; i++) p.line_to(...letak((i * 100) / n, 1 + a() * (a() > 0.85 ? 5 : 2.4)));
    return p.line_to(...letak(100, 0)).close().build();
  }), warna);
  return tegak ? el.top(0).h_full().w(L)[sisi === "kiri" ? "left" : "right"](0) : el.left(0).w_full().h(L)[sisi === "atas" ? "top" : "bottom"](0);
}

// Lembar kertas seukuran wadahnya, dengan isi di atasnya.
export const lembar = (nama, warna, isi, sisi = ["atas", "bawah", "kiri", "kanan"]) => div().relative().size_full().bg(warna).child(isi.size_full()).children(sisi.map((s) => sobek(nama, s)));
