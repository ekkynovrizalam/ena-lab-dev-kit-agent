// Mengelompokkan kartu papan: satu fitur adalah tugas utama, PR dan temuannya adalah subtugas, diurutkan menurut kepentingannya.
import { sesiMati } from "./sesi-wawancara.mjs";
import { adalahTemuan } from "./temuan.mjs";

export const KELOMPOK = { aktif: "Sedang berjalan", sisa: "Selesai, masih ada temuan", selesai: "Selesai semua" };
const TANPA_FITUR = "-";

// 1 harus selesai dulu, 2 keamanan, 3 kesalahan perilaku, 4 sisanya.
export const TINGKAT = { 1: "wajib", 2: "keamanan", 3: "kebenaran", 4: "lain" };
export function tingkatTemuan({ jenis, sifat }) {
  if (sifat === "wajib") return 1;
  return { keamanan: 2, kebenaran: 3 }[jenis] ?? 4;
}

const URUT_KOLOM = { proses: 0, antre: 1, selesai: 2 };
const urutSub = (a, b) => URUT_KOLOM[a.kolom] - URUT_KOLOM[b.kolom] || (a.tingkat ?? 0) - (b.tingkat ?? 0) || (a.ditemukan ?? "").localeCompare(b.ditemukan ?? "");

// Satu kalimat: apa yang paling masuk akal dikerjakan berikutnya untuk tugas ini.
function langkahBerikut({ perlu, utama, pr, temuan, selesai, wawancara }) {
  if (perlu) return `${perlu.judul}${perlu.pr && perlu.pr !== "Wawancara" ? ` (${perlu.pr})` : ""}`;
  const putus = [utama, ...pr, ...temuan].find((k) => k?.terputus);
  if (putus) return `Lanjutkan ${["Fitur", "Rencana"].includes(putus.id) ? "sesi yang terputus" : `${putus.id}, sesinya terputus`}`;
  const jalan = [...pr, ...temuan].filter((k) => k.kolom === "proses");
  if (jalan.length) return `${jalan[0].id} ${jalan[0].isi}${jalan.length > 1 ? `, dan ${jalan.length - 1} lainnya` : ""}`;
  if (!selesai && !pr.length) return wawancara ? (sesiMati(wawancara) ? "Lanjutkan wawancara, sesinya sudah ditutup" : "Wawancara sedang berjalan") : utama?.kolom === "selesai" ? "Susun urutan PR" : `Minta koordinator: lanjut ${utama?.fitur ?? ""}`.trim();
  const wajib = temuan.find((k) => k.tingkat === 1 && k.kolom === "antre");
  if (wajib) return `Kerjakan ${wajib.id}, wajib sebelum ${wajib.asal === "branch-utama" ? "masuk branch utama" : "lanjut"}`;
  const siap = pr.find((k) => k.kolom === "antre" && k.aksi?.length) ?? pr.find((k) => k.kolom === "antre");
  if (siap) return siap.aksi?.length ? `Kerjakan ${siap.id} ${siap.isi}` : `${siap.id}: ${siap.status}`;
  const keamanan = temuan.filter((k) => k.tingkat === 2 && k.kolom === "antre").length;
  const buka = temuan.filter((k) => k.kolom !== "selesai").length;
  return buka ? `${buka} temuan tersisa${keamanan ? `, ${keamanan} soal keamanan` : ""}` : "Tidak ada yang tersisa";
}

// Tahap tugas utama untuk garis kemajuan: kebutuhan, analisis, rencana, kerjakan, selesai.
function tahapUtama(utama, pr, selesai) {
  if (selesai) return "selesai";
  if (pr.length && (utama?.kolom === "selesai" || pr.some((k) => k.kolom !== "antre"))) return "kerjakan";
  const t = utama?.tahap ?? (utama?.id === "Fitur" ? "kebutuhan" : "rencana");
  return ["bangun", "uji", "review"].includes(t) ? "kerjakan" : t;
}

