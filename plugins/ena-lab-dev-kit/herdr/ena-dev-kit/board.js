// Panel kanan: ringkasan semua worker, atau rincian satu worker yang sedang dibuka.
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { setShared, shared, theme } from "herdr";
import { PAKSA, bacaSemua, bukaWorker, ikuti, jalankan, perluWorker, pilih, pilihan, rincianWorker, sedangDilihat } from "./data.js";
import { WARNA, adalahTemuan, angka, bagian, batang, fiturKartu, jam, kartu, keadaan, kecil, lalu, lembut, mono, namaKartu, singkat, tag, tombol } from "./gaya.js";
import { KERTAS, gelombang, lembar } from "./kertas.js";
import { widget } from "./widget.js";
import { ringkasSerah, tombolKartu } from "./kerja.js";
import { kartuTanya, siapkanIsian } from "./tanya.js";

const MAKS = 6; // Kartu per bagian. Board yang terlalu panjang sulit dibaca dan lambat digambar.
const TAHAP = ["bangun", "uji", "review", "gabung"];

export default class Board extends View {
  init(_props, cx) {
    this.proyek = []; this.isian = new Map(); this.kabar = null; this.sibuk = false; this.bab = "ringkas"; this.konfirmasi = null;
    ikuti(cx, async (cx) => { this.proyek = await bacaSemua(); siapkanIsian(this.isian, this.proyek); cx.notify(); });
    cx.timer.every(60000, () => cx.notify()); // Tanda waktu di meteran dan suasana hari ikut jam.
  }

  jalankan(p) {
    return (skrip, arg, cx) => {
      if (this.sibuk) return;
      this.sibuk = true; this.kabar = "Sedang dikerjakan…";
      cx.notify();
      cx.spawn(async (cx) => {
        const teks = await jalankan(p, skrip, arg);
        this.kabar = skrip === "pantau.mjs" && !teks.startsWith("Gagal") ? null : arg[0] === "serahkan" ? ringkasSerah(teks) : teks;
        this.sibuk = false;
        cx.notify();
      });
    };
  }

  kepala(p, w) {
    const t = theme();
    const bab = (id, nama) => div().id(`bab-${id}`).px(9).py(4).cursor_pointer().bg(this.bab === id ? KERTAS.stabilo : KERTAS.lembar).text_color(this.bab === id ? t.foreground : t.muted)
      .on_click((_e, cx) => { this.bab = id; cx.notify(); }).child(kecil(nama, 12.5));
    return h_flex().flex_none().gap(8).px(14).py(10).items_center().border_b(1).border_color(t.border)
      .child(v_flex().flex_1().min_w(0).child(div().text_size(14).font_semibold().child(w?.wawancara ? "Wawancara" : w ? "Worker" : "Board")).child(kecil(w?.wawancara ? "Kebutuhan sampai rencana" : w ? `${w.id} ${w.repo}` : "Semua worker").text_color(t.muted).truncate()))
      .when(Boolean(w) && !w?.wawancara, (el) => el.child(h_flex().flex_none().gap(2).child(bab("ringkas", "Ringkas")).child(bab("detail", "Detail")).child(bab("riwayat", "Riwayat"))))
      .when(Boolean(w), (el) => el.child(tombol("ke-board", "Semua", () => setShared(PAKSA, true))))
      .when(!this.sibuk, (el) => el.child(tombol("segarkan", "", (_e, cx) => this.jalankan(p)("pantau.mjs", [], cx), { ikon: "mods/ena-dev-kit/segarkan.svg" }).tooltip("Perbarui")))
      .when(this.sibuk, (el) => el.child(svg("mods/workspace-chrome/spinner.svg").size(14).text_color(t.accent).spin(900)));
  }

  // Pilihan project, hanya bila ada lebih dari satu.
  proyekLain(p) {
    const t = theme();
    return this.proyek.length < 2 ? [] : [h_flex().gap(6).flex_wrap().children(this.proyek.map((x) => div().id(`proyek-${x.kunci}`).px(8).py(3).cursor_pointer().bg(x === p ? KERTAS.stabilo : KERTAS.kartu).text_color(x === p ? t.foreground : t.muted)
      .on_click((_e, cx) => { pilih(x); setShared(PAKSA, true); cx.notify(); }).child(kecil(`${x.nama ?? x.inti}${x.perlu.length ? ` · ${x.perlu.length}` : ""}`, 12))))];
  }

