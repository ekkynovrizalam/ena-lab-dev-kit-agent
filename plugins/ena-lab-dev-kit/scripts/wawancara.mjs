// Sesi wawancara untuk kebutuhan, analisis, dan rencana, terpisah dari koordinator supaya tidak tercampur kabar worker.
//   node wawancara.mjs [project] <fitur> [--tahap <tahap>] [--repo <nama repo>] [--arahan "<yang sudah disampaikan pengguna>"]
//       dijalankan koordinator: membuka sesinya di folder khusus fitur itu, atau menyebutkan yang sudah terbuka
//   node wawancara.mjs --lapor <fitur> --isi "<hasilnya>" [--syarat "<syarat mulai>"]...
//       dijalankan di sesi pewawancara setelah gerbang 2: laporannya dibaca Om Koor, dan syaratnya menahan penyerahan ke worker
//   node wawancara.mjs --batal [project] <fitur>
//       menutup sesinya dan mengeluarkannya dari daftar. Dokumen, folder, branch, dan percakapannya tidak dihapus
//   node wawancara.mjs --baca <fitur> [--tahap <tahap>]
//       dijalankan di sesi pewawancara: petunjuk tahap yang harus dikerjakan
// --repo hanya untuk fitur baru yang mengubah satu repo saja. Tanpa itu, fitur baru ditulis di project inti. --panel dipakai panel Herdr.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { folderWawancara, pegangKunci } from "./folder.mjs";
import { folderUntukWawancara } from "./folder-wawancara.mjs";
import { lingkunganPanel } from "./herdr.mjs";
import { lapor } from "./lapor-wawancara.mjs";
import { TANPA_PR, bacaKemajuan, catatRiwayat, sesiTerakhir, tulisSesi, ubahKemajuan } from "./kemajuan.mjs";
import { pusatKoordinasi } from "./koordinasi-data.mjs";
import { FOLDER_FITUR, Tolak, akarRepo, bacaProfil, fileBerisi, jalankan, periksaNamaFitur, statusGerbang, wajibProfil } from "./lib.mjs";
import { segarkanPapan, susunPapan } from "./papan.mjs";
import { bukaWawancara, daftarSesi, hentikanPekerja, lingkunganKini, pakaiLingkungan } from "./pekerja.mjs";
import { ambilTerbaru, branchSekarang, catatanGagalAmbil } from "./pr-aktif.mjs";
import { asalFitur, cocokProyek, daftarProyek, folderIniProyek, jalurRepo, kenalkanProyek, semuaProyek } from "./proyek.mjs";
import { awalanAkun } from "./ringkas-koordinasi.mjs";
import { ID_WAWANCARA, bacaWawancara, catatWawancara, daftarWawancara, sesiMati, wawancaraSefolder } from "./sesi-wawancara.mjs";
import { adaFitur } from "./sumber.mjs";
import { tulisPapan } from "./tulis-papan.mjs";

const SKRIP = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN = path.join(SKRIP, "..");
const TAHAP = ["kebutuhan", "analisis", "rencana"];
const MAKS_HOOK = 8000; // Keluaran hook yang lebih panjang dipotong Claude Code.
const MATI = ["stopped", "failed"];

function urai(arg) {
  const kata = [];
  const opsi = { baca: false, batal: false, lapor: false, syarat: [], panel: false, hook: false };
  for (let i = 0; i < arg.length; i++) {
    if (!arg[i].startsWith("--")) kata.push(arg[i]);
    else if (["--baca", "--batal", "--lapor", "--panel", "--hook"].includes(arg[i])) opsi[arg[i].slice(2)] = true;
    else if (arg[i] === "--syarat" && arg[i + 1]) opsi.syarat.push(arg[++i]);
    else if (["--tahap", "--repo", "--arahan", "--isi"].includes(arg[i]) && arg[i + 1]) opsi[arg[i].slice(2)] = arg[++i];
    else throw new Tolak(`Isian "${arg[i]}" tidak dikenal. Yang boleh: --tahap, --repo, dan --arahan.`);
  }
  if (kata.length < 1 || kata.length > 2) throw new Tolak("Sebutkan projectnya bila perlu, lalu nama fiturnya.");
  if (opsi.tahap && !TAHAP.includes(opsi.tahap)) throw new Tolak(`Tahapnya salah satu dari: ${TAHAP.join(", ")}.`);
  return { fitur: periksaNamaFitur(kata.at(-1)), namaProyek: kata.length === 2 ? kata[0] : null, ...opsi };
}

