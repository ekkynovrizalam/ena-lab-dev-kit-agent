// Kartu hal yang menunggu pengguna: pertanyaan dengan pilihan, izin worker, atau langkah yang harus diketik.
import { div } from "gpui-kit";
import { h_flex, v_flex, Input, InputState } from "gpui-base";
import { theme } from "herdr";
import { bukaWorker } from "./data.js";
import { argSerah } from "./kerja.js";
import { KERTAS } from "./kertas.js";
import { WARNA, kartu, lembut, mono, tag, tombol } from "./gaya.js";

const kunci = (p, x) => `${p.kunci} ${x.fitur} ${x.nomor}`;

// Setiap pertanyaan punya kolom isian sendiri, supaya jawaban tidak tertukar. Herdr melarang membuatnya di dalam render.
export function siapkanIsian(isian, proyek) {
  for (const p of proyek) for (const x of p.perlu) if (x.pilihan && !isian.has(kunci(p, x))) isian.set(kunci(p, x), InputState.new({ value: "", placeholder: "Atau tulis jawabanmu sendiri" }));
}

export function kartuTanya(p, x, i, isian, jalankan) {
  const t = theme(), kolom = isian.get(kunci(p, x)), w = p.worker.find((y) => y.fitur === x.fitur && y.id === x.pr);
  const jawab = (isi, cx) => jalankan("koordinasi.mjs", ["jawab", x.nomor, x.fitur, isi], cx);
  return kartu(`tanya ${i}`, v_flex().id(`perlu-${i}`).gap(8)
    .child(h_flex().gap(8).items_center().child(div().flex_1().min_w(0).truncate().font_semibold().child(`${x.pr} ${x.fitur}`)).child(tag(x.nomor ?? (x.wawancara ? "giliranmu" : x.sesi ? "izin" : "langkah"), WARNA.jingga)))
    .child(div().p(10).border_l(3).border_color(WARNA.jingga).bg("#fbe8cf").text_color(lembut(WARNA.jingga)[1]).text_size(12.5).child(`${x.judul}: ${x.isi}`))
    .children((x.pilihan ?? []).map((y, n) => h_flex().gap(8).items_start()
      .child(tombol(`pilih-${i}-${n}`, `Pilih ${n + 1}`, (_e, cx) => jawab(String(n + 1), cx), { utama: x.saran === n + 1 }))
      .child(div().flex_1().min_w(0).pt(6).text_size(12.5).child(`${y}${x.saran === n + 1 ? " (disarankan)" : ""}`))))
    .when(Boolean(x.pilihan && kolom), (el) => el.child(h_flex().gap(8).items_center()
      .child(kolom ? Input.new(kolom).h(30).flex_1().px(8).border(1).border_color(t.input).bg(KERTAS.lembar).text_size(12.5) : div())
      .child(tombol(`kirim-${i}`, "Kirim", (_e, cx) => { const isi = kolom.value().trim(); if (isi) jawab(isi, cx); }))))
    .when(Boolean(x.sesi && w), (el) => el.child(h_flex().child(tombol(`sesi-${i}`, "Buka sesi untuk menjawab", () => bukaWorker(p, w), { utama: true }))))
    .when(!x.pilihan && !x.sesi, (el) => el.child(div().p(8).bg(t.raised).child(mono(x.perintah, 11))))
    .when(Boolean(x.ulangi), (el) => el.child(h_flex().child(tombol(`ulangi-${i}`, x.ulangi ?? "", (_e, cx) => jalankan("koordinasi.mjs", argSerah(x.fitur, x.pr), cx), { utama: true })))));
}
