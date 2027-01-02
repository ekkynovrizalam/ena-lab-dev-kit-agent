// Satu putaran koordinasi: memeriksa worker yang berjalan, melanjutkan yang mati, dan memulai PR berikutnya.
// Dipanggil saat pengguna mengetik perintah, saat worker selesai, dan saat pengguna menanyakan keadaan ke Om Koor.
import fs from "node:fs";
import path from "node:path";
import { pegangKunci } from "./folder.mjs";
import { folderUntukPr, folderUntukTemuan, kurangFile } from "./folder-kerja.mjs";
import { batasWorker, memakaiTempat, pilihBerikut } from "./giliran.mjs";
import { catatRiwayat, sesiLainDiFolder } from "./kemajuan.mjs";
import { bacaKoordinasi, tambahTanya, ubahKoordinasi } from "./koordinasi-data.mjs";
import { bacaProfil } from "./lib.mjs";
import { segarkanPapan } from "./papan.mjs";
import { daftarSesi, hentikanPekerja, lanjutkanPekerja, mulaiPekerja, pakaiLingkungan } from "./pekerja.mjs";
import { asalFitur } from "./proyek.mjs";
import { adalahTemuan, daftarRepo, semuaTemuan } from "./temuan.mjs";
import { bacaUrutan, berkasPr, statusUrutan } from "./urutan.mjs";

const MAKS_COBA = 3;
const SUDAH_MATI = ["stopped", "failed", "done"];
const TUNTAS = ["selesai", "siap-manusia"];

const catat = (pusat, fitur, id, isi) => ubahKoordinasi(pusat, fitur, (d) => {
  d.pr[id] = { ...d.pr[id], ...isi };
});

function siapkanFolder(letak, fitur, p, folderLama) {
  const buka = pegangKunci(letak, "urutan");
  try {
    return folderLama && fs.existsSync(folderLama) ? folderLama : p.temuan ? folderUntukTemuan(letak, fitur, p.temuan) : folderUntukPr(letak, fitur, p);
  } finally {
    buka();
  }
}

function mulai(pusat, fitur, p, letak, folderLama) {
  const kabar = [];
  try {
    const folder = siapkanFolder(letak, fitur, p, folderLama);
    // File pribadi seperti .env tidak pernah disalin dev-kit. Worker menunggu sampai pengguna menyalinnya.
    const salin = kurangFile(folder);
    catat(pusat, fitur, p.id, { repo: p.repo, isi: p.isi, folder, keadaan: salin.length ? "menunggu-file" : "jalan", salin, sebab: null });
    if (salin.length) return `${p.id}: folder ${folder} sudah siap, tetapi file pribadinya belum ada. Salin di terminal, lalu ketik /ena-lab-dev-kit:koordinasi ${fitur}\n${salin.join("\n")}`;
    const w = mulaiPekerja(folder, fitur, p.id, bacaProfil(folder) ?? bacaProfil(letak));
    catat(pusat, fitur, p.id, { ...w, coba: 1, mulai: new Date().toISOString() });
    catatRiwayat(letak, { fitur, pr: p.id, teks: "Worker mulai bekerja" });
    kabar.push(`${p.id} ${p.isi}: worker mulai bekerja di ${folder}`);
  } catch (e) {
    catat(pusat, fitur, p.id, { repo: p.repo, isi: p.isi, keadaan: "gagal-mulai", sebab: e.stderr || e.message });
    kabar.push(`${p.id} ${p.isi}: worker belum bisa dimulai. ${e.stderr || e.message}`);
  }
  return kabar.join("\n");
}

