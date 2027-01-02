// Tugas utama dan subtugasnya. Satu fitur adalah tugas utama, PR dan temuan di dalamnya adalah subtugas.
import { div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { theme } from "herdr";
import { bukaBesar } from "./atas.js";
import { bisaDilanjutkan, bukaWorker } from "./data.js";
import { KERTAS } from "./kertas.js";
import { kunciKartu, tombolKartu } from "./kerja.js";
import { IKON, WARNA, bagian, batang, kartu, keadaan, kecil, lembut, singkat, tag, tombol } from "./gaya.js";

const TAHAP = ["kebutuhan", "analisis", "rencana", "kerjakan", "selesai"];
const KEADAAN = { perlu: ["perlu kamu", WARNA.jingga], terputus: ["terputus", WARNA.merah], jalan: ["berjalan", WARNA.ungu], antre: ["belum jalan", WARNA.abu], ditutup: ["sesi ditutup", WARNA.abu], selesai: ["selesai", WARNA.hijau] };
const TINGKAT = { 1: ["wajib", WARNA.merah], 2: ["keamanan", WARNA.jingga], 3: ["kebenaran", WARNA.biru], 4: ["lain", WARNA.abu] };
const MAKS = 10;
export const tugasKelompok = (p, kelompok) => (p.tugas ?? []).filter((t) => t.kelompok === kelompok);
const cari = (p, t, id) => p.kartu.find((k) => k.fitur === t.fitur && k.id === id);
const induk = (p, t) => p.kartu.find((k) => k.fitur === t.fitur && k.id === t.utama) ?? null;
const pekerja = (p, k) => p.worker.find((w) => w.fitur === k.fitur && w.id === k.id && w.keadaan !== "selesai");
const wawancara = (p, t) => p.worker.find((w) => w.wawancara && w.fitur === t.fitur && w.keadaan !== "selesai");
const besar = (x) => x.charAt(0).toUpperCase() + x.slice(1);

export function garisTahap(t) {
  const warna = theme(), kini = TAHAP.indexOf(t.tahap);
  return h_flex().gap(3).children(TAHAP.slice(0, 4).map((x, i) => {
    const [latar, tulisan] = i < kini ? lembut(WARNA.hijau) : i === kini ? lembut(WARNA.biru) : [warna.raised, warna.muted];
    return h_flex().flex_1().min_w(0).h(20).items_center().justify_center().bg(latar).text_color(tulisan).child(kecil(besar(x), 11));
  }));
}

const jumlahTemuan = (t) => [
  ...(t.wajib ? [tag(`${t.wajib} wajib`, WARNA.merah)] : []), ...(t.keamanan ? [tag(`${t.keamanan} keamanan`, WARNA.jingga)] : []),
  ...(t.temuan.length > t.wajib + t.keamanan ? [tag(`${t.temuan.length - t.wajib - t.keamanan} temuan lain`, WARNA.abu)] : []),
];

// Tombol milik tugas utamanya sendiri: membuka wawancara, atau melanjutkan fitur yang tidak memakai PR per bagian.
function tombolTugas(p, t, id, layar) {
  const k = induk(p, t), w = wawancara(p, t);
  if (w) return [h_flex().child(tombol(`wawancara-${id}`, w.keadaan === "menunggu" ? "Jawab wawancara" : bisaDilanjutkan(w) ? "Lanjutkan wawancara" : "Buka wawancara", (_e, cx) => { cx.stop_propagation(); bukaWorker(p, w, { lanjut: bisaDilanjutkan(w) }); }, { utama: w.keadaan === "menunggu" }))];
  if (k?.kolom !== "selesai" && ["kebutuhan", "analisis", "rencana"].includes(t.tahap) && !t.pr.length) {
    return [h_flex().child(tombol(`mulai-${id}`, "Lanjutkan wawancara", (_e, cx) => { cx.stop_propagation(); layar.jalankan(p)("wawancara.mjs", ["--panel", t.fitur], cx); }, { utama: true }))];
  }
  return k ? tombolKartu(p, k, id, layar) : [];
}

// Satu tugas utama di board. Subtugas yang sedang jalan dan yang berikutnya ikut tampil, sisanya ada di Papan.
export function kartuTugas(p, t, i, layar) {
  const warna = theme(), [teks, w] = KEADAAN[t.keadaan];
  const sub = [...t.pr, ...t.temuan].map((id) => cari(p, t, id)).filter((k) => k && k.kolom !== "selesai").sort((a, b) => Number(b.kolom === "proses") - Number(a.kolom === "proses"));
  return div().id(`tugas-${i}`).cursor_pointer().on_click(() => bukaBesar("papan", p.kunci, t.fitur)).child(kartu(`tugas ${t.fitur}`, v_flex().gap(7)
    .child(h_flex().gap(8).items_center().child(div().flex_1().min_w(0).truncate().text_size(15).font_semibold().child(t.fitur)).child(tag(teks, w)))
    .child(kecil(t.repo.join(", ")).truncate().text_color(warna.muted))
    .child(garisTahap(t))
    .when(t.pr.length > 0, (el) => el.child(h_flex().gap(8).items_center().child(div().flex_1().child(batang(t.prSelesai, t.pr.length, WARNA.hijau))).child(kecil(`${t.prSelesai}/${t.pr.length} PR`))))
    .child(h_flex().gap(6).items_start().child(kecil("Berikutnya").flex_none().text_color(warna.muted)).child(kecil(singkat(t.berikut)).flex_1().min_w(0)))
    .when(t.temuan.length > 0, (el) => el.child(h_flex().gap(4).flex_wrap().children(jumlahTemuan(t))))
    .children(tombolTugas(p, t, `tugas-${i}`, layar))
    .children(sub.slice(0, 3).map((k, n) => barisSub(p, k, `t${i}-${n}`, layar)))
    .when(sub.length > 3, (el) => el.child(kecil(`${sub.length - 3} subtugas lain di Papan`).pl(12).text_color(warna.muted)))));
}

// Tugas yang fiturnya sudah selesai tetapi temuannya belum. Cukup satu baris, karena tidak ada yang menahan.
export function barisSisa(p, t, i) {
  const warna = theme();
  return v_flex().id(`sisa-${i}`).gap(4).py(7).border_b(1).border_color(warna.border).cursor_pointer().hover((s) => s.bg(warna.hover)).on_click(() => bukaBesar("papan", p.kunci, t.fitur))
    .child(h_flex().gap(8).items_center().child(div().flex_1().min_w(0).truncate().font_medium().child(t.fitur)).child(svg(IKON("chevron-right")).size(12).flex_none().text_color(warna.muted)))
    .child(h_flex().gap(4).flex_wrap().children(jumlahTemuan(t)));
}

// Satu subtugas. Garis di kirinya menandai bahwa ia bagian dari tugas di atasnya.
export function barisSub(p, k, id, layar) {
  const warna = theme(), w = pekerja(p, k), yakin = layar.konfirmasi === kunciKartu(p, k), n = k.langkah.filter((l) => l.status === "selesai").length;
  const [teks, nada] = w ? keadaan(w) : k.terputus ? ["terputus", WARNA.merah] : k.kolom === "selesai" ? ["selesai", WARNA.hijau] : k.kolom === "proses" ? [k.tahap ?? "dikerjakan", WARNA.ungu] : k.tingkat ? TINGKAT[k.tingkat] : ["antre", WARNA.abu];
  const aksi = tombolKartu(p, k, id, layar);
  return v_flex().id(`sub-${id}`).gap(4).pl(10).py(5).border_l(3).border_color(nada).when(Boolean(w), (el) => el.cursor_pointer().on_click((_e, cx) => { cx.stop_propagation(); bukaWorker(p, w); }))
    .child(h_flex().gap(8).items_center().child(kecil(k.id, 11.5).w(58).flex_none().truncate().font_semibold().text_color(warna.muted)).child(div().flex_1().min_w(0).text_size(12.5).child(k.judul || k.status)).child(tag(teks, nada))
      .children(yakin ? [] : aksi))
    .when(k.kolom === "proses" && k.langkah.length > 0, (el) => el.child(kecil(`Langkah ${n}/${k.langkah.length}${k.langkah.find((l) => l.status === "diproses") ? `: ${k.langkah.find((l) => l.status === "diproses").nama}` : ""}`).pl(66).text_color(warna.muted)))
    .when(Boolean(k.terputus), (el) => el.child(kecil(k.kabar).pl(66).text_color(WARNA.merah)))
    .children(yakin ? aksi : []);
}

// Halaman Papan: daftar tugas utama di kiri, subtugas dari yang dipilih di kanan.
export function halamanTugas(p, layar) {
  const warna = theme(), semua = p.tugas ?? [], kini = semua.find((t) => t.fitur === layar.tugas) ?? semua[0];
  if (!kini) return div().p(16).text_color(warna.muted).child("Belum ada tugas. Mulai dari Om Koor, sebut nama fitur yang mau dikerjakan.");
  const pilih = (t, i) => {
    const [teks, w] = KEADAAN[t.keadaan], aktif = t === kini;
    return v_flex().id(`pilih-${i}`).px(10).py(7).gap(3).cursor_pointer().bg(aktif ? KERTAS.stabilo : KERTAS.lembar).hover((s) => s.bg(aktif ? KERTAS.stabilo : warna.hover)).on_click((_e, cx) => { layar.tugas = t.fitur; layar.lengkap = new Set(); cx.notify(); })
      .child(h_flex().gap(6).items_center().child(div().flex_1().min_w(0).truncate().font_medium().child(t.fitur)).when(t.kelompok === "aktif", (el) => el.child(tag(teks, w))))
      .child(kecil(t.kelompok === "selesai" ? "Tidak ada yang tersisa" : [t.pr.length ? `${t.prSelesai}/${t.pr.length} PR` : `Tahap ${t.tahap}`, t.temuan.length ? `${t.temuan.length} temuan` : ""].filter(Boolean).join(", "), 11.5).text_color(warna.muted));
  };
  const kiri = [["aktif", "Sedang berjalan"], ["sisa", "Selesai, ada temuan"], ["selesai", "Selesai semua"]].flatMap(([kunci, nama]) => {
    const isi = tugasKelompok(p, kunci);
    return isi.length ? [bagian(nama, isi.length), ...isi.map((t, i) => pilih(t, `${kunci}-${i}`))] : [];
  });
  const sub = [...kini.pr, ...kini.temuan].map((id) => cari(p, kini, id)).filter(Boolean), pr = sub.filter((k) => !k.tingkat), temuan = sub.filter((k) => k.tingkat);
  const beres = [...pr.filter((k) => k.kolom === "selesai"), ...kini.temuanSelesai.map((id) => cari(p, kini, id)).filter(Boolean)];
  const blok = (nama, isi, kunci, tutup = false) => {
    if (!isi.length) return [];
    const batas = layar.lengkap.has(kunci) ? isi.length : tutup ? 0 : MAKS, sisa = isi.length - batas;
    return [bagian(nama, isi.length), ...isi.slice(0, batas).map((k, i) => barisSub(p, k, `${kunci}-${i}`, layar)),
      ...(sisa > 0 ? [h_flex().child(tombol(`lengkap-${kunci}`, batas ? `Tampilkan ${sisa} lagi` : "Tampilkan", (_e, cx) => { layar.lengkap.add(kunci); cx.notify(); }))] : [])];
  };
  return h_flex().items_start().flex_1().min_h(0)
    .child(v_flex().id("daftar-tugas").w(290).h_full().flex_none().overflow_y_scroll().p(12).gap(3).border_r(1).border_color(warna.border).children(kiri))
    .child(v_flex().id(`isi-${kini.fitur}`).flex_1().min_w(0).h_full().overflow_y_scroll().p(18).gap(8)
      .child(h_flex().gap(10).items_center().child(div().text_size(20).font_semibold().child(kini.fitur)).child(tag(...KEADAAN[kini.keadaan])).child(kecil(kini.repo.join(", ")).text_color(warna.muted)))
      .child(div().max_w(620).child(garisTahap(kini)))
      .child(v_flex().gap(2).p(12).bg(warna.raised).child(kecil("Berikutnya").text_color(warna.muted)).child(div().child(kini.berikut)))
      .children(tombolTugas(p, kini, "utama", layar))
      .children([
        ...blok("Bagian pekerjaan (PR)", pr.filter((k) => k.kolom !== "selesai"), "pr"),
        ...blok("Temuan wajib", temuan.filter((k) => k.tingkat === 1), "wajib"),
        ...blok("Temuan keamanan", temuan.filter((k) => k.tingkat === 2), "keamanan"),
        ...blok("Temuan lain", temuan.filter((k) => k.tingkat > 2), "lain"),
        ...blok("Sudah selesai", beres, "beres", true),
      ]));
}
