// Daftar di kiri, pengganti tab di atas: koordinator, para worker, lalu terminal lain.
import { View, div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { openOverlay, panes, run, setShared, theme } from "herdr";
import { NAMA_KOORDINATOR, PAKSA, bacaSemua, bukaKoordinator, bukaWorker, ikuti, lepasWorker, namaTab, pekerjaanFolder, perluWorker, pilih, rincianWorker, sedangDilihat, semuaTab, tabKoordinator, tabWorker } from "./data.js";
import { KERTAS, bingkai, garis, lembar, putus, stabilo } from "./kertas.js";
import { IKON, WARNA, keadaan, lalu, kecil, tag } from "./gaya.js";

const HURUF = ["#8fcfc0", "#93bdf0", "#f3b57a", "#c9b0e6"];

export default class Daftar extends View {
  init(_props, cx) {
    this.proyek = [];
    this.lipat = new Set();
    ikuti(cx, async (cx) => { this.proyek = await bacaSemua(); cx.notify(); });
    cx.timer.every(60000, (cx) => cx.notify()); // Umur "3m" ikut berjalan.
  }

  baris(id, { nama, waktu, isi, tanda, berikut, titik, aktif, ikon, aksi, menu }) {
    const t = theme();
    return v_flex().id(id).mx(10).px(6).py(6).gap(3).cursor_pointer().hover((s) => s.bg(t.hover)).on_click(aksi)
      .when(Boolean(menu), (el) => el.on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); menu(); }))
      .child(h_flex().relative().px(4).py(3).gap(7).items_center().when(aktif, (el) => el.child(stabilo(id)).child(garis(id, "kiri", WARNA.biru, 1.8).left(-7))).child(ikon ?? image("icons/claude.svg").size(13).flex_none())
        .child(div().flex_1().min_w(0).truncate().text_size(13).font_semibold().child(nama))
        .when(Boolean(waktu), (el) => el.child(kecil(waktu ?? "", 11.5).text_color(t.muted)))
        .child(div().size(7).flex_none().rounded(4).bg(titik ?? t.input)))
      .when(Boolean(isi), (el) => el.child(div().pl(24).text_size(11.5).text_color(t.muted).child(isi ?? "")))
      .when(Boolean(tanda?.length), (el) => el.child(h_flex().pl(24).gap(4).flex_wrap().children(tanda ?? [])))
      .when(Boolean(berikut), (el) => el.child(div().pl(24).text_size(11).text_color(t.dim).truncate().child(`→ ${berikut}`)));
  }

  worker(p, w, dilihat, tab) {
    const [teks, warna] = keadaan(w), k = rincianWorker(p, w), perlu = perluWorker(p, w)[0];
    const kini = k.langkah.find((l) => l.status === "diproses");
    const tahap = w.keadaan === "jalan" || w.keadaan === "bertanya" ? k.tahap ?? "bangun" : null;
    return this.baris(`worker-${p.kunci}-${namaTab(w)}`, {
      nama: w.wawancara ? namaTab(w) : `${w.id} ${w.repo}`, waktu: lalu(w.pada), isi: w.wawancara ? `${w.isi}, ${w.repo}` : w.isi, aktif: dilihat.w === w && dilihat.sesi,
      tanda: [...(tahap ? [tag(tahap, WARNA.abu)] : []), tag(teks, warna), ...(dilihat.w === w && !dilihat.sesi ? [tag("rincian di kanan", WARNA.abu)] : []), ...(k.langkah.length ? [kecil(`${k.langkah.filter((l) => l.status === "selesai").length}/${k.langkah.length}`, 10.5)] : [])],
      berikut: perlu ? `Menunggu kamu: ${perlu.isi}` : kini?.nama ?? (w.keadaan === "selesai" ? null : w.keadaan === "disetujui" ? "Tinggal digabung ke branch utama" : k.kabar),
      titik: perlu ? WARNA.jingga : { jalan: WARNA.ungu, menyiapkan: WARNA.ungu, selesai: WARNA.hijau, disetujui: WARNA.hijau }[w.keadaan], aksi: () => bukaWorker(p, w), menu: this.menu(tabWorker(w, tab)),
    });
  }

  menu(t) {
    return t ? () => openOverlay({ mod: "menu", kind: "popup", width: 200, props: { tab: "tab", target: { id: t.id, space: t.ruang } } }) : null;
  }

  kepala(id, nama, jumlah, { pilih = null, dipilih = null } = {}) {
    const t = theme(), tutup = this.lipat.has(id);
    return h_flex().id(`kepala-${id}`).mx(10).mt(4).px(4).h(30).gap(7).items_center().cursor_pointer().hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => { if (pilih && dipilih !== id) return pilih(); if (tutup) this.lipat.delete(id); else this.lipat.add(id); cx.notify(); })
      .child(svg(IKON(tutup ? "chevron-right" : "chevron-down")).size(12).text_color(t.muted))
      .child(bingkai(div().size(18).flex_none().flex().items_center().justify_center().bg(HURUF[nama.length % HURUF.length]).text_size(11).font_semibold(), id, KERTAS.pensil, 1.2, 0.5).child(nama.charAt(0).toUpperCase()))
      .child(div().flex_1().min_w(0).truncate().text_size(13).font_semibold().child(nama))
      .child(kecil(String(jumlah), 11).text_color(t.muted));
  }

  render() {
    const t = theme(), tab = semuaTab(), dilihat = sedangDilihat(this.proyek), dipakai = new Set();
    const isi = this.proyek.flatMap((p) => {
      // Worker yang pekerjaannya sudah digabung keluar dari daftar. Rinciannya tetap ada di kartunya, di bagian Selesai pada board.
      const worker = p.worker.filter((w) => w.keadaan !== "selesai");
      for (const w of worker) dipakai.add(tabWorker(w, tab)?.id);
      return [this.kepala(p.kunci, p.nama ?? p.inti, worker.length, { dipilih: dilihat.p?.kunci, pilih: () => { pilih(p); setShared(PAKSA, true); } }), ...(this.lipat.has(p.kunci) ? [] : worker.length
        ? worker.map((w) => this.worker(p, w, dilihat, tab)) : [div().id(`kosong-${p.kunci}`).pl(40).pb(4).text_size(11.5).text_color(t.muted).child("Tidak ada worker yang berjalan")])];
    });
    const inti = this.proyek.length ? tabKoordinator(tab) : null;
    if (inti) dipakai.add(inti.id);
    const status = inti ? { working: ["bekerja", WARNA.ungu], blocked: ["perlu kamu", WARNA.jingga], done: ["selesai", WARNA.hijau] }[inti.status] ?? ["siaga", WARNA.abu] : ["belum dibuka", WARNA.abu];
    if (this.proyek.length) isi.unshift(this.baris("koordinator", {
      nama: NAMA_KOORDINATOR, isi: inti ? "Semua project" : "Klik untuk membuka Om Koor", tanda: [tag(...status)],
      waktu: lalu(inti?.changed_at), titik: inti?.status ? status[1] : null, aktif: Boolean(inti?.tampil), aksi: () => bukaKoordinator(this.proyek[0]), menu: this.menu(inti),
    }));
    const lain = tab.filter((x) => !dipakai.has(x.id));
    const perlu = this.proyek.flatMap((p) => p.perlu), izin = perlu.filter((x) => x.sesi && !x.wawancara).length;
    return lembar("daftar", KERTAS.samping, v_flex().pt(6).pb(8).text_color(t.foreground)
      .child(h_flex().flex_none().h(30).px(12).gap(8).items_center().child(kecil("Pekerjaan").text_color(t.muted)).child(div().flex_1())
        .child(kecil(`Izin ${izin}`).text_color(izin ? WARNA.jingga : t.muted)).child(kecil(`Putusan ${perlu.length - izin}`).text_color(perlu.length > izin ? WARNA.jingga : t.muted))
        .child(div().id("tambah").cursor_pointer().text_color(t.muted).hover((s) => s.text_color(t.foreground)).tooltip("Terminal baru")
          .on_click(() => openOverlay({ mod: "new-menu", kind: "popup", width: 250, height: 512 })).child(svg(IKON("plus")).size(14))))
      .child(v_flex().id("gulir-daftar").flex_1().min_h(0).overflow_y_scroll().pb(12).gap(2).children(isi)
        .when(lain.length > 0, (el) => el.child(div().px(12).pt(8).child(putus("lain"))).child(this.kepala("lain", "Terminal lain", lain.length)).children(this.lipat.has("lain") ? [] : lain.map((x) => {
          const pane = panes().find((q) => q.tab === x.id), program = pane?.program, k = pekerjaanFolder(this.proyek, pane?.cwd);
          const folder = pane?.cwd?.split("/").filter(Boolean).at(-1) ?? x.namaRuang;
          return this.baris(`tab-${x.id}`, {
            nama: x.named ? x.name : k && program?.key === "claude" ? `${k.id} ${k.fitur}` : program?.name ?? `Terminal ${x.index}`,
            isi: k && program?.key === "claude" ? `Folder ${folder}. Kamu kerjakan sendiri, bukan worker` : `Folder ${folder}`, aktif: x.tampil, menu: this.menu(x),
            ikon: program?.icon ? (program.tint ? svg(program.icon).size(13).text_color(t.muted) : image(program.icon).size(13)).flex_none() : svg(IKON("terminal")).size(13).text_color(t.muted),
            titik: { working: WARNA.ungu, blocked: WARNA.jingga, done: WARNA.hijau }[x.status], aksi: () => { lepasWorker(); run("space.select", { id: x.ruang }); run("tab.select", { id: x.id }); },
          });
        })))));
  }
}