// Mengembalikan daftar tugas utama. Subtugas hanya ditulis nomornya, karena rinciannya sudah ada di kartu.
export function susunTugas(kartu, { perlu = [], worker = [] } = {}) {
  const peta = new Map();
  for (const k of kartu) peta.set(k.fitur || TANPA_FITUR, [...(peta.get(k.fitur || TANPA_FITUR) ?? []), k]);
  const tugas = [...peta].map(([fitur, isi]) => {
    const induk = isi.filter((k) => ["Fitur", "Rencana"].includes(k.id));
    const utama = induk.find((k) => k.kolom !== "selesai") ?? induk[0] ?? null;
    const temuan = isi.filter((k) => adalahTemuan(k.id)).sort(urutSub);
    const pr = isi.filter((k) => !induk.includes(k) && !temuan.includes(k));
    const selesai = (!utama || utama.kolom === "selesai") && pr.every((k) => k.kolom === "selesai") && (pr.length > 0 || utama?.id !== "Rencana");
    const tanya = perlu.find((x) => x.fitur === fitur) ?? null;
    const berjalan = [...pr, ...temuan].some((k) => k.kolom === "proses");
    const buka = temuan.filter((k) => k.kolom !== "selesai");
    const kelompok = !selesai || berjalan || tanya ? "aktif" : buka.length ? "sisa" : "selesai";
    const wawancara = worker.find((w) => w.wawancara && w.fitur === fitur && w.keadaan !== "selesai");
    const putus = isi.some((k) => k.terputus);
    // Angka kecil tampil lebih dulu: menunggu pengguna, terputus, sedang dikerjakan, lalu yang belum jalan.
    const urutan = kelompok !== "aktif" ? 9 : tanya ? 0 : putus ? 1 : berjalan ? 2 : pr.length ? 3 : wawancara ? 4 : 5;
    return {
      fitur, kelompok, urutan, repo: [...new Set(isi.map((k) => k.repo))], tahap: tahapUtama(utama, pr, selesai), utama: utama?.id ?? null, status: utama?.status ?? "",
      keadaan: tanya ? "perlu" : putus ? "terputus" : berjalan || (wawancara && !sesiMati(wawancara)) ? "jalan" : wawancara ? "ditutup" : selesai ? "selesai" : "antre",
      berikut: langkahBerikut({ perlu: tanya, utama, pr, temuan, selesai, wawancara }),
      pr: pr.map((k) => k.id), prSelesai: pr.filter((k) => k.kolom === "selesai").length,
      temuan: buka.map((k) => k.id), temuanSelesai: temuan.filter((k) => k.kolom === "selesai").map((k) => k.id),
      wajib: buka.filter((k) => k.tingkat === 1).length, keamanan: buka.filter((k) => k.tingkat === 2).length,
    };
  });
  const letak = Object.keys(KELOMPOK);
  return tugas.sort((a, b) => letak.indexOf(a.kelompok) - letak.indexOf(b.kelompok) || a.urutan - b.urutan || b.wajib - a.wajib || b.keamanan - a.keamanan || b.temuan.length - a.temuan.length || a.fitur.localeCompare(b.fitur));
}

// Bentuk teks untuk terminal dan koordinator. Temuan yang banyak diringkas, yang terpenting disebut lebih dulu.
const MAKS_TEMUAN = 5;
export function teksTugas(tugas, kartu, tulisKartu) {
  const cari = (t, id) => kartu.find((k) => k.fitur === t.fitur && k.id === id);
  return Object.entries(KELOMPOK).flatMap(([kunci, judul]) => {
    const isi = tugas.filter((t) => t.kelompok === kunci);
    if (kunci === "selesai") return isi.length ? [`${judul} (${isi.length}): ${isi.map((t) => t.fitur).join(", ")}`] : [];
    return [`${judul} (${isi.length})`, ...isi.flatMap((t) => {
      const sub = [t.utama, ...t.pr].map((id) => cari(t, id)).filter((k) => k && k.kolom !== "selesai");
      const temuan = t.temuan.map((id) => cari(t, id)), lebih = temuan.length - MAKS_TEMUAN;
      return [
        `- ${t.fitur} [${t.repo.join(", ")}]: tahap ${t.tahap}${t.pr.length ? `, ${t.prSelesai} dari ${t.pr.length} PR selesai` : ""}${t.temuan.length ? `, ${t.temuan.length} temuan terbuka (${t.wajib} wajib, ${t.keamanan} keamanan)` : ""}. Berikutnya: ${t.berikut}`,
        ...sub.map((k) => `  ${tulisKartu(k)}`),
        ...temuan.slice(0, lebih > 1 ? MAKS_TEMUAN : undefined).map((k) => `  ${tulisKartu(k)} [${TINGKAT[k.tingkat]}]`),
        ...(lebih > 1 ? [`  dan ${lebih} temuan lain di TEMUAN.md`] : []),
      ];
    })];
  });
}