// Folder tempat dokumennya ditulis. Fitur yang sudah ada selalu dilanjutkan di tempatnya.
function cariFolder({ fitur, namaProyek, repo, panel }) {
  const sini = folderIniProyek(process.cwd());
  const disini = sini && kenalkanProyek(sini).pusat;
  const calon = namaProyek ? cocokProyek(namaProyek) : semuaProyek();
  if (!calon.length) throw new Tolak(`Project ${namaProyek ?? ""} belum dikenal. Yang ada:\n${daftarProyek()}`);
  // Fitur baru belum punya dokumen, jadi foldernya dibaca dari catatan sesinya.
  // Yang sudah selesai dicari ulang, karena folder lamanya bisa sudah dipakai fitur lain.
  const tercatat = calon.filter((p) => {
    const w = bacaWawancara(p.pusat)[fitur];
    return fs.existsSync(w?.folder ?? "") && (panel || !w.selesai);
  });
  const sesiAda = tercatat.length === 1 ? tercatat[0] : tercatat.find((p) => p.pusat === disini);
  if (sesiAda) return { proyek: sesiAda, tetap: true, akar: bacaWawancara(sesiAda.pusat)[fitur].folder };
  const punya = calon.filter((p) => [...jalurRepo(p).values()].some((j) => adaFitur(j, fitur)));
  const pilihan = punya.length ? punya : calon;
  const p = pilihan.length === 1 ? pilihan[0] : pilihan.find((x) => x.pusat === disini);
  if (!p) throw new Tolak(`Sebutkan projectnya, karena ada beberapa: ${pilihan.map((x) => x.nama).join(", ")}.`);
  const jalur = jalurRepo(p);
  // Dokumen di branch yang sedang tidak dibuka tetap ditemukan, lalu dibukakan foldernya.
  if (punya.length) return { proyek: p, akar: asalFitur(p.pusat, fitur) ?? [...jalur.values()].find((j) => adaFitur(j, fitur)) };
  if (repo && !jalur.has(repo)) throw new Tolak(`Repo ${repo} tidak ada di ${p.nama}. Pilihannya: ${[...jalur.keys()].join(", ")}`);
  return { proyek: p, akar: repo ? jalur.get(repo) : p.pusat };
}

const belumLengkap = (file) => !fileBerisi(file) || fs.readFileSync(file, "utf8").includes("[PERLU DIJAWAB");

function tentukanTahap(akar, fitur, diminta) {
  const dok = (n) => path.join(akar, FOLDER_FITUR, fitur, n);
  const [g1, g2] = [1, 2].map((g) => statusGerbang(akar, fitur, g).ok);
  const tahap = diminta ?? (g1 ? "rencana" : belumLengkap(dok("kebutuhan.md")) || (!fileBerisi(dok("analisis.md")) && bacaKemajuan(akar)[fitur]?.[TANPA_PR]?.tahap !== "analisis") ? "kebutuhan" : "analisis");
  if (!diminta && g1 && g2) throw new Tolak(`Kebutuhan dan rencana ${fitur} sudah disetujui, jadi tidak perlu wawancara lagi. Serahkan PR-nya ke worker dari sesi koordinator. Bila pengguna ingin mengubah kebutuhannya, ulangi dengan --tahap kebutuhan.`);
  if (tahap === "analisis" && !fileBerisi(dok("kebutuhan.md"))) throw new Tolak("kebutuhan.md belum ada. Selesaikan kebutuhannya dulu.");
  if (tahap === "rencana" && !g1) throw new Tolak(`Gerbang 1 belum disetujui. Minta pengguna mengetik /ena-lab-dev-kit:setujui 1 ${fitur} di sesi ini setelah membaca dokumennya.`);
  return tahap;
}

// Petunjuknya sama dengan perintah tahap itu bila diketik sendiri.
function petunjuk(tahap, fitur) {
  const folder = path.join(PLUGIN, "skills", tahap);
  const isi = fs.readFileSync(path.join(folder, "SKILL.md"), "utf8").replace(/\r\n/g, "\n").replace(/^---\n[\s\S]*?\n---\n/, "")
    .replaceAll("$ARGUMENTS", fitur).replaceAll("${CLAUDE_PLUGIN_ROOT}", path.resolve(PLUGIN)).replaceAll("<nama-fitur>", fitur);
  const lain = fs.readdirSync(folder).filter((f) => f !== "SKILL.md").map((f) => `\n=== ${f} ===\n${fs.readFileSync(path.join(folder, f), "utf8")}`);
  return [isi, ...lain].join("\n");
}

