(() => {
  const data = JSON.parse(document.getElementById("data").textContent);
  const el = (nama, isi = {}, ...anak) => {
    const e = Object.assign(document.createElement(nama), isi);
    e.append(...anak);
    return e;
  };
  const aman = (t) => String(t).replace(/[&<>"]/g, (h) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[h]);

  mermaid.initialize({
    startOnLoad: false, securityLevel: "strict", theme: "base",
    fontFamily: 'system-ui, "Segoe UI", sans-serif',
    themeVariables: {
      primaryColor: "#e6f0ee", primaryBorderColor: "#0b5d57", primaryTextColor: "#1c2321", lineColor: "#55605c",
      secondaryColor: "#f1f4f3", tertiaryColor: "#f8faf9", tertiaryBorderColor: "#cfd6d3",
    },
  });

  let nomor = 0;
  async function gambarkan(wadah, kode) {
    try {
      const { svg } = await mermaid.render(`diagram-${++nomor}`, kode);
      wadah.innerHTML = svg;
    } catch (e) {
      wadah.replaceChildren(el("p", { className: "salah", textContent: `Diagram ini tidak bisa digambar.\n${e.message}` }));
    }
  }

  const besar = document.getElementById("besar");
  function perbesar(wadah) {
    const svg = wadah.querySelector("svg");
    if (!svg) return;
    const salinan = svg.cloneNode(true);
    const { width, height } = svg.viewBox.baseVal;
    const skala = Math.max(1, Math.min((innerWidth * 0.9) / width, (innerHeight * 0.82) / height));
    salinan.setAttribute("width", width * skala);
    salinan.setAttribute("height", height * skala);
    besar.querySelector("div").replaceChildren(salinan);
    besar.showModal();
  }

  // Tab
  const tab = document.getElementById("tab");
  const isi = document.getElementById("isi");
  const panel = new Map();
  function pilih(id) {
    for (const [k, p] of panel) {
      p.isi.hidden = k !== id;
      p.tombol.setAttribute("aria-selected", k === id);
      p.tombol.tabIndex = k === id ? 0 : -1;
    }
    panel.get(id).saatTampil?.();
  }
  function tambahTab(id, judul, saatTampil) {
    const bagian = el("section", { id });
    bagian.setAttribute("role", "tabpanel");
    const tombol = el("button", { textContent: judul, onclick: () => { pilih(id); scrollTo(0, 0); } });
    tombol.setAttribute("role", "tab");
    tombol.setAttribute("aria-controls", id);
    tab.append(tombol);
    isi.append(bagian);
    panel.set(id, { isi: bagian, tombol, saatTampil });
    return bagian;
  }
  tab.addEventListener("keydown", (e) => {
    const arah = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!arah) return;
    const kunci = [...panel.keys()];
    const kini = kunci.findIndex((k) => !panel.get(k).isi.hidden);
    const baru = kunci[(kini + arah + kunci.length) % kunci.length];
    pilih(baru);
    panel.get(baru).tombol.focus();
  });

  // HTML mentah di dokumen ditampilkan sebagai teks, kecuali ganti baris.
  const penerjemah = (gambar) => new marked.Marked({
    renderer: {
      html({ text }) {
        if (/^<!--[\s\S]*-->\s*$/.test(text)) return "";
        return aman(text).replace(/&lt;br\s*\/?&gt;/gi, "<br>");
      },
      link({ href, tokens }) {
        const teks = this.parser.parseInline(tokens);
        return /^(https?:|mailto:)/i.test(href) ? `<a href="${aman(href)}" target="_blank" rel="noreferrer">${teks}</a>` : teks;
      },
      image({ href, text }) {
        return gambar[href] ? `<img src="${gambar[href]}" alt="${aman(text)}">` : `<em>[gambar: ${aman(text || href)}]</em>`;
      },
    },
  });

  function mockupBingkai(m) {
    const bingkai = el("iframe", { title: `Mockup ${m.judul}` });
    bingkai.setAttribute("sandbox", "allow-same-origin");
    bingkai.addEventListener("load", () => { bingkai.dataset.siap = "1"; sesuaikan(bingkai); });
    bingkai.srcdoc = m.isi;
    return bingkai;
  }
  function sesuaikan(bingkai) {
    const tinggi = bingkai.contentDocument?.documentElement?.scrollHeight;
    if (tinggi > 40) bingkai.style.height = `${tinggi + 4}px`;
  }

  // Kepala halaman
  document.getElementById("nama").textContent = data.fitur.replace(/-/g, " ").replace(/^./, (h) => h.toUpperCase());
  for (const g of data.gerbang) {
    const li = el("li", { title: g.keterangan }, `${g.nama}: `, el("b", { textContent: g.status }));
    li.dataset.status = g.status;
    document.getElementById("gerbang").append(li);
  }

  const semuaGambar = tambahTab("gambar", "Semua gambar", () => semuaGambar.querySelectorAll("iframe").forEach(sesuaikan));
  const tugas = [];
  // Dibaca pemotret gambar untuk panel Herdr.
  const daftarGambar = window.daftarGambar = [];
  if (data.urutan) {
    const wadah = el("div", { className: "gambar" });
    semuaGambar.append(el("figure", {}, el("h2", { textContent: "Urutan kerja dan statusnya" }),
      el("p", { textContent: "Panah penuh berarti harus digabung sebelum yang berikutnya dimulai. Panah putus-putus berarti boleh dikerjakan bersamaan, tetapi digabung belakangan. Status dibaca saat halaman ini dibuat." }),
      wadah, el("div", { className: "alat" }, el("button", { textContent: "Perbesar", onclick: () => perbesar(wadah) }))));
    daftarGambar.push({ jenis: "urutan", judul: "Urutan kerja dan statusnya", penjelasan: "Panah penuh berarti harus digabung sebelum yang berikutnya dimulai. Panah putus-putus berarti boleh bersamaan, tetapi digabung belakangan.", el: wadah });
    tugas.push(() => gambarkan(wadah, data.urutan));
  }
  for (const d of data.dokumen) {
    const id = `dok-${d.nama.replace(/\W+/g, "-")}`;
    const bagian = tambahTab(id, d.judul);
    bagian.innerHTML = penerjemah(d.gambar).parse(d.isi).replace(/\[PERLU DIJAWAB[^\]]*\]/g, "<mark>$&</mark>");
    for (const t of bagian.querySelectorAll("table")) {
      const bungkus = el("div", { className: "tabel" });
      t.replaceWith(bungkus);
      bungkus.append(t);
    }
    for (const kode of bagian.querySelectorAll("code.language-mermaid")) {
      const pre = kode.parentElement;
      // Judul gambar diambil dari judul bagian terdekat, dan penjelasannya dari paragraf tepat di atasnya.
      let sebelum = pre.previousElementSibling;
      const jelas = sebelum?.tagName === "P" ? sebelum.textContent : "";
      while (sebelum && !/^H[1-6]$/.test(sebelum.tagName)) sebelum = sebelum.previousElementSibling;
      let judul = sebelum?.textContent ?? d.judul;
      // "Usulan" saja tidak jelas di luar dokumennya, jadi judul bagian di atasnya ikut disebut.
      if (sebelum && Number(sebelum.tagName[1]) > 2) {
        while (sebelum && sebelum.tagName !== "H2") sebelum = sebelum.previousElementSibling;
        if (sebelum) judul = `${sebelum.textContent}: ${judul}`;
      }
      const buat = () => {
        const wadah = el("div", { className: "gambar" });
        return [wadah, el("button", { textContent: "Perbesar", onclick: () => perbesar(wadah) })];
      };
      const [diDokumen, tombol1] = buat();
      const [diGambar, tombol2] = buat();
      const teks = kode.textContent;
      const asal = el("figure", {}, diDokumen, el("div", { className: "alat" }, tombol1));
      pre.replaceWith(asal);
      const kembali = el("button", { textContent: `Baca di ${d.judul}`, onclick: () => { pilih(id); asal.scrollIntoView({ block: "center" }); } });
      semuaGambar.append(el("figure", {}, el("h2", { textContent: judul.replace(/^[\d.]+\s*/, "") }), ...(jelas ? [el("p", { textContent: jelas })] : []), diGambar, el("div", { className: "alat" }, tombol2, kembali)));
      daftarGambar.push({ jenis: "diagram", judul: judul.replace(/^[\d.]+\s*/, ""), kode: teks, el: diGambar });
      tugas.push(() => gambarkan(diDokumen, teks), () => gambarkan(diGambar, teks));
    }
  }
  for (const m of data.mockup) {
    const bingkai = mockupBingkai(m);
    daftarGambar.push({ jenis: "mockup", judul: `Mockup: ${m.judul}`, el: bingkai });
    tugas.push(() => new Promise((r) => (bingkai.dataset.siap ? r() : bingkai.addEventListener("load", r))));
    semuaGambar.append(el("figure", {}, el("h2", { textContent: `Mockup: ${m.judul}` }), bingkai));
  }
  if (!semuaGambar.children.length) semuaGambar.append(el("p", { textContent: "Belum ada diagram atau mockup untuk fitur ini." }));
  addEventListener("resize", () => semuaGambar.querySelectorAll("iframe").forEach(sesuaikan));
  pilih("gambar");
  tugas.reduce((p, t) => p.then(t), Promise.resolve()).finally(() => { document.documentElement.dataset.siap = "1"; });
})();
