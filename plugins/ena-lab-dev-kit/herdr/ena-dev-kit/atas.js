// Baris atas: apa yang sedang dibuka, dan tombol untuk membuka board, dokumen, papan, dan riwayat.
import { View, div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { checking, layout, notify, openOverlay, panes, run, setShared, settings, shared, theme, window } from "herdr";
import { NAMA_KOORDINATOR, PAKSA, bacaJson, bacaSemua, ikuti, jalankan, rapikanTab, rumah, sedangDilihat, semuaTab, tabKoordinator } from "./data.js";
import { KERTAS, bingkai } from "./kertas.js";
import { IKON, WARNA, keadaan, kecil, tag } from "./gaya.js";
import { daftarPr } from "./pr.js";

export function cariNode(node, id) {
  if (node?.id === id) return node;
  for (const anak of node?.children ?? []) { const ada = cariNode(anak, id); if (ada) return ada; }
  return null;
}
export const bukaBesar = (bagian, proyek, dokumen = null) => openOverlay({ mod: "ena-dev-kit", kind: "dialog", frame: "none", width: 0.94, height: 0.92, props: { part: "besar", bagian, proyek, dokumen } });

const JEDA_SEGAR = 120000;

export default class Atas extends View {
  init(_props, cx) {
    this.proyek = []; this.dikenal = null; this.prDikenal = null; this.tampil = null; this.lebar = 1200;
    cx.timer.every(5000, () => rapikanTab(this.proyek)); // Sesinya kadang baru lepas beberapa detik setelah datanya ditulis.
    cx.spawn((cx) => this.segarkan(cx));
    ikuti(cx, async (cx) => {
      this.proyek = await bacaSemua();
      if (!checking()) { this.beritahu(); await this.permintaan(); }
      cx.notify();
    });
  }

  // Merge di GitHub tidak memberi kabar ke komputer ini, jadi papannya disusun ulang berkala. Hasilnya terbaca lewat ikuti.
  async segarkan(cx) {
    if (checking()) return;
    for (;;) {
      await cx.sleep(this.proyek.length ? JEDA_SEGAR : 5000);
      for (const p of this.proyek) await jalankan(p, "segarkan.mjs", []);
    }
  }

  // Perintah pantau dan lihat menulis tampil.json. Yang lama tidak dibuka lagi saat Herdr baru menyala.
  async permintaan() {
    const daftar = [];
    for (const p of this.proyek) { const isi = await bacaJson(`${rumah()}/${p.kunci}/tampil.json`); if (isi) daftar.push({ ...isi, proyek: p.kunci }); }
    const baru = daftar.sort((a, b) => b.pada - a.pada)[0];
    const lama = this.tampil ?? Date.now() - 6000;
    this.tampil = Math.max(lama, baru?.pada ?? 0);
    if (!baru || baru.pada <= lama) return;
    if (baru.bagian === "dokumen") bukaBesar("dokumen", baru.proyek, baru.dokumen); else { setShared(PAKSA, true); this.panel("board"); }
  }

  // Pemberitahuan hanya untuk hal baru yang menunggu pengguna, bukan setiap langkah worker.
  beritahu() {
    const kini = this.proyek.flatMap((p) => p.perlu.map((x) => ({ kunci: `${p.kunci} ${x.fitur} ${x.pr} ${x.nomor ?? ""} ${x.judul}`, x })));
    const dibuka = sedangDilihat(this.proyek).w;
    if (this.dikenal) for (const { kunci, x } of kini) if (!this.dikenal.includes(kunci) && !(x.wawancara && dibuka?.wawancara && dibuka.fitur === x.fitur)) notify({ title: `Perlu kamu jawab: ${x.judul}`, body: x.isi });
    this.dikenal = kini.map((k) => k.kunci);
    // PR baru yang perlu ditinjau, atau PR lama yang keadaannya berubah menjadi perlu ditangani.
    const pr = this.proyek.flatMap((p) => daftarPr(p, "perlu").map((x) => ({ kunci: `${p.kunci} ${x.repo} ${x.nomor} ${x.sebab}`, x })));
    if (this.prDikenal) for (const { kunci, x } of pr) if (!this.prDikenal.includes(kunci)) notify({ title: `PR #${x.nomor} di ${x.repo}`, body: `${x.sebab}: ${x.judul}` });
    // Sebelum data GitHub pertama terbaca, belum ada yang bisa disebut baru.
    if (this.proyek.some((p) => p.github)) this.prDikenal = pr.map((k) => k.kunci);
  }

  panel(nama) {
    if (nama) { run("layout.select", { stack: "panel-body", child: nama }); run("layout.show", { id: "panel" }); } else run("layout.hide", { id: "panel" });
  }

  tombol(id, teks, ikon, aktif, aksi, jumlah = 0) {
    const t = theme(), sempit = this.lebar < 900;
    return bingkai(h_flex().id(id).flex_none().h(26).px(8).gap(6).items_center().text_size(12.5).cursor_pointer().bg(aktif ? KERTAS.stabilo : KERTAS.kartu), id, KERTAS.tinta, 1.2, 0.5)
      .hover((s) => s.bg(aktif ? "#efd768" : t.hover)).tooltip(teks).on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_click(aksi)
      .child(svg(ikon).size(14).text_color(t.muted)).when(!sempit, (el) => el.child(teks))
      .when(jumlah > 0, (el) => el.child(div().px(6).rounded(8).bg(WARNA.jingga).text_color("#ffffff").font_semibold().text_size(11).child(String(jumlah))));
  }

  render() {
    const t = theme(), akar = layout(), w = window(), dilihat = sedangDilihat(this.proyek), { p } = dilihat;
    // Judul mengikuti terminal di tengah. Worker yang hanya rinciannya dibuka tidak memakai judul ini.
    const worker = dilihat.sesi ? dilihat.w : null;
    const panel = cariNode(akar, "panel"), badan = cariNode(akar, "panel-body"), sisi = cariNode(akar, "sidebar");
    const buka = panel && !panel.hidden ? badan?.active : null;
    const tab = semuaTab().find((x) => x.tampil), pane = panes().find((x) => x.tab === tab?.id);
    const lampu = w?.platform === "macos" && !w.fullscreen && sisi?.hidden ? (akar?.traffic_lights?.[0] ?? 12) + 64 : 0;
    const perlu = this.proyek.reduce((n, x) => n + x.perlu.length, 0);
    const [teks, warna] = worker ? keadaan(worker) : [null];
    const board = (paksa) => { setShared(PAKSA, paksa); this.panel(buka === "board" && Boolean(shared(PAKSA)) === paksa ? null : "board"); };
    const tombolJendela = (id, ikon, perintah) => div().id(id).p(4).cursor_pointer().text_color(t.muted).hover((s) => s.bg(t.hover)).on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_click(() => run(perintah)).child(svg(ikon).size(13));
    return h_flex().size_full().pl(Math.max(12, lampu / (settings().zoom || 1))).pr(10).gap(8).items_center().bg(t.chrome).text_color(t.foreground)
      .on_size_change((s, cx) => { if (Math.abs(s.width - this.lebar) > 8) { this.lebar = s.width; cx.notify(); } })
      .when(Boolean(sisi?.hidden), (el) => el.child(this.tombol("sisi", "Daftar", IKON("sidebar"), false, () => { run("layout.show", { id: "sidebar" }); run("layout.hide", { id: "sheet-left-margin" }); })))
      .child(div().flex_initial().min_w(0).truncate().text_size(14).font_semibold().child(worker ? `${worker.id} ${worker.isi}` : tab && tab.id === tabKoordinator()?.id ? NAMA_KOORDINATOR : tab ? (tab.named ? tab.name : pane?.program?.name ?? "Terminal") : "Dev-kit"))
      .when(Boolean(teks), (el) => el.child(tag(teks ?? "", warna))).when(Boolean(p) && this.lebar > 1000, (el) => el.child(kecil(worker?.fitur ?? p?.inti ?? "").text_color(t.muted)))
      .child(div().flex_1())
      .child(this.tombol("perlu", "Perlu dijawab", IKON("circle-check"), false, () => { setShared(PAKSA, true); this.panel("board"); }, perlu))
      .children(p ? [["dokumen", "Dokumen", "file-text"], ["papan", "Tugas", "layers"], ["riwayat", "Riwayat", "clock"]].map(([id, nama, ikon]) => this.tombol(id, nama, IKON(ikon), false, () => bukaBesar(id, p.kunci))) : [])
      .children(p?.github ? [this.tombol("pr", "PR", IKON("git-branch"), false, () => bukaBesar("pr", p.kunci), this.proyek.reduce((n, x) => n + daftarPr(x, "perlu").length, 0))] : [])
      .child(this.tombol("files", "Files", "mods/files/file.svg", buka === "files", () => this.panel(buka === "files" ? null : "files")))
      .child(this.tombol("changes", "Changes", "mods/changes/changes.svg", buka === "changes", () => this.panel(buka === "changes" ? null : "changes")))
      .child(this.tombol("board", dilihat.w ? "Worker" : "Board", IKON("panel-right"), buka === "board", () => board(false)))
      .when(Boolean(w?.buttons), (el) => el.child(tombolJendela("kecilkan", "mods/tabs/win-min.svg", "window.minimize")).child(tombolJendela("besarkan", "mods/tabs/win-max.svg", "window.maximize")).child(tombolJendela("tutup-jendela", "mods/tabs/win-close.svg", "window.close")));
  }
}