// Dipanggil sambil memegang kunci "putar", supaya satu worker tidak dilanjutkan dua kali.
// dari: keadaan yang dilihat pemanggil. Bila sementara itu worker sudah melapor, ia tidak dilanjutkan dan hasilnya null.
export function lanjutkan(pusat, fitur, id, dari = null) {
  const tugas = ubahKoordinasi(pusat, fitur, (d) => {
    const t = d.pr[id];
    if (TUNTAS.includes(t.keadaan) || (dari && t.keadaan !== dari)) return null;
    // Ditulis sebelum sesinya dibuka. Bila ditulis sesudahnya, laporan selesai yang datang cepat tertimpa.
    d.pr[id] = { ...t, keadaan: "jalan", sebab: null };
    return t;
  });
  if (!tugas) return null;
  pakaiLingkungan(bacaKoordinasi(pusat)[fitur].lingkungan);
  try {
    const w = lanjutkanPekerja(tugas, fitur, id, bacaProfil(tugas.folder));
    catat(pusat, fitur, id, { ...w, sesi: w.sesi ?? tugas.sesi });
    return `${id}: worker melanjutkan pekerjaannya.`;
  } catch (e) {
    catat(pusat, fitur, id, { keadaan: "gagal-mulai", sebab: e.message });
    return `${id}: worker belum bisa dilanjutkan. ${e.message}`;
  }
}

// ulangi: pengguna sendiri mengetik perintahnya, jadi yang gagal dimulai dicoba lagi.
export function putar(pusat, fitur, { ulangi = false } = {}) {
  const buka = pegangKunci(pusat, "putar");
  try {
    return satuPutaran(pusat, fitur, ulangi);
  } finally {
    buka();
    segarkanPapan(pusat, fitur);
  }
}

// PR dan temuan fitur ini, dengan letak repo-nya. Temuan bisa dikerjakan walaupun fiturnya belum punya rencana.
function pekerjaan(pusat, fitur, d) {
  const profil = bacaProfil(pusat);
  const asal = asalFitur(pusat, fitur);
  const s = asal && bacaUrutan(asal, fitur)?.length ? statusUrutan(asal, bacaProfil(asal), fitur) : null;
  const dipilih = [...(d.pilih ?? []), ...Object.keys(d.pr)].filter(adalahTemuan);
  const temuan = dipilih.length ? semuaTemuan(pusat, profil).daftar.filter((t) => dipilih.includes(t.id)).map((t) => ({ id: t.id, repo: t.repo, isi: t.judul, temuan: t, status: t.beres ? "digabung" : "siap", tungguGabung: [] })) : [];
  const jalur = new Map([...daftarRepo(pusat, profil).jalur, ...(s?.jalur ?? [])]);
  return { jalur, pr: [...temuan, ...(s?.pr ?? [])], berkas: s ? berkasPr(asal, fitur) : new Map() };
}

