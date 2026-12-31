// Halaman besar di atas jendela: dokumen dengan gambarnya, papan tiga kolom, dan riwayat. Ditutup dengan Esc.
import { View, div, image } from "gpui-kit";
import { h_flex, v_flex, TextView } from "gpui-base";
import { closeOverlay, props, theme } from "herdr";
import { KERTAS, gelombang, lembar } from "./kertas.js";
import { bacaJson, bacaSemua, ikuti, jalankan, rumah } from "./data.js";
import { ringkasSerah, tombolKartu } from "./kerja.js";
import { WARNA, batang, fiturKartu, jam, kartu, kecil, namaKartu, singkat, tag, tombol } from "./gaya.js";

const KOLOM = [["antre", "Antre", WARNA.abu], ["proses", "Diproses", WARNA.ungu], ["selesai", "Selesai", WARNA.hijau]];
const JUDUL = { dokumen: "Dokumen", papan: "Papan", riwayat: "Riwayat" };

export default class Besar extends View {
  init(_props, cx) {
    const { bagian = "papan", proyek = null, dokumen = null } = props() ?? {};
    Object.assign(this, { bagian, kunci: proyek, pilihan: dokumen, bab: 0, papan: null, daftar: [], dokumen: null, kabar: null, sibuk: false, konfirmasi: null, lebar: 1100 });
    ikuti(cx, (cx) => this.muat(cx));
  }

  async muat(cx) {
    const semua = await bacaSemua();
    this.papan = semua.find((p) => p.kunci === this.kunci) ?? semua[0] ?? null;
    if (this.papan) {
      const folder = `${rumah()}/${this.papan.kunci}`;
      this.daftar = (await bacaJson(`${folder}/daftar.json`)) ?? [];
      if (!this.daftar.some((d) => d.file === this.pilihan)) this.pilihan = this.daftar[0]?.file ?? null;
      this.dokumen = this.pilihan ? await bacaJson(`${folder}/dokumen/${this.pilihan}`) : null;
    }
    cx.notify();
  }

  lihat(arg, cx) {
    if (this.sibuk) return;
    this.sibuk = true; this.kabar = "Sedang dikerjakan…";
    cx.notify();
    cx.spawn(async (cx) => {
      this.kabar = await jalankan(this.papan, "lihat.mjs", arg, this.dokumen.akar);
      this.sibuk = false;
      await this.muat(cx);
    });
  }

  jalankan(p) {
    return (skrip, arg, cx) => {
      if (this.sibuk) return;
      this.sibuk = true; this.kabar = "Sedang dikerjakan…";
      cx.notify();
      cx.spawn(async (cx) => {
        this.kabar = ringkasSerah(await jalankan(p, skrip, arg));
        this.sibuk = false;
        await this.muat(cx);
      });
    };
  }

  pilih(id, teks, aktif, aksi) {
    const t = theme();
    return div().id(id).px(10).py(6).cursor_pointer().text_size(13).bg(aktif ? KERTAS.stabilo : KERTAS.lembar).text_color(aktif ? t.foreground : t.muted).hover((s) => s.bg(t.hover)).on_click(aksi).child(teks);
  }

  gambar(g, i) {
    const t = theme(), w = Math.min(g.lebar, Math.max(200, this.lebar - 330));
    return v_flex().id(`gambar-${i}`).gap(6).py(8).when(Boolean(g.judul), (el) => el.child(div().font_semibold().child(g.judul ?? "")))
      .when(Boolean(g.penjelasan), (el) => el.child(div().text_color(t.muted).child(g.penjelasan ?? "")))
      .child(div().border(1).border_color(t.border).bg("#ffffff").w(w).h(Math.round((g.tinggi * w) / g.lebar)).child(image(`ena-dev-kit/${this.papan.kunci}/gambar/${g.gambar}`).size_full()));
  }