// Dibaca Claude di sesi pewawancara, di repo fiturnya sendiri.
function baca({ fitur, tahap: diminta, hook }) {
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  const r = spawnSync(process.execPath, [path.join(SKRIP, "cek-sumber.mjs"), diminta ?? "kebutuhan", fitur], { cwd: akar, encoding: "utf8" });
  if (r.status !== 0) throw new Tolak(`${r.stdout}${r.stderr}`.trim().replace(/^DITOLAK: /, ""));
  const tahap = tentukanTahap(akar, fitur, diminta);
  const dokumen = path.join(akar, FOLDER_FITUR, fitur);
  const { arahan } = bacaWawancara(pusatKoordinasi(akar, profil))[fitur] ?? {};
  ubahKemajuan(akar, fitur, TANPA_PR, () => ({ tahap }));
  segarkanPapan(akar, fitur);
  const lanjut = {
    kebutuhan: `Setelah kebutuhannya disepakati, langsung lanjutkan ke analisis: node "${fileURLToPath(import.meta.url)}" --baca ${fitur} --tahap analisis. Pengguna tidak perlu mengetik apa pun.`,
    analisis: `Setelah selesai, minta pengguna membaca dokumennya, lalu mengetik /ena-lab-dev-kit:setujui 1 ${fitur} di sesi ini. Begitu berhasil, langsung lanjutkan: node "${fileURLToPath(import.meta.url)}" --baca ${fitur} --tahap rencana`,
    rencana: `Setelah selesai, minta pengguna mengetik /ena-lab-dev-kit:setujui 2 ${fitur} di sesi ini. Begitu berhasil, laporkan sendiri ke Om Koor dengan perintah LAPOR KE OM KOOR dari hasil skripnya, lalu beri tahu pengguna isinya. Jangan meminta pengguna membawa pesan ke Om Koor, dan jangan mengirim pesan ke sesi lain. Jangan menyuruhnya mengetik bangun.`,
  }[tahap];
  const teks = petunjuk(tahap, fitur);
  console.log([
    `SESI WAWANCARA: ${fitur}, tahap ${tahap}`,
    `Repo: ${profil.nama}, branch ${branchSekarang(akar) ?? "(tidak di branch)"}. Jangan pindah branch. ${folderWawancara(akar).some((f) => f.fitur === fitur && f.branch === branchSekarang(akar)) ? "Folder dan branch ini khusus untuk fitur ini." : "Branch fitur dibuat skrip saat gerbang 1 disetujui."}`,
    `Dokumen yang sudah ada: ${fs.existsSync(dokumen) ? fs.readdirSync(dokumen).filter((f) => !f.startsWith(".")).join(", ") : "belum ada"}`,
    ...(arahan ? [`YANG SUDAH DISAMPAIKAN PENGGUNA KE KOORDINATOR:\n${arahan}`] : []),
    r.stdout.trim(),
    "",
    "ATURAN SESI INI, menang atas bagian \"Selesai\" di petunjuk di bawah:",
    "- Lanjutkan draf yang ada, jangan ditulis ulang dari awal, dan jangan menanyakan lagi yang sudah terjawab di sana.",
    `- ${lanjut}`,
    "",
    ...(hook && teks.length > MAKS_HOOK ? [`Petunjuk tahap ini panjang, jadi baca dulu dengan: node "${fileURLToPath(import.meta.url)}" --baca ${fitur} --tahap ${tahap}`] : [`=== PETUNJUK TAHAP ${tahap.toUpperCase()} ===`, teks]),
  ].join("\n"));
}