function satuPutaran(pusat, fitur, ulangi) {
  if (!bacaKoordinasi(pusat)[fitur]?.aktif) return [];
  pakaiLingkungan(bacaKoordinasi(pusat)[fitur].lingkungan);
  const s = pekerjaan(pusat, fitur, bacaKoordinasi(pusat)[fitur]);
  const sesi = daftarSesi();
  const kabar = [];
  for (const [repo, letak] of s.jalur) {
    const milik = s.pr.filter((p) => p.repo === repo);
    if (!milik.length) continue;
    const tugas = () => Object.entries(bacaKoordinasi(pusat)[fitur].pr).filter(([, t]) => t.repo === repo);
    for (const [id] of tugas()) {
      // Dibaca lagi untuk setiap worker, karena melanjutkan worker sebelumnya bisa memakan beberapa detik.
      let t = bacaKoordinasi(pusat)[fitur].pr[id];
      // Bagiannya sudah digabung dan sesinya sudah berhenti, tetapi masih tercatat jalan. Cukup dibetulkan, tidak dilanjutkan.
      if (t.keadaan === "jalan" && sesi && t.idLatar && SUDAH_MATI.includes(sesi.find((x) => x.id === t.idLatar)?.state ?? "stopped") && milik.find((p) => p.id === id)?.status === "digabung") {
        catat(pusat, fitur, id, { keadaan: "selesai", perluDilihat: null, izin: null, selesai: t.selesai ?? new Date().toISOString() });
        t = bacaKoordinasi(pusat)[fitur].pr[id];
      }
      // Pertanyaannya sudah dijawab, tetapi worker belum sempat dilanjutkan.
      if (t.keadaan === "bertanya" && !bacaKoordinasi(pusat)[fitur].tanya.some((q) => q.pr === id && !q.jawaban)) kabar.push(lanjutkan(pusat, fitur, id, t.keadaan));
      // Sesi yang sudah selesai ditutup, supaya foldernya bisa dipakai PR berikutnya.
      if (TUNTAS.includes(t.keadaan) && t.idLatar && !t.ditutup && !sesiLainDiFolder(t.folder, null)) {
        hentikanPekerja(t);
        catat(pusat, fitur, id, { ditutup: true });
      }
      // PR yang harus digabung lebih dulu sudah masuk, jadi worker tinggal mengulang langkah terakhirnya.
      if (t.keadaan === "menunggu-gabung" && !milik.find((p) => p.id === id)?.tungguGabung.length) kabar.push(lanjutkan(pusat, fitur, id, t.keadaan));
      if (t.keadaan === "jalan" && sesi && t.idLatar) {
        const kini = sesi.find((x) => x.id === t.idLatar);
        catat(pusat, fitur, id, { sesi: kini?.sessionId ?? t.sesi, perluDilihat: kini?.state === "blocked" ? kini.waitingFor ?? "menunggu masukan" : null, ...(kini?.state === "blocked" ? {} : { izin: null }) });
        if (kini && !SUDAH_MATI.includes(kini.state)) continue;
        if ((t.coba ?? 1) < MAKS_COBA) {
          catat(pusat, fitur, id, { coba: (t.coba ?? 1) + 1 });
          kabar.push(lanjutkan(pusat, fitur, id, t.keadaan));
        } else {
          tambahTanya(pusat, fitur, {
            pr: id, jenis: "gagal", isi: `Worker ${id} berhenti ${MAKS_COBA} kali tanpa menyelesaikan pekerjaannya.`,
            pilihan: ["Coba lagi dari catatan terakhir", "Saya kerjakan sendiri di folder itu"], boleh: [1], saran: 1,
          });
          kabar.push(`${id}: worker berhenti berulang kali, jadi menunggu keputusanmu.`);
        }
      }
      if (["gagal-mulai", "menunggu-file"].includes(t.keadaan) && (ulangi || (t.salin?.length && !kurangFile(t.folder).length))) {
        const p = milik.find((x) => x.id === id);
        kabar.push(t.idLatar ? lanjutkan(pusat, fitur, id) : mulai(pusat, fitur, p, letak, t.folder));
      }
    }
    // Bawaannya satu worker per repo, supaya port, database lokal, dan file tidak diperebutkan. Batasnya diatur di profil repo itu.
    const batas = batasWorker(bacaProfil(letak));
    for (;;) {
      const { pilih = [], semua } = bacaKoordinasi(pusat)[fitur];
      const aktif = tugas().filter(([, t]) => memakaiTempat(t));
      // Yang disebut pengguna didahulukan. PR lain hanya diambil bila pengguna menyalakan mode untuk seluruh fitur.
      // PR yang sudah dimulai sendiri oleh pengguna hanya diteruskan bila nomornya disebut.
      const siap = milik.filter((p) => (p.status === "siap" || (p.status === "dikerjakan" && pilih.includes(p.id))) && !p.akhir && !tugas().some(([id]) => id === p.id));
      const berikut = pilihBerikut({ fitur, siap, aktif, batas, berkas: s.berkas, pilih, semua });
      if (!berikut) break;
      let folder = null;
      if (aktif.length) {
        // Worker tambahan yang belum mendapat folder cukup menunggu. Ia dicoba lagi di putaran berikutnya.
        try {
          folder = siapkanFolder(letak, fitur, berikut);
        } catch (e) {
          if (ulangi) kabar.push(`${berikut.id} menunggu giliran, karena foldernya belum bisa disiapkan. ${e.stderr || e.message}`);
          break;
        }
      }
      kabar.push(mulai(pusat, fitur, berikut, letak, folder));
    }
  }
  return kabar.filter(Boolean);
}
