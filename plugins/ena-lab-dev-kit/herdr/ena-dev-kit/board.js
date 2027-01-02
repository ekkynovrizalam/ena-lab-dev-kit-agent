// Panel kanan: ringkasan semua worker, atau rincian satu worker yang sedang dibuka.
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { setShared, shared, theme } from "herdr";
import { PAKSA, bacaSemua, bisaDilanjutkan, bukaWorker, ikuti, jalankan, perluWorker, pilih, pilihan, rincianWorker, sedangDilihat, tutupTab } from "./data.js";
import { WARNA, adalahTemuan, angka, bagian, batang, jam, kartu, keadaan, kejadian, kecil, lalu, lembut, mono, tag, tombol } from "./gaya.js";
import { daftarPr, gagalPr, kartuPr } from "./pr.js";
import { bukaBesar } from "./atas.js";
import { barisSisa, kartuTugas, tugasKelompok } from "./tugas.js";
import { KERTAS, gelombang, lembar } from "./kertas.js";
import { widget } from "./widget.js";
import { ringkasSerah } from "./kerja.js";
import { kartuTanya, siapkanIsian } from "./tanya.js";

const MAKS_PR = 3; // Board yang terlalu panjang sulit dibaca dan lambat digambar.
const TAHAP = ["bangun", "uji", "review", "gabung"];

export default class Board extends View {
  init(_props, cx) {
    this.proyek = []; this.isian = new Map(); this.kabar = null; this.sibuk = false; this.bab = "ringkas"; this.konfirmasi = null;
    ikuti(cx, async (cx) => { this.proyek = await bacaSemua(); siapkanIsian(this.isian, this.proyek); cx.notify(); });
    cx.timer.every(60000, () => cx.notify()); // Tanda waktu di meteran dan suasana hari ikut jam.
  }