// Membuka sesinya, atau menyebutkan yang sudah terbuka. Yang mati dilanjutkan dari percakapan lamanya.
async function buka(minta) {
  const { fitur } = minta;
  const { proyek: { pusat, nama }, akar: asal, tetap } = cariFolder(minta);
  const gagal = tetap ? "" : catatanGagalAmbil(await ambilTerbaru(new Map([[bacaProfil(asal).nama, asal]])));
  const lepas = pegangKunci(pusat, "buka-wawancara");
  try {
    const lama = bacaWawancara(pusat)[fitur];
    // Sesi hanya terlihat dari akun Claude yang memulainya.
    if (lama) pakaiLingkungan(lama.lingkungan);
    else if (minta.panel) pakaiLingkungan(lingkunganPanel());
    const kini = lama && daftarWawancara(pusat).find((w) => w.fitur === fitur);
    const sesi = lama ? daftarSesi() : null;
    const milik = sesi?.find((s) => s.id === lama.idLatar);
    const hidup = kini && !sesiMati(kini) && (!sesi || (milik && !MATI.includes(milik.state)));
    const profil = bacaProfil(asal);
    let akar = asal, kabar = null;
    if (!hidup || (kini.keadaan === "selesai" && !minta.panel)) {
      if (!tetap && fs.existsSync(path.join(asal, FOLDER_FITUR, fitur))) tentukanTahap(asal, fitur, minta.tahap);
      if (!tetap) ({ jalur: akar, kabar } = folderUntukWawancara(asal, profil, fitur));
      tentukanTahap(akar, fitur, minta.tahap);
      // Percakapan hanya bisa dilanjutkan dari folder tempat ia dimulai.
      const baru = bukaWawancara(akar, fitur, minta.tahap, profil, lama && { ...lama, sesi: lama.folder === akar ? lama.sesi : null });
      catatWawancara(pusat, fitur, { ...baru, sesi: baru.sesi ?? lama?.sesi ?? null, folder: akar, repo: profil.nama, mulai: new Date().toISOString(), selesai: null, dibatalkan: null, cabang: tetap ? lama?.cabang : undefined, lingkungan: lingkunganKini(), ...(minta.arahan ? { arahan: minta.arahan } : {}) });
      catatRiwayat(akar, { fitur, pr: TANPA_PR, teks: lama ? "Sesi wawancara dilanjutkan" : "Sesi wawancara dibuka" });
    } else if (milik?.sessionId && milik.sessionId !== lama.sesi) catatWawancara(pusat, fitur, { sesi: milik.sessionId });
    const w = bacaWawancara(pusat)[fitur];
    tulisPapan(susunPapan(pusat, bacaProfil(pusat)));
    const sefolder = wawancaraSefolder(pusat, fitur, akar);
    const sendiri = folderWawancara(akar).some((f) => f.fitur === fitur && f.branch === branchSekarang(akar));
    console.log([
      `SESI WAWANCARA ${hidup ? "SUDAH TERBUKA" : lama ? "DILANJUTKAN" : "DIBUKA"}: ${fitur} (${nama})`,
      `Repo ${w.repo}, folder ${akar}, branch ${branchSekarang(akar) ?? "-"}${sendiri ? ". Folder ini khusus untuk fitur ini" : ""}`,
      ...[gagal, kabar].filter(Boolean),
      "Cara membukanya:",
      `- di Herdr: klik "${ID_WAWANCARA} ${fitur}" di daftar kiri`,
      `- di terminal lain: ${awalanAkun(w)}claude attach ${w.idLatar}`,
      ...(sefolder.length ? [`SATU FOLDER dengan wawancara ${sefolder.join(", ")}. Setujui satu fitur sampai gerbang 2 sebelum menyetujui gerbang 1 fitur lain.`] : []),
      ...(hidup && minta.arahan ? ["PERHATIKAN: sesinya sudah terbuka, jadi --arahan tidak dikirim. Minta pengguna menyampaikannya di sesi itu."] : []),
    ].join("\n"));
  } finally {
    lepas();
  }
}

// Bisa dibatalkan kapan saja, karena tidak ada yang dihapus.
function batal({ fitur, namaProyek }) {
  const calon = (namaProyek ? cocokProyek(namaProyek) : semuaProyek()).filter((p) => daftarWawancara(p.pusat).some((w) => w.fitur === fitur));
  if (!calon.length) throw new Tolak(`Tidak ada wawancara ${fitur} yang berjalan${namaProyek ? ` di ${namaProyek}` : ""}.`);
  if (calon.length > 1) throw new Tolak(`Sebutkan projectnya, karena ada beberapa: ${calon.map((x) => x.nama).join(", ")}.`);
  const { pusat, nama } = calon[0], lepas = pegangKunci(pusat, "buka-wawancara");
  try {
    const w = daftarWawancara(pusat).find((x) => x.fitur === fitur);
    if (!w || w.keadaan === "selesai") throw new Tolak(`Rencana ${fitur} sudah disetujui, jadi wawancaranya sudah selesai dan tidak perlu dibatalkan.`);
    pakaiLingkungan(w.lingkungan);
    hentikanPekerja(w);
    if (!sesiMati(w) && daftarSesi()?.some((s) => s.id === w.idLatar && s.pid)) throw new Tolak(`Sesi ${w.idLatar} belum bisa ditutup, jadi wawancaranya belum dibatalkan. Ketik /stop di sesi itu, lalu ulangi.`);
    // Ditutup dengan sengaja, jadi papan tidak menyebutnya terputus.
    const s = sesiTerakhir(w.folder).get(`${fitur} ${TANPA_PR}`);
    if (s && s.terakhir >= w.mulai) tulisSesi(w.folder, s.id, { ...s, keadaan: "ditutup" });
    catatWawancara(pusat, fitur, { dibatalkan: new Date().toISOString() });
    catatRiwayat(w.folder, { fitur, pr: TANPA_PR, teks: "Wawancara dibatalkan" });
    tulisPapan(susunPapan(pusat, bacaProfil(pusat)));
    console.log(`WAWANCARA DIBATALKAN: ${fitur} (${nama})\nSesinya ditutup dan tidak tampil lagi di daftar. Dokumennya tetap ada di ${w.folder}, branch ${branchSekarang(w.folder) ?? "-"}.\nUntuk melanjutkannya nanti, minta Om Koor: lanjut ${fitur}`);
  } finally {
    lepas();
  }
}

jalankan(() => {
  const minta = urai(process.argv.slice(2));
  return minta.baca ? baca(minta) : minta.lapor ? lapor(minta) : minta.batal ? batal(minta) : buka(minta);
});