  semua(p) {
    const t = theme(), pr = p.kartu.filter((k) => k.id !== "Rencana"), kolom = (k) => pr.filter((x) => x.kolom === k);
    const jalan = p.worker.filter((w) => w.keadaan === "jalan" && !w.dilihat).length, buka = p.worker.filter((w) => !w.wawancara && !["selesai", "disetujui"].includes(w.keadaan)).length;
    // Temuan tampil di daftar, tetapi tidak dihitung sebagai PR.
    const hanyaPr = pr.filter((k) => !adalahTemuan(k)), gabung = hanyaPr.filter((k) => k.kolom === "selesai").length, temuan = pr.filter((k) => adalahTemuan(k) && k.kolom !== "selesai").length;
    const langkah = kolom("proses").flatMap((k) => k.langkah), selesai = langkah.filter((l) => l.status === "selesai").length;
    const fitur = [...new Set(p.worker.map((w) => w.fitur))].join(", ") || (p.nama ?? p.inti);
    const utama = v_flex().gap(8).pb(4)
      .child(v_flex().items_start().child(div().text_size(24).font_semibold().child(fitur)).child(gelombang(fitur).w(150)))
      .child(kecil(p.perlu.length ? `${p.perlu.length} hal perlu kamu jawab` : "Tidak ada yang menunggu kamu").text_color(p.perlu.length ? WARNA.jingga : WARNA.hijau))
      .child(kecil(`${p.inti} · diperbarui ${jam(p.pada)}`).text_color(t.muted))
      .child(h_flex().gap(10).pt(4).items_start().child(angka("Worker bekerja", `${jalan}/${buka}`, buka ? `${buka} belum selesai` : "tidak ada yang berjalan", WARNA.ungu, [jalan, buka]))
        .child(angka("PR digabung", `${gabung}/${hanyaPr.length}`, temuan ? `${temuan} temuan terbuka` : `${kolom("antre").length} masih antre`, WARNA.merahMuda, [gabung, hanyaPr.length])))
      .child(h_flex().gap(10).items_start().child(angka("Perlu dijawab", String(p.perlu.length), `izin ${p.perlu.filter((x) => x.sesi && !x.wawancara).length}`, WARNA.biru))
        .child(angka("Langkah", `${selesai}/${langkah.length}`, "di PR yang dikerjakan", WARNA.jingga, [selesai, langkah.length])))
      .children(p.repo.map((r) => { const milik = hanyaPr.filter((k) => k.repo === r), n = milik.filter((k) => k.kolom === "selesai").length;
        return h_flex().gap(8).items_center().child(kecil(r).w(96).flex_none().truncate()).child(div().flex_1().child(batang(n, milik.length, WARNA.hijau))).child(kecil(`${n}/${milik.length}`)); }));
    return [
      ...this.proyekLain(p),
      widget(p.pemakaian),
      utama,
      bagian("Perlu dijawab", p.perlu.length),
      ...(p.perlu.length ? p.perlu.map((x, i) => kartuTanya(p, x, i, this.isian, this.jalankan(p))) : [div().text_size(12).text_color(t.muted).child("Tidak ada yang menunggu jawabanmu.")]),
      ...[["Dikerjakan", kolom("proses"), WARNA.ungu], ["Antre", kolom("antre").filter((k) => !adalahTemuan(k)), WARNA.abu], ["Temuan", kolom("antre").filter(adalahTemuan), WARNA.jingga], ["Selesai", kolom("selesai"), WARNA.hijau]]
        .filter(([nama, isi]) => isi.length || nama !== "Temuan").flatMap(([nama, isi, warna]) => [
          bagian(nama, isi.length), ...isi.slice(0, nama === "Dikerjakan" ? 20 : MAKS).map((x, i) => this.kartuPr(p, x, `${nama}-${i}`, warna)),
          ...(isi.length > (nama === "Dikerjakan" ? 20 : MAKS) ? [kecil("Sisanya ada di tombol Papan di atas.").text_color(t.muted)] : [])]),
    ];
  }

