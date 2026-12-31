// Membaca data yang ditulis skrip dev-kit, dan membuka sesi Claude sebagai tab Herdr.
import { appHome, checking, exec, notify, panes, readTextFile, run, setShared, shared, spaces, watchFolder } from "herdr";

export const rumah = () => `${appHome()}/ena-dev-kit`;
const PILIH = "ena-dev-kit.pilih";
// Bernilai true bila board semua worker harus tampil, walaupun yang dibuka tab satu worker.
export const PAKSA = "ena-dev-kit.board";

export async function bacaJson(jalur) {
  const isi = await readTextFile(jalur);
  return isi ? JSON.parse(isi) : null;
}

let koordinator = null, semuaWorker = [];
// Semua project yang memasang panel. Yang datanya rusak dilewati, supaya project lain tetap tampil.
export async function bacaSemua() {
  const hasil = [];
  for (const kunci of (await bacaJson(`${rumah()}/proyek.json`)) ?? []) {
    try {
      const papan = await bacaJson(`${rumah()}/${kunci}/papan.json`);
      if (papan) hasil.push({ ...papan, kunci });
    } catch { /* Sedang ditulis, jadi dibaca lagi pada perubahan berikutnya. */ }
  }
  try { koordinator = await bacaJson(`${rumah()}/koordinator.json`); } catch { /* Sedang ditulis. */ }
  semuaWorker = hasil.flatMap((p) => p.worker);
  return hasil;
}

// Memanggil muat sekarang, lalu setiap kali skrip dev-kit menulis data baru.
export function ikuti(cx, muat) {
  cx.spawn(async (cx) => {
    if (checking()) return muat(cx);
    // Tepat setelah panel dipasang ulang, filenya bisa sedang ditulis. Dibaca beberapa kali supaya board tidak tertinggal kosong.
    for (const jeda of [0, 700, 2500]) {
      if (jeda) await cx.sleep(jeda);
      try { await muat(cx); } catch { /* Dicoba lagi. */ }
    }
    for (;;) {
      try { await watchFolder(rumah()); } catch { await cx.sleep(4000); }
      await cx.sleep(120); // Beberapa file ditulis berurutan.
      try { await muat(cx); } catch { /* Dicoba lagi pada perubahan berikutnya. */ }
    }
  });
}

export async function jalankan(p, skrip, arg, cwd = p.pusat) {
  try {
    const r = await exec(p.node, [`${p.skrip}/${skrip}`, ...arg], { cwd, timeout: 180000 });
    return (r.stdout + r.stderr).trim() || (r.code === 0 ? "Selesai." : "Gagal tanpa pesan.");
  } catch (e) {
    return `Gagal: ${e}`;
  }
}

export const namaTab = (w) => `${w.id} ${w.fitur}`;
export const semuaTab = () => spaces().flatMap((s) => s.tabs.map((t) => ({ ...t, ruang: s.id, tampil: s.active && t.active, namaRuang: s.name })));
// Claude yang dibuka pengguna sendiri di folder worker, misalnya untuk setujui 3, dianggap tab worker itu.
export function tabWorker(w, tab = semuaTab()) {
  const milik = tab.find((t) => t.named && t.name === namaTab(w));
  if (milik || !w.folder || w.keadaan === "selesai") return milik ?? null;
  const pane = panes().find((x) => x.cwd === w.folder && x.program?.key === "claude");
  return tab.find((t) => t.id === pane?.tab) ?? null;
}

// Satu koordinator untuk semua project: Claude di folder tempat pengguna terakhir mengetik koordinasi.
const folderKoordinator = (p) => koordinator?.folder ?? p?.pusat;
export function tabKoordinator(p, tab = semuaTab()) {
  const worker = new Set(semuaWorker.map((w) => tabWorker(w, tab)?.id)), folder = folderKoordinator(p);
  const pane = panes().find((x) => x.cwd === folder && x.program?.key === "claude" && !worker.has(x.tab));
  return pane ? tab.find((t) => t.id === pane.tab) ?? null : null;
}

export const pilihan = () => shared(PILIH) ?? null;
export function pilih(p, w = null) {
  const baru = { proyek: p.kunci, worker: w ? namaTab(w) : null };
  const lama = pilihan();
  if (lama?.proyek !== baru.proyek || lama?.worker !== baru.worker) setShared(PILIH, baru);
}

function tampilkan(t) {
  run("space.select", { id: t.ruang });
  run("tab.select", { id: t.id });
}

// Akun Claude ikut ditulis, karena sesi hanya terlihat dari akun yang memulainya.
// Akun bawaan ditulis dengan -u, karena terminal pengguna bisa memakai akun lain.
const argv = (akun, isi) => ["env", ...(akun ? [`CLAUDE_CONFIG_DIR=${akun}`] : ["-u", "CLAUDE_CONFIG_DIR"]), ...isi];