  isiDokumen() {
    const t = theme(), d = this.dokumen;
    if (!d) return div().p(16).text_color(t.muted).child("Belum ada dokumen. Ketik /ena-lab-dev-kit:lihat <nama-fitur> di Claude.");
    const bab = [...(d.gambar.length ? [{ judul: "Urutan dan mockup", bagian: d.gambar }] : []), ...d.dokumen], kini = bab[Math.min(this.bab, bab.length - 1)];
    return h_flex().items_start().flex_1().min_h(0)
      .child(v_flex().id("daftar-dokumen").w(250).h_full().flex_none().overflow_y_scroll().p(12).gap(4).border_r(1).border_color(t.border)
        .children(this.daftar.map((x, i) => this.pilih(`fitur-${i}`, `${x.fitur} (${x.repo})`, x.file === this.pilihan, (_e, cx) => { this.pilihan = x.file; this.bab = 0; cx.spawn((cx) => this.muat(cx)); })))
        .child(kecil("Isi dokumen").pt(10).text_color(t.muted)).children(bab.map((b, i) => this.pilih(`bab-${i}`, b.judul, b === kini, (_e, cx) => { this.bab = i; cx.notify(); }))))
      .child(v_flex().id(`isi-${this.pilihan}-${this.bab}`).flex_1().min_w(0).h_full().overflow_y_scroll().p(16).gap(10)
        .child(h_flex().gap(8).items_center().flex_wrap().child(tombol("browser", "Buka di browser", (_e, cx) => this.lihat([d.fitur, "--browser"], cx))).child(tombol("ulang", "Perbarui", (_e, cx) => this.lihat([d.fitur, "--herdr"], cx)))
          .child(kecil(`${d.gerbang.map((g) => `${g.nama}: ${g.status}`).join(". ")}. Dibuat ${jam(d.pada)}`).text_color(t.muted)))
        .when(Boolean(d.salah), (el) => el.child(div().text_color(WARNA.merah).child(d.salah ?? "")))
        .children((kini?.bagian ?? []).map((b, i) => (b.gambar ? this.gambar(b, i) : div().id(`md-${i}`).max_w(820).child(TextView.markdown(`isi-${this.pilihan}-${this.bab}-${i}`, b.md).raw_html(false).selectable(true))))));
  }

  isiPapan() {
    const t = theme();
    return h_flex().id("papan").items_start().flex_1().min_h(0).overflow_y_scroll().p(16).gap(16).children(KOLOM.map(([kunci, nama, warna]) => {
      const milik = this.papan.kartu.filter((k) => k.kolom === kunci);
      return v_flex().flex_1().min_w(0).gap(10).child(h_flex().gap(8).child(div().font_semibold().child(nama)).child(kecil(String(milik.length)).text_color(t.muted)))
        .children(milik.map((k, i) => { const n = k.langkah.filter((l) => l.status === "selesai").length;
          return div().id(`k-${kunci}-${i}`).child(kartu(`papan ${k.fitur} ${k.id}`, v_flex().gap(5).child(h_flex().gap(8).items_center().child(div().flex_1().min_w(0).truncate().font_semibold().child(namaKartu(k))).child(tag(k.repo, WARNA.abu, { asli: true })))
            .when(Boolean(fiturKartu(k)), (el) => el.child(kecil(fiturKartu(k) ?? "").truncate().text_color(WARNA.biru))).child(kecil(singkat(k.status)).text_color(t.muted)).when(kunci === "proses" && k.langkah.length > 0, (el) => el.child(batang(n, k.langkah.length, warna)).child(kecil(`Langkah ${n}/${k.langkah.length}`)))
            .when(Boolean(k.kabar), (el) => el.child(div().text_size(12).child(k.kabar ?? "")))
            .children(tombolKartu(this.papan, k, `papan-${kunci}-${i}`, this)))); }));
    }));
  }

  isiRiwayat() {
    const t = theme();
    return v_flex().id("riwayat").flex_1().min_h(0).overflow_y_scroll().p(16).children(this.papan.riwayat.map((r, i) => h_flex().id(`r-${i}`).gap(12).py(6).border_b(1).border_color(t.border)
      .child(kecil(jam(r.pada)).w(90).flex_none().text_color(t.muted)).child(kecil(r.repo).w(120).flex_none().truncate()).child(div().w(80).flex_none().font_semibold().child(r.pr === "-" ? "" : r.pr)).child(div().flex_1().min_w(0).child(r.teks))));
  }

  render() {
    const t = theme(), p = this.papan;
    const isi = !p ? div().p(16).text_color(t.muted).child("Belum ada data.") : { dokumen: () => this.isiDokumen(), papan: () => this.isiPapan(), riwayat: () => this.isiRiwayat() }[this.bagian]();
    return div().size_full().on_size_change((s, cx) => { if (Math.abs(s.width - this.lebar) > 8) { this.lebar = s.width; cx.notify(); } })
      .child(lembar("besar", KERTAS.lembar, v_flex().p(6).text_color(t.foreground).text_size(13)
        .child(h_flex().flex_none().gap(12).px(16).py(12).items_center().border_b(1).border_color(t.border).child(v_flex().items_start().child(div().text_size(22).font_semibold().child(JUDUL[this.bagian])).child(gelombang(this.bagian).w(110)))
          .child(kecil(p ? `${p.inti} · ${jam(p.pada)}` : "").text_color(t.muted)).child(div().flex_1()).child(tombol("esc", "Tutup (Esc)", () => closeOverlay(props().overlay))))
        .when(Boolean(this.kabar), (el) => el.child(div().flex_none().px(16).py(8).bg(t.raised).child(this.kabar ?? ""))).child(isi)));
  }
}