  kartuPr(p, k, id, warna) {
    const t = theme(), w = p.worker.find((x) => x.fitur === k.fitur && (x.id === k.id || (x.wawancara && k.id === "Fitur" && x.keadaan !== "selesai"))), n = k.langkah.filter((l) => l.status === "selesai").length;
    const kini = k.langkah.find((l) => l.status === "diproses"), [teks, warnaTag] = w ? keadaan(w) : [k.repo, WARNA.abu];
    return div().id(`kartu-${id}`).when(Boolean(w), (el) => el.cursor_pointer().on_click(() => bukaWorker(p, w))).child(kartu(`pr ${k.fitur} ${k.id}`, v_flex().gap(5)
      .child(h_flex().gap(8).items_center().child(div().flex_1().min_w(0).truncate().font_semibold().child(namaKartu(k))).child(tag(teks, warnaTag, { asli: !w })))
      .when(Boolean(fiturKartu(k)), (el) => el.child(kecil(fiturKartu(k) ?? "").truncate().text_color(WARNA.biru)))
      .child(kecil(w ? `${k.repo}. ${singkat(k.status)}` : singkat(k.status)).text_color(t.muted))
      .when(k.kolom === "proses" && k.langkah.length > 0, (el) => el.child(batang(n, k.langkah.length, warna)).child(kecil(`Langkah ${n}/${k.langkah.length}${kini ? `: ${kini.nama}` : ""}`)))
      .when(Boolean(k.terputus), (el) => el.child(div().text_size(12).text_color(WARNA.merah).child(k.kabar)))
      .children(tombolKartu(p, k, id, this))));
  }

