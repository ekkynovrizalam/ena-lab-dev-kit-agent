// Satu putaran koordinasi: memeriksa worker yang berjalan, melanjutkan yang mati, dan memulai PR berikutnya.
// Dipanggil saat pengguna mengetik perintah, saat worker selesai, dan oleh pemantau di sesi koordinator.
import fs from "node:fs";
import path from "node:path";
import { folderUtama, kutip, pegangKunci } from "./folder.mjs";
import { filePribadi, folderUntukPr, folderUntukTemuan } from "./folder-kerja.mjs";
import { catatRiwayat, sesiLainDiFolder } from "./kemajuan.mjs";
import { bacaKoordinasi, tambahTanya, ubahKoordinasi } from "./koordinasi-data.mjs";
import { bacaProfil } from "./lib.mjs";
import { segarkanPapan } from "./papan.mjs";
import { daftarSesi, hentikanPekerja, lanjutkanPekerja, mulaiPekerja, pakaiLingkungan } from "./pekerja.mjs";
import { asalFitur } from "./proyek.mjs";
import { adalahTemuan, daftarRepo, semuaTemuan } from "./temuan.mjs";
import { bacaUrutan, statusUrutan } from "./urutan.mjs";

const MAKS_COBA = 3;
const SUDAH_MATI = ["stopped", "failed", "done"];

const catat = (pusat, fitur, id, isi) => ubahKoordinasi(pusat, fitur, (d) => {
  d.pr[id] = { ...d.pr[id], ...isi };
});

// File pribadi seperti .env tidak pernah disalin dev-kit. Worker menunggu sampai pengguna menyalinnya.
function kurangFile(folder) {
  const utama = folderUtama(folder);
  return utama === folder ? [] : filePribadi(utama).filter((f) => !fs.existsSync(path.join(folder, f))).map((f) => {
    const tujuan = path.join(folder, f);
    return `${fs.existsSync(path.dirname(tujuan)) ? "" : `mkdir -p ${kutip(path.dirname(tujuan))} && `}cp ${kutip(path.join(utama, f))} ${kutip(tujuan)}`;
  });
}

function mulai(pusat, fitur, p, letak, folderLama) {
  const kabar = [];
  try {
    const buka = pegangKunci(letak, "urutan");
    const folder = folderLama && fs.existsSync(folderLama) ? folderLama : p.temuan ? folderUntukTemuan(letak, fitur, p.temuan) : folderUntukPr(letak, fitur, p);
    buka();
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

export function lanjutkan(pusat, fitur, id) {
  const { pr: { [id]: tugas }, lingkungan } = bacaKoordinasi(pusat)[fitur];
  pakaiLingkungan(lingkungan);
  try {
    const w = lanjutkanPekerja(tugas, fitur, id, bacaProfil(tugas.folder));
    catat(pusat, fitur, id, { ...w, sesi: w.sesi ?? tugas.sesi, keadaan: "jalan", sebab: null });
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
  return { jalur, pr: [...temuan, ...(s?.pr ?? [])] };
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
    for (const [id, t] of tugas()) {
      // Pertanyaannya sudah dijawab, tetapi worker belum sempat dilanjutkan.
      if (t.keadaan === "bertanya" && !bacaKoordinasi(pusat)[fitur].tanya.some((q) => q.pr === id && !q.jawaban)) kabar.push(lanjutkan(pusat, fitur, id));
      // Sesi yang sudah selesai ditutup, supaya foldernya bisa dipakai PR berikutnya.
      if (["selesai", "siap-manusia"].includes(t.keadaan) && t.idLatar && !t.ditutup && !sesiLainDiFolder(t.folder, null)) {
        hentikanPekerja(t);
        catat(pusat, fitur, id, { ditutup: true });
      }
      // PR yang harus digabung lebih dulu sudah masuk, jadi worker tinggal mengulang langkah terakhirnya.
      if (t.keadaan === "menunggu-gabung" && !milik.find((p) => p.id === id)?.tungguGabung.length) kabar.push(lanjutkan(pusat, fitur, id));
      if (t.keadaan === "jalan" && sesi && t.idLatar) {
        const kini = sesi.find((x) => x.id === t.idLatar);
        catat(pusat, fitur, id, { sesi: kini?.sessionId ?? t.sesi, perluDilihat: kini?.state === "blocked" ? kini.waitingFor ?? "menunggu masukan" : null, ...(kini?.state === "blocked" ? {} : { izin: null }) });
        if (kini && !SUDAH_MATI.includes(kini.state)) continue;
        if ((t.coba ?? 1) < MAKS_COBA) {
          catat(pusat, fitur, id, { coba: (t.coba ?? 1) + 1 });
          kabar.push(lanjutkan(pusat, fitur, id));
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
    // Satu worker per repo, supaya port, database lokal, dan file tidak diperebutkan.
    // Worker yang baru melapor masih menulis ringkasannya. Putaran berikutnya dipicu saat ia berhenti.
    if (tugas().some(([, t]) => ["selesai", "siap-manusia"].includes(t.keadaan) && !t.ditutup && t.idLatar)) continue;
    if (tugas().some(([, t]) => ["jalan", "bertanya", "gagal-mulai", "menunggu-file"].includes(t.keadaan))) continue;
    // Yang disebut pengguna didahulukan. PR lain hanya diambil bila pengguna menyalakan mode untuk seluruh fitur.
    const { pilih = [], semua } = bacaKoordinasi(pusat)[fitur];
    // PR yang sudah dimulai sendiri oleh pengguna hanya diteruskan bila nomornya disebut.
    const siap = milik.filter((p) => (p.status === "siap" || (p.status === "dikerjakan" && pilih.includes(p.id))) && !p.akhir && !tugas().some(([id]) => id === p.id));
    const berikut = siap.find((p) => pilih.includes(p.id)) ?? (semua === false ? null : siap.find((p) => !p.temuan));
    if (berikut) kabar.push(mulai(pusat, fitur, berikut, letak));
  }
  return kabar;
}
