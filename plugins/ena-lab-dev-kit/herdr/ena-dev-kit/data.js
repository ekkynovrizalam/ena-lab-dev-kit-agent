// Membaca data yang ditulis skrip dev-kit, dan membuka sesi Claude sebagai tab Herdr.
import { appHome, checking, closeOverlay, exec, notify, panes, props, readTextFile, run, setShared, shared, spaces, watchFolder } from "herdr";

export const rumah = () => `${appHome()}/ena-dev-kit`;
const PILIH = "ena-dev-kit.pilih";
// Bernilai true bila board semua worker harus tampil, walaupun yang dibuka tab satu worker.
export const PAKSA = "ena-dev-kit.board";

export async function bacaJson(jalur) {
  const isi = await readTextFile(jalur);
  return isi ? JSON.parse(isi) : null;
}

let koordinator = null;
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
  // Sesi wawancara dibuka di folder utama repo, yang juga bisa memuat koordinator atau wawancara lain.
  if (milik || w.wawancara || !w.folder || w.keadaan === "selesai") return milik ?? null;
  const inti = paneKoordinator()?.terminal;
  const pane = panes().find((x) => x.cwd === w.folder && x.program?.key === "claude" && x.terminal !== inti);
  return tab.find((t) => t.id === pane?.tab) ?? null;
}

// "Koordinator" adalah nama tab sebelum versi 0.27.0.
export const NAMA_KOORDINATOR = "Om Koor";
// Satu koordinator untuk semua project: terminal tempat pengguna terakhir mengetik koordinasi.
// Claude lain di folder yang sama tidak bisa membuat worker, jadi tidak diberi nama itu.
const folderKoordinator = (p) => koordinator?.folder ?? p?.pusat;
// Nomor terminal berganti setelah Herdr atau Claude dibuka ulang. Tab bernama Om Koor di folder yang sama tetap dikenali.
function paneKoordinator() {
  const claude = panes().filter((x) => x.program?.key === "claude");
  const tepat = koordinator?.terminal && claude.find((x) => x.terminal === koordinator.terminal);
  if (tepat) return tepat;
  const bernama = semuaTab().filter((t) => t.named && [NAMA_KOORDINATOR, "Koordinator"].includes(t.name)).map((t) => t.id);
  return claude.find((x) => bernama.includes(x.tab) && x.cwd === koordinator?.folder) ?? null;
}
export function tabKoordinator(tab = semuaTab()) {
  const pane = paneKoordinator();
  return pane ? tab.find((t) => t.id === pane.tab) ?? null : null;
}

export const pilihan = () => shared(PILIH) ?? null;
// tab: terminal yang menemani rinciannya. Begitu pengguna pindah ke terminal lain, rincian itu tidak ikut.
export function pilih(p, w = null, tab = semuaTab().find((t) => t.tampil)?.id ?? null) {
  const baru = { proyek: p.kunci, worker: w ? namaTab(w) : null, tab };
  const lama = pilihan();
  if (lama?.proyek !== baru.proyek || lama?.worker !== baru.worker || lama?.tab !== baru.tab) setShared(PILIH, baru);
}

// Membuka sebuah terminal dari daftar berarti selesai melihat rincian worker yang tidak punya sesi.
export function lepasWorker() {
  const lama = pilihan();
  if (lama?.worker) setShared(PILIH, { ...lama, worker: null });
}

// Halaman besar menutupi jendela, jadi ditutup begitu tab yang diminta dibuka.
function tutupHalaman(nomor = props()?.overlay) {
  if (nomor) closeOverlay(nomor);
}

function tampilkan(t) {
  tutupHalaman();
  run("space.select", { id: t.ruang });
  run("tab.select", { id: t.id });
}

// Akun Claude ikut ditulis, karena sesi hanya terlihat dari akun yang memulainya.
// Akun bawaan ditulis dengan -u, karena terminal pengguna bisa memakai akun lain.
const argv = (akun, isi) => ["env", ...(akun ? [`CLAUDE_CONFIG_DIR=${akun}`] : ["-u", "CLAUDE_CONFIG_DIR"]), ...isi];

// Tab baru muncul beberapa saat setelah diminta. Klik berikutnya di jeda itu ditahan, supaya tidak terbuka dua kali.
// Dicatat bersama, karena daftar di kiri dan board di kanan sama-sama bisa membukanya.
const BUKA = "ena-dev-kit.dibuka";
const baruDibuka = (nama) => (shared(BUKA)?.[nama] ?? 0) > Date.now();
function tandaiBuka(nama, lama) {
  const berlaku = Object.entries(shared(BUKA) ?? {}).filter(([, t]) => t > Date.now());
  setShared(BUKA, { ...Object.fromEntries(berlaku), [nama]: Date.now() + lama });
}