  jalankan(p) {
    return (skrip, arg, cx, folder = p.pusat) => {
      if (this.sibuk) return;
      this.sibuk = true; this.kabar = "Sedang dikerjakan…";
      cx.notify();
      cx.spawn(async (cx) => {
        const teks = await jalankan(p, skrip, arg, folder);
        this.kabar = (skrip === "pantau.mjs" || skrip === "lihat.mjs" || arg[0] === "buka") && !/^(Gagal|DITOLAK)/.test(teks) ? null : arg[0] === "serahkan" ? ringkasSerah(teks) : teks;
        if (arg[0] === "--batal" && teks.startsWith("WAWANCARA DIBATALKAN")) { tutupTab({ id: "Wawancara", fitur: arg[1], wawancara: true }); pilih(p); }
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
      .when(Boolean(w), (el) => el.child(h_flex().flex_none().gap(2).child(bab("ringkas", "Ringkas")).children(w?.wawancara ? [] : [bab("detail", "Detail")]).child(bab("riwayat", "Riwayat"))))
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
    const aktif = tugasKelompok(p, "aktif"), sisa = tugasKelompok(p, "sisa"), beres = tugasKelompok(p, "selesai"), judul = p.nama ?? p.inti;
    const utama = v_flex().gap(8).pb(4)
      .child(v_flex().items_start().child(div().text_size(22).font_semibold().child(judul)).child(gelombang(judul).w(150)))
      .child(kecil(p.perlu.length ? `${p.perlu.length} hal perlu kamu jawab` : "Tidak ada yang menunggu kamu").text_color(p.perlu.length ? WARNA.jingga : WARNA.hijau))
      .child(kecil(`Diperbarui ${jam(p.pada)}`).text_color(t.muted));
    const ringkasan = v_flex().gap(8).pb(4)
      .child(h_flex().gap(10).items_start().child(angka("Worker bekerja", `${jalan}/${buka}`, buka ? `${buka} belum selesai` : "tidak ada yang berjalan", WARNA.ungu, [jalan, buka]))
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
      bagian("Tugas utama", aktif.length),
      ...(aktif.length ? aktif.map((x, i) => kartuTugas(p, x, i, this)) : [kecil("Tidak ada fitur yang sedang berjalan.").text_color(t.muted)]),
      ...this.prGithub(p),
      ...(sisa.length ? [bagian("Selesai, masih ada temuan", sisa.length), ...sisa.map((x, i) => barisSisa(p, x, i))] : []),
      ...(beres.length ? [bagian("Selesai semua", beres.length), kecil(beres.map((x) => x.fitur).join(", ")).text_color(t.muted)] : []),
      bagian("Ringkasan", null),
      ringkasan,
    ];
  }

  // Hanya yang bisa ditindak pengguna. Yang masih menunggu orang lain cukup disebut jumlahnya.
  prGithub(p) {
    if (!p.github) return [];
    const t = theme(), isi = [...daftarPr(p, "perlu"), ...daftarPr(p, "siap")], tunggu = daftarPr(p, "tunggu").length, lebih = isi.length - MAKS_PR;
    return [bagian("PR di GitHub", daftarPr(p).length), ...gagalPr(p), ...isi.slice(0, MAKS_PR).map((x, i) => kartuPr(p, x, `gh-${i}`, this)),
      h_flex().gap(8).items_center().child(div().flex_1().child(kecil([lebih > 0 ? `${lebih} lagi perlu ditindak` : "", tunggu ? `${tunggu} menunggu` : "", isi.length ? "" : "Tidak ada yang perlu kamu tindak"].filter(Boolean).join(", ")).text_color(t.muted))).child(tombol("semua-pr", "Semua PR", () => bukaBesar("pr", p.kunci)))];
  }

  // Dari dasar kerjanya sampai laporan terakhir. Kejadian terbaru di atas.
  riwayat(p, w) {
    const t = theme(), isi = p.riwayat.filter((r) => r.fitur === w.fitur && r.pr === (w.wawancara ? "-" : w.id)), { disebut, oleh, arahan, dasar } = w.minta ?? {};
    const awal = isi.findLast((r) => /^Diserahkan|^Sesi wawancara dibuka/.test(r.teks))?.pada ?? w.mulai;
    const waktu = kecil([awal ? jam(awal) : "", oleh ? `diserahkan ${oleh}` : "", w.wawancara || disebut ? "" : `ikut saat seluruh fitur ${w.fitur} diserahkan`].filter(Boolean).join(", ")).text_color(t.muted);
    const tambahan = arahan ? [v_flex().gap(2).child(kecil("Arahan tambahan").text_color(t.muted)).child(div().child(arahan))] : [];
    const wadah = (judul) => kartu(`dasar ${w.id} ${w.fitur}`, v_flex().gap(8).text_size(12.5)).child(div().font_medium().child(judul)).child(waktu);
    // Wawancara belum punya dokumen, jadi yang tampil permintaannya. Worker bekerja dari dokumen yang sudah disetujui atau catatan temuan.
    const atas = w.wawancara ? [bagian("Diminta di awal", null), wadah(`Susun kebutuhan sampai rencana untuk ${w.fitur}`).children(tambahan)]
      : [bagian("Dasar kerjanya", null), wadah(w.isi ?? w.id)
        .children((dasar?.dokumen ?? []).map((d, i) => v_flex().id(`dasar-${i}`).child(mono(d.nama, 11.5)).child(kecil(d.ket, 11.5).text_color(t.muted))))
        .children(dasar?.ringkasan ? [div().child(dasar.ringkasan)] : []).children(tambahan)
        .children(/^T-/.test(w.id) || !w.folder ? [] : [h_flex().child(tombol("buka-dokumen", "Buka dokumen", (_e, cx) => this.jalankan(p)("lihat.mjs", [w.fitur, "--buka"], cx, w.folder)))])];
    return [
      ...atas,
      ...(w.wawancara && !w.laporan ? [] : [bagian("Laporan terakhir", null), kartu(`laporan ${w.id}`, div().text_size(12.5)).child(w.laporan ?? "Belum ada laporan dari worker.")]),
      bagian("Perjalanan", isi.length),
      ...(isi.length ? isi.map((r, i) => v_flex().id(`r-${i}`).gap(4).pl(12).py(6).border_l(2).border_color(t.border)
        .child(h_flex().gap(8).items_center().child(kecil(jam(r.pada)).text_color(t.muted)).child(tag(...kejadian(r)))).child(div().text_size(12).child(r.teks))) : [kecil("Belum ada kejadian yang tercatat.").text_color(t.muted)]),
    ];
  }

  satu(p, w, cx) {
    const t = theme(), k = rincianWorker(p, w), perlu = perluWorker(p, w), [teks, warna] = keadaan(w);
    const selesai = w.keadaan === "selesai", tahap = selesai ? TAHAP.length : ["siap-manusia", "disetujui"].includes(w.keadaan) ? TAHAP.length - 1 : Math.max(0, TAHAP.indexOf(k.tahap ?? "bangun")), n = k.langkah.filter((l) => l.status === "selesai").length;
    const tanya = perlu.map((x, i) => kartuTanya(p, x, i, this.isian, this.jalankan(p)));
    if (this.bab === "riwayat") return this.riwayat(p, w);
    if (w.wawancara) return [
      v_flex().gap(8).pb(2).child(div().text_size(24).font_semibold().child(w.fitur)).child(h_flex().gap(8).child(tag(`${teks} ${lalu(w.pada)}`, warna)).child(kecil(`${w.isi}, ${w.repo}`).text_color(t.muted)))
        .child(div().text_size(13).child(selesai ? w.syarat?.length ? `Rencananya sudah disetujui, tetapi belum boleh dimulai sebelum: ${w.syarat.join("; ")}. Bila sudah terpenuhi, beri tahu Om Koor.` : "Rencananya sudah disetujui. Minta Om Koor menyerahkannya ke worker." : bisaDilanjutkan(w) ? "Sesinya sudah ditutup. Dokumen dan percakapannya masih ada, jadi bisa dilanjutkan kapan saja."
          : "Jawab pertanyaannya di sesi ini. Yang kamu ketik hanya setujui 1, setujui 2, dan lihat. Untuk menutup sesinya ketik /stop, karena /exit hanya melepas tampilannya.")),
      ...tanya,
      ...(bisaDilanjutkan(w) ? [h_flex().child(tombol("lanjut-sesi", "Lanjutkan", () => bukaWorker(p, w, { lanjut: true }), { utama: true }))] : w.idLatar ? [h_flex().child(tombol("buka-sesi", "Buka sesi", () => bukaWorker(p, w)))] : []),
      bagian("Folder", ""), mono(w.folder ?? "-", 11.5),
      ...(selesai ? [] : [bagian("Tidak jadi dikerjakan?", null), kecil("Sesinya ditutup dan keluar dari daftar. Dokumen dan branch-nya tidak dihapus, dan bisa dilanjutkan lagi.").text_color(t.muted),
        h_flex().child(tombol("batal-wawancara", "Batalkan wawancara", (_e, cx) => this.jalankan(p)("wawancara.mjs", ["--batal", w.fitur], cx)))]),
    ];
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
    const t = theme(), { p: kini, w: terbuka, sesi } = sedangDilihat(this.proyek), p = (shared(PAKSA) && this.proyek.find((x) => x.kunci === pilihan()?.proyek)) || kini, w = shared(PAKSA) ? null : terbuka;
    if (!p) return lembar("board", KERTAS.lembar, v_flex().p(20).text_color(t.muted).child("Belum ada data. Ketik /ena-lab-dev-kit:herdr di Claude, di folder project inti."));
    return lembar("board", KERTAS.lembar, v_flex().pt(4).pb(8).text_color(t.foreground).text_size(13).child(this.kepala(p, w))
      .when(Boolean(this.kabar), (el) => el.child(h_flex().flex_none().gap(8).px(14).py(8).bg(t.raised).items_start().child(div().flex_1().min_w(0).text_size(12).child(this.kabar ?? "")).child(tombol("tutup", "Tutup", (_e, cx) => { this.kabar = null; cx.notify(); }))))
      .child(v_flex().id(`gulir-${w ? `${w.id}-${this.bab}` : "semua"}`).flex_1().min_h(0).overflow_y_scroll().p(16).gap(12).children(w ? [...(sesi ? [] : [kecil("Sesi ini sudah ditutup, jadi yang tampil hanya rinciannya. Terminal di tengah bukan miliknya.").text_color(t.muted)]), ...this.satu(p, w, cx)] : this.semua(p))));
  }
}