  satu(p, w, cx) {
    const t = theme(), k = rincianWorker(p, w), perlu = perluWorker(p, w), [teks, warna] = keadaan(w);
    const selesai = w.keadaan === "selesai", tahap = selesai ? TAHAP.length : ["siap-manusia", "disetujui"].includes(w.keadaan) ? TAHAP.length - 1 : Math.max(0, TAHAP.indexOf(k.tahap ?? "bangun")), n = k.langkah.filter((l) => l.status === "selesai").length;
    const tanya = perlu.map((x, i) => kartuTanya(p, x, i, this.isian, this.jalankan(p)));
    if (w.wawancara) return [
      v_flex().gap(8).pb(2).child(div().text_size(24).font_semibold().child(w.fitur)).child(h_flex().gap(8).child(tag(`${teks} ${lalu(w.pada)}`, warna)).child(kecil(`${w.isi}, ${w.repo}`).text_color(t.muted)))
        .child(div().text_size(13).child(selesai ? "Rencananya sudah disetujui. Minta koordinator menyerahkannya ke worker." : "Jawab pertanyaannya di sesi ini. Yang kamu ketik hanya setujui 1, setujui 2, dan lihat.")),
      ...tanya,
      h_flex().child(tombol("buka-sesi", "Buka sesi", () => bukaWorker(p, w))),
      bagian("Folder", ""), mono(w.folder ?? "-", 11.5),
    ];
    if (this.bab === "riwayat") {
      const isi = p.riwayat.filter((r) => r.fitur === w.fitur && r.pr === w.id);
      return [bagian("Laporan terakhir", ""), kartu(`laporan ${w.id}`, div().text_size(12.5)).child(w.laporan ?? "Belum ada laporan dari worker."),
        bagian("Kejadian", isi.length), ...isi.map((r, i) => v_flex().id(`r-${i}`).gap(3).pl(12).py(5).border_l(2).border_color(t.border).child(kecil(jam(r.pada)).text_color(t.muted)).child(div().text_size(12).child(r.teks)))];
    }
    if (this.bab === "detail") return [...tanya, bagian("Langkah", `${n}/${k.langkah.length}`),
      ...(k.langkah.length ? k.langkah.map((l, i) => h_flex().id(`l-${i}`).gap(8).items_start().py(4).child(div().mt(4).size(8).flex_none().rounded(4).bg({ selesai: WARNA.hijau, diproses: WARNA.biru }[l.status] ?? t.input)).child(div().flex_1().min_w(0).text_size(12).child(l.nama)))
        : [div().text_size(12).text_color(t.muted).child("Worker belum menulis daftar langkahnya.")]),
      bagian("Folder", ""), mono(w.folder ?? "-", 11.5)];
    const kini = k.langkah.find((l) => l.status === "diproses");
    const berikut = selesai ? "Sudah digabung ke branch fitur" : w.keadaan === "disetujui" ? "Sudah kamu setujui. Tinggal digabung ke branch utama" : w.keadaan === "siap-manusia" ? `Lolos uji dan review. Baca perubahannya, lalu ${/^T-/.test(w.id) ? "gabungkan" : "setujui gerbang 3"}` : perlu.length ? "Menunggu jawabanmu di bawah" : kini?.nama ?? (k.kabar || "Worker sedang menyiapkan pekerjaannya");
    return [
      v_flex().gap(8).pb(2).child(h_flex().gap(8).items_center().child(div().flex_1().text_size(24).font_semibold().child(`${w.id}`)).child(tag(`${teks} ${lalu(w.pada)}`, warna)))
        .child(div().text_size(13).child(w.isi ?? ""))
        .child(h_flex().gap(3).children(TAHAP.map((x, i) => h_flex().flex_1().h(24).items_center().justify_center()
          .bg(i === tahap ? lembut(WARNA.biru)[0] : i < tahap ? lembut(WARNA.hijau)[0] : t.raised).text_color(i === tahap ? lembut(WARNA.biru)[1] : i < tahap ? lembut(WARNA.hijau)[1] : t.muted).child(kecil(`${x.charAt(0).toUpperCase()}${x.slice(1)}`))))),
      v_flex().gap(4).p(12).bg(t.raised).child(kecil("Langkah berikutnya").text_color(t.muted)).child(div().text_size(13).child(berikut)),
      ...tanya,
      h_flex().gap(8).flex_wrap().when(Boolean(w.idLatar), (el) => el.child(tombol("buka-sesi", "Buka sesi", () => bukaWorker(p, w))))
        .when(Boolean(w.folder), (el) => el.child(tombol("salin", "Salin path", (_e, cx) => cx.write_to_clipboard(w.folder)))),
      h_flex().gap(10).items_start().child(angka("Langkah", `${n}/${k.langkah.length}`, kini?.nama ?? (n && n === k.langkah.length ? "semua selesai" : "belum ada yang berjalan"), WARNA.merahMuda, [n, k.langkah.length]))
        .child(angka("Mulai", w.mulai ? `${lalu(w.mulai)} lalu` : "-", w.mulai ? jam(w.mulai) : "belum mulai", WARNA.biru)),
      ...(w.laporan ? [kartu(`laporan ${w.id}`, div().text_size(12.5)).child(w.laporan)] : []),
    ];
  }

  render(cx) {
    const t = theme(), { p: kini, w: terbuka } = sedangDilihat(this.proyek), p = (shared(PAKSA) && this.proyek.find((x) => x.kunci === pilihan()?.proyek)) || kini, w = shared(PAKSA) ? null : terbuka;
    if (!p) return lembar("board", KERTAS.lembar, v_flex().p(20).text_color(t.muted).child("Belum ada data. Ketik /ena-lab-dev-kit:herdr di Claude, di folder project inti."));
    return lembar("board", KERTAS.lembar, v_flex().pt(4).pb(8).text_color(t.foreground).text_size(13).child(this.kepala(p, w))
      .when(Boolean(this.kabar), (el) => el.child(h_flex().flex_none().gap(8).px(14).py(8).bg(t.raised).items_start().child(div().flex_1().min_w(0).text_size(12).child(this.kabar ?? "")).child(tombol("tutup", "Tutup", (_e, cx) => { this.kabar = null; cx.notify(); }))))
      .child(v_flex().id(`gulir-${w ? `${w.id}-${this.bab}` : "semua"}`).flex_1().min_h(0).overflow_y_scroll().p(16).gap(12).children(w ? this.satu(p, w, cx) : this.semua(p))));
  }
}