// Membuka Claude di tab baru. isi: perintah pertama yang langsung dijalankan, karena pengguna sendiri yang menekan tombolnya.
function claudeBaru(p, nama, folder, ruang, isi = null) {
  if (baruDibuka(nama)) return;
  tandaiBuka(nama, 10000);
  tutupHalaman();
  const { akun, claude } = koordinator ?? p, perintah = argv(akun, [...claude, ...(isi ? [isi] : [])]);
  if (ruang) return run("tab.new", { name: nama, space: ruang, folder, argv: perintah });
  run("space.new", { name: nama, folder, tab: nama, argv: perintah });
}

export function bukaKoordinator(p) {
  lepasWorker();
  const ada = tabKoordinator(), folder = folderKoordinator(p);
  if (ada) return tampilkan(ada);
  claudeBaru(p, NAMA_KOORDINATOR, folder, spaces().find((s) => s.folder === folder)?.id, "/ena-lab-dev-kit:koordinasi");
}

// Claude yang sudah terbuka di folder pekerjaan itu ditampilkan. Bila belum ada, dibuka di sana.
export function bukaPekerjaan(p, k, judul, isi = null) {
  const inti = paneKoordinator()?.terminal;
  const pane = k.buka ? panes().find((x) => x.cwd === k.buka && x.program?.key === "claude" && x.terminal !== inti) : null;
  const ada = pane && semuaTab().find((t) => t.id === pane.tab);
  if (ada) return tampilkan(ada);
  claudeBaru(p, k.id === "Fitur" ? judul : `${k.id} ${k.fitur}`, k.buka ?? k.letak, spaces().find((s) => s.active)?.id, isi);
}

// Claude untuk satu PR GitHub. Untuk memperbaiki, foldernya disiapkan skrip dulu di branch PR itu.
export function bukaPr(p, x, perbaiki, layar, cx) {
  const halaman = props()?.overlay, nama = `${perbaiki ? "Perbaiki" : "Periksa"} PR ${x.nomor} ${x.repo}`, ada = semuaTab().find((t) => t.named && t.name === nama);
  if (ada) return tampilkan(ada);
  const buka = (folder) => claudeBaru(p, nama, folder, spaces().find((s) => s.active)?.id, `/ena-lab-dev-kit:pr ${x.nomor}${perbaiki ? " perbaiki" : ""}`);
  if (!perbaiki) return buka(x.letak);
  if (layar.sibuk) return;
  layar.sibuk = true; layar.kabar = "Menyiapkan folder…";
  cx.notify();
  cx.spawn(async (cx) => {
    const teks = await jalankan(p, "aksi-pr.mjs", ["siapkan", x.repo, String(x.nomor)]), folder = teks.match(/^FOLDER: (.+)$/m)?.[1];
    layar.sibuk = false; layar.kabar = folder ? teks.replace(/\n?FOLDER: .+/, "") || null : teks;
    if (folder) {
      buka(folder);
      tutupHalaman(halaman);
    }
    cx.notify();
  });
}

// Pekerjaan yang branch-nya terbuka di folder terminal ini, walaupun tidak dipegang worker.
export function pekerjaanFolder(proyek, folder) {
  if (!folder) return null;
  return proyek.flatMap((p) => p.kartu).find((k) => k.kolom === "proses" && k.buka && k.id !== "Fitur" && k.id !== "Rencana" && (folder === k.buka || folder.startsWith(`${k.buka}/`))) ?? null;
}

// Sesi yang sudah hilang dilanjutkan dulu oleh skrip, lalu nomor sesinya dibaca ulang.
async function sesiTerbaru(p, w) {
  if (w.keadaan !== "jalan" && !w.wawancara) return w;
  const teks = w.wawancara ? await jalankan(p, "wawancara.mjs", ["--panel", w.fitur]) : await jalankan(p, "koordinasi.mjs", ["sinkron", w.fitur]);
  if (/^(Gagal|DITOLAK)/.test(teks)) notify({ title: `Sesi ${w.id} belum bisa diperiksa`, body: teks });
  const baru = (await bacaJson(`${rumah()}/${p.kunci}/papan.json`))?.worker.find((x) => namaTab(x) === namaTab(w));
  return baru ?? w;
}