export function bukaKoordinator(p) {
  const ada = tabKoordinator(p), folder = folderKoordinator(p), { akun, claude } = koordinator ?? p;
  if (ada) return tampilkan(ada);
  const ruang = spaces().find((s) => s.folder === folder)?.id;
  if (!ruang) return run("space.new", { name: "Koordinator", folder, tab: "Koordinator", argv: argv(akun, claude) });
  run("tab.new", { name: "Koordinator", space: ruang, folder, argv: argv(akun, claude) });
}

const dibuka = new Map();
// Sesi yang sudah hilang dilanjutkan dulu oleh skrip, lalu nomor sesinya dibaca ulang.
async function sesiTerbaru(p, w) {
  if (w.keadaan !== "jalan") return w;
  const teks = await jalankan(p, "koordinasi.mjs", ["sinkron", w.fitur]);
  if (/^(Gagal|DITOLAK)/.test(teks)) notify({ title: `Sesi ${w.id} belum bisa diperiksa`, body: teks });
  const baru = (await bacaJson(`${rumah()}/${p.kunci}/papan.json`))?.worker.find((x) => namaTab(x) === namaTab(w));
  return baru ?? w;
}

export async function bukaWorker(p, w) {
  setShared(PAKSA, false);
  pilih(p, w);
  const ada = tabWorker(w);
  // Worker yang sudah selesai tidak punya sesi. Rinciannya tampil di board, di samping koordinator.
  if (!w.idLatar) {
    const inti = ada ?? tabKoordinator(p);
    return inti ? tampilkan(inti) : undefined;
  }
  if (ada) {
    // Sesi yang sudah lepas meninggalkan shell kosong, jadi dibuka ulang. Yang baru dibuka diberi waktu menyala.
    const hidup = panes().some((x) => x.tab === ada.id && x.program?.key === "claude");
    if (hidup || Date.now() - (dibuka.get(ada.name) ?? 0) < 10000) return tampilkan(ada);
    if (!panes().filter((x) => x.tab === ada.id).every((x) => x.program?.shell)) return tampilkan(ada);
  }
  dibuka.set(namaTab(w), Date.now());
  const semula = w.keadaan;
  w = await sesiTerbaru(p, w);
  // Worker sudah selesai atau tidak bisa dilanjutkan. Penjelasannya tampil di board.
  if (!w.idLatar || (semula === "jalan" && w.keadaan !== "jalan")) return;
  const ruang = tabKoordinator(p)?.ruang ?? spaces().find((s) => s.active)?.id;
  run("tab.new", { name: namaTab(w), ...(ruang ? { space: ruang } : {}), folder: w.folder ?? p.pusat, argv: argv(w.akun, ["claude", "attach", w.idLatar]) });
  // Yang lama ditutup setelah yang baru ada, karena menutup tab terakhir ikut menutup ruangnya.
  if (ada) run("tab.close", { id: ada.id, confirmed: true });
}

// Setelah worker selesai, tabnya tinggal shell kosong. Tab itu ditutup, kecuali pengguna sedang menjalankan sesuatu di sana.
// Tab terakhir di sebuah ruang dibiarkan, karena menutupnya ikut menutup ruangnya.
const ditutup = new Set();
export function rapikanTab(proyek) {
  const tab = semuaTab();
  for (const p of proyek) for (const w of p.worker.filter((x) => !x.idLatar)) {
    const ada = tabWorker(w, tab), isi = ada ? panes().filter((x) => x.tab === ada.id) : [];
    if (!isi.length || ditutup.has(ada.id) || !isi.every((x) => x.program?.shell) || tab.filter((t) => t.ruang === ada.ruang).length < 2) continue;
    ditutup.add(ada.id); // Daftar tab baru berubah beberapa saat setelah perintahnya dikirim.
    if (ada.tampil) {
      const inti = tabKoordinator(p, tab);
      pilih(p, w);
      if (inti) tampilkan(inti);
    }
    run("tab.close", { id: ada.id, confirmed: true });
  }
}

// Project dan worker yang sedang dilihat. Tab yang tampil menang atas pilihan terakhir.
export function sedangDilihat(proyek) {
  const tab = semuaTab(), tampil = tab.find((t) => t.tampil);
  for (const p of proyek) {
    const w = p.worker.find((x) => tampil && tabWorker(x, tab)?.id === tampil.id);
    if (w) return { p, w };
  }
  // Koordinator tidak terikat ke satu project. Yang tampil project terakhir dipilih, atau yang menunggu pengguna.
  // Worker yang sesinya sudah ditutup tidak punya tab, jadi rinciannya juga tampil di sini.
  const akhir = pilihan();
  const p = proyek.find((x) => x.kunci === akhir?.proyek) ?? proyek.find((x) => x.perlu.length) ?? proyek.find((x) => x.worker.length) ?? proyek[0] ?? null;
  return { p, w: p?.worker.find((x) => namaTab(x) === akhir?.worker && !x.idLatar) ?? null };
}

export const rincianWorker = (p, w) => p.kartu.find((k) => k.fitur === w.fitur && k.id === w.id) ?? { langkah: [], kabar: "" };
export const perluWorker = (p, w) => p.perlu.filter((x) => x.fitur === w.fitur && x.pr === w.id);
