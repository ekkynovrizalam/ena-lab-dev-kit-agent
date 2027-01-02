// Potongan tampilan yang dipakai semua bagian panel: tag, kartu, tombol, dan judul bagian. Goresannya dari kertas.js.
import { div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { theme } from "herdr";
import { KERTAS, bingkai, garis, stabilo } from "./kertas.js";

export const WARNA = { abu: "#655f54", ungu: "#7a4f9c", hijau: "#3a7550", jingga: "#b35a12", merah: "#b8402f", biru: "#3355a5", merahMuda: "#a8447c" };
// Warna sapuan stabilo dan tulisan tag untuk setiap warna.
const LEMBUT = {
  [WARNA.abu]: ["#e2dac8", "#4b463c"], [WARNA.ungu]: ["#e3d3ee", "#4f2f69"], [WARNA.hijau]: ["#cfe5cc", "#204d33"], [WARNA.jingga]: ["#f8cf9f", "#6e3305"],
  [WARNA.merah]: ["#f4c0b4", "#74211a"], [WARNA.biru]: ["#c9dbf3", "#1f3b78"], [WARNA.merahMuda]: ["#f3cde0", "#6b2249"],
};
export const lembut = (warna) => LEMBUT[warna] ?? LEMBUT[WARNA.abu];
const besarkan = (teks) => teks.charAt(0).toUpperCase() + teks.slice(1);
export const IKON = (nama) => `mods/workspace-chrome/${nama}.svg`;

export function lalu(t) {
  if (!t) return "";
  const m = Math.max(0, Math.floor((Date.now() - new Date(t).getTime()) / 60000));
  return m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}j` : `${Math.floor(m / 1440)}h`;
}
export function jam(t) {
  const d = new Date(t), dua = (n) => String(n).padStart(2, "0");
  return `${dua(d.getDate())}/${dua(d.getMonth() + 1)} ${dua(d.getHours())}.${dua(d.getMinutes())}`;
}

export const kecil = (teks, ukuran = 12) => div().text_size(ukuran).child(teks);
// Hanya untuk path dan perintah.
export const mono = (teks, ukuran = 11) => div().font_family("Geist Mono").text_size(ukuran).child(teks);

// Nama repo ditulis apa adanya. Keadaan dan tahap diawali huruf besar.
export function tag(teks, warna, { asli = false } = {}) {
  const [latar, tulisan] = lembut(warna);
  return div().relative().flex_none().px(7).py(1).text_color(tulisan).text_size(11.5).font_medium().child(stabilo(teks, latar)).child(asli ? teks : besarkan(teks));
}

// nama menentukan bentuk goresannya, jadi dua kartu yang berdampingan memakai nama berbeda.
export const kartu = (nama, isi) => bingkai(isi.min_w(0).bg(KERTAS.kartu).p(12).shadow_sm(), nama);

export function tombol(id, teks, aksi, { utama = false, ikon = null } = {}) {
  const t = theme();
  const el = h_flex().id(id).flex_none().gap(6).px(10).py(5).items_center().cursor_pointer().text_size(12.5).font_medium().text_color(KERTAS.tinta)
    .bg(utama ? KERTAS.stabilo : KERTAS.kartu).hover((s) => s.bg(utama ? "#efd768" : t.hover)).on_click(aksi);
  return bingkai(el, id, KERTAS.tinta, 1.2, 0.5).when(Boolean(ikon), (x) => x.child(svg(ikon).size(13).text_color(t.muted))).when(Boolean(teks), (x) => x.child(teks));
}

export function bagian(teks, jumlah) {
  const t = theme();
  return h_flex().relative().gap(8).pt(10).pb(5).items_center().child(div().font_semibold().text_size(14).child(teks)).children(jumlah === null ? [] : [kecil(String(jumlah)).font_semibold().text_color(WARNA.biru)]).child(garis(teks, "bawah", t.border));
}

export function angka(judul, nilai, keterangan, warna, bagianBatang = null) {
  const t = theme();
  return kartu(judul, v_flex().gap(4).h(118)).flex_1()
    .child(kecil(judul).text_color(t.muted)).child(div().text_size(22).font_semibold().child(nilai))
    .when(Boolean(bagianBatang), (el) => el.child(batang(...(bagianBatang ?? [0, 0]), warna)))
    .child(kecil(keterangan, 11.5).flex_none().h(17).truncate().text_color(t.muted));
}

// Kartu untuk seluruh fitur berjudul nama fiturnya. Kartu PR dan temuan menyebut fiturnya di baris kedua.
export const adalahTemuan = (k) => k.status.startsWith("Temuan");
export const singkat = (teks) => (teks.length > 130 ? `${teks.slice(0, 127)}…` : teks);
export const namaKartu = (k) => (k.id === "Fitur" ? k.fitur : k.id === "Rencana" ? `Rencana ${k.fitur}` : `${k.id} ${k.judul}`);
export const fiturKartu = (k) => (k.id === "Fitur" || k.id === "Rencana" || !k.fitur || k.fitur === "-" ? null : k.fitur);

export function batang(selesai, total, warna) {
  const t = theme(), n = Math.min(20, Math.max(1, total));
  return h_flex().gap(2).py(2).children(Array.from({ length: n }, (_, i) => div().flex_1().h(6).rounded(2).bg(i < Math.round((selesai / Math.max(1, total)) * n) ? warna : t.raised)));
}

// Jenis kejadian di riwayat. Catatan dari versi lama belum menyebut jenisnya, jadi dibaca dari tulisannya.
const KEJADIAN = {
  minta: ["diminta", WARNA.biru], mulai: ["mulai", WARNA.ungu], langkah: ["langkah", WARNA.abu], tanya: ["bertanya", WARNA.jingga], jawab: ["dijawab", WARNA.biru],
  putusan: ["keputusan", WARNA.merahMuda], commit: ["commit", WARNA.abu], selesai: ["selesai", WARNA.hijau], masalah: ["masalah", WARNA.merah], lain: ["catatan", WARNA.abu],
};
const POLA = [
  ["masalah", /ditolak|berhenti karena|ditutup di tengah|dimatikan/i], ["minta", /^Diserahkan|dinyalakan/], ["langkah", /^Langkah \d/], ["jawab", /^T\d+ dijawab/],
  ["selesai", /^Worker selesai|digabung|berhasil|disetujui/i], ["mulai", /mulai|dibuka|dilanjutkan/i],
];
export const kejadian = (r) => KEJADIAN[r.jenis] ?? KEJADIAN[POLA.find(([, p]) => p.test(r.teks))?.[0] ?? "lain"];

// Warna dan tulisan singkat untuk keadaan worker. Jingga berarti menunggu pengguna.
export function keadaan(w) {
  if (w.dilihat) return ["minta izin", WARNA.jingga];
  if (w.wawancara) return { menunggu: ["giliranmu", WARNA.jingga], ditutup: ["belum selesai, sesi ditutup", WARNA.abu], terputus: ["terputus", WARNA.merah], selesai: ["rencana disetujui", WARNA.hijau] }[w.keadaan] ?? ["menyiapkan", WARNA.ungu];
  return {
    jalan: ["bekerja", WARNA.ungu], bertanya: ["putusan", WARNA.jingga], selesai: ["selesai", WARNA.hijau],
    "siap-manusia": [/^T-/.test(w.id) ? "tinggal gabung" : "gerbang 3", WARNA.jingga], disetujui: ["disetujui", WARNA.hijau], "menunggu-gabung": ["antre gabung", WARNA.abu],
    "gagal-mulai": ["gagal mulai", WARNA.merah], "menunggu-file": ["butuh file", WARNA.jingga],
  }[w.keadaan] ?? [w.keadaan, WARNA.abu];
}