// Wawancara yang sesinya ditutup atau mati, tetapi belum selesai.
export const bisaDilanjutkan = (w) => Boolean(w.wawancara) && ["ditutup", "terputus"].includes(w.keadaan);

// Tab sesi yang dibatalkan ditutup, kecuali pengguna menjalankan hal lain di sana atau itu tab terakhir di ruangnya.
export function tutupTab(w) {
  const tab = semuaTab(), ada = tabWorker(w, tab), isi = ada ? panes().filter((x) => x.tab === ada.id) : [];
  if (!isi.length || !isi.every((x) => x.program?.shell || x.program?.key === "claude") || tab.filter((t) => t.ruang === ada.ruang).length < 2) return;
  run("tab.close", { id: ada.id, confirmed: true });
}

// lanjut: pengguna menekan Lanjutkan. Mengklik barisnya saja tidak menghidupkan sesi yang sudah ditutup.
export async function bukaWorker(p, w, { lanjut = false } = {}) {
  setShared(PAKSA, false);
  pilih(p, w);
  const ada = tabWorker(w);
  // Worker yang sudah selesai dan wawancara yang ditutup tidak punya sesi. Hanya rinciannya yang dibuka di kanan. Terminal di tengah tidak diganti,
  // supaya percakapan koordinator tidak tampak seperti isi worker itu.
  if (!w.idLatar && !lanjut) {
    if (ada) return tampilkan(ada);
    tutupHalaman();
    run("layout.select", { stack: "panel-body", child: "board" });
    return run("layout.show", { id: "panel" });
  }
  const nama = namaTab(w);
  if (!ada && baruDibuka(nama)) return;
  if (ada) {
    // Sesi yang sudah lepas meninggalkan shell kosong, jadi dibuka ulang. Yang baru dibuka diberi waktu menyala.
    const hidup = panes().some((x) => x.tab === ada.id && x.program?.key === "claude");
    if (hidup || baruDibuka(nama)) return tampilkan(ada);
    if (!panes().filter((x) => x.tab === ada.id).every((x) => x.program?.shell)) return tampilkan(ada);
  }
  tandaiBuka(nama, 60000); // Memeriksa sesinya bisa lama.
  const semula = w.keadaan;
  try { w = await sesiTerbaru(p, w); } finally { tandaiBuka(nama, 10000); }
  // Worker sudah selesai atau tidak bisa dilanjutkan. Penjelasannya tampil di board.
  if (!w.idLatar || (semula === "jalan" && w.keadaan !== "jalan")) return;
  const ruang = tabKoordinator()?.ruang ?? spaces().find((s) => s.active)?.id;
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
      const inti = tabKoordinator(tab);
      pilih(p, w, inti?.id);
      if (inti) tampilkan(inti);
    }
    run("tab.close", { id: ada.id, confirmed: true });
  }
}

// Project dan worker yang sedang dilihat. Tab yang tampil menang atas pilihan terakhir.
// sesi: terminal di tengah memang milik worker itu. Bila false, hanya rinciannya yang tampil di kanan.
export function sedangDilihat(proyek) {
  const tab = semuaTab(), tampil = tab.find((t) => t.tampil);
  for (const p of proyek) {
    const w = p.worker.find((x) => tampil && tabWorker(x, tab)?.id === tampil.id);
    if (w) return { p, w, sesi: true };
  }
  // Koordinator tidak terikat ke satu project. Yang tampil project terakhir dipilih, atau yang menunggu pengguna.
  // Worker yang sesinya sudah ditutup tidak punya tab, jadi rinciannya juga tampil di sini.
  const akhir = pilihan();
  const p = proyek.find((x) => x.kunci === akhir?.proyek) ?? proyek.find((x) => x.perlu.length) ?? proyek.find((x) => x.worker.length) ?? proyek[0] ?? null;
  // Di terminal lain, worker yang terakhir dipilih tidak ikut tampil, supaya judul dan board tidak membicarakan pekerjaan yang berbeda.
  const cocok = !tampil || tampil.id === akhir?.tab;
  return { p, w: (cocok && p?.worker.find((x) => namaTab(x) === akhir?.worker && !x.idLatar)) || null, sesi: false };
}

export const rincianWorker = (p, w) => p.kartu.find((k) => k.fitur === w.fitur && k.id === w.id) ?? { langkah: [], kabar: "" };
export const perluWorker = (p, w) => p.perlu.filter((x) => x.fitur === w.fitur && x.pr === w.id);
