// Keadaan semua project yang dikenal, untuk koordinator yang tidak terikat ke satu folder.
import { bacaKoordinasi } from "./koordinasi-data.mjs";
import { bacaProfil } from "./lib.mjs";
import { papanTeks, repoPantauan, susunPapan } from "./papan.mjs";
import { daftarProyek, semuaProyek } from "./proyek.mjs";
import { daftarWawancara } from "./sesi-wawancara.mjs";
import { ringkasKoordinasi, teksKoordinasi } from "./ringkas-koordinasi.mjs";

const fiturAktif = (pusat) => Object.entries(bacaKoordinasi(pusat)).filter(([, d]) => d.aktif).map(([f]) => f);
export const adaYangAktif = () => semuaProyek().some((p) => fiturAktif(p.pusat).length || daftarWawancara(p.pusat).some((w) => w.keadaan !== "selesai"));
export const semuaAktif = () => semuaProyek().flatMap((p) => fiturAktif(p.pusat).map((fitur) => ({ ...p, fitur })));

function satu(p) {
  const { kartu } = susunPapan(p.pusat, bacaProfil(p.pusat));
  const buka = kartu.filter((k) => k.kolom !== "selesai" && k.id !== "Rencana");
  const fitur = [...new Set(buka.map((k) => k.fitur))];
  const repo = [...repoPantauan(p.pusat, bacaProfil(p.pusat)).jalur].map(([n, j]) => `${n} di ${j}`).join(", ");
  return [
    `## ${p.nama}`, `Repo: ${repo}`,
    `Belum selesai: ${fitur.map((f) => `${f} (${buka.filter((k) => k.fitur === f).map((k) => k.id).join(", ")})`).join("; ") || "tidak ada"}`,
    teksKoordinasi(ringkasKoordinasi(p.pusat)) || "Worker: tidak ada yang berjalan",
  ].join("\n");
}

export const teksSemua = () => semuaProyek().map(satu).join("\n\n") || daftarProyek();
export const teksProyek = (p) => `## ${p.nama}\n${papanTeks(susunPapan(p.pusat, bacaProfil(p.pusat)))}`;
export const tandaSemua = () => semuaProyek().map((p) => ({ nama: p.nama, ...ringkasKoordinasi(p.pusat) }));

// Yang dikabarkan hanya hal yang perlu diketahui pengguna, bukan setiap langkah worker.
// Giliran menjawab di wawancara tidak dikabarkan, karena pengguna sedang berada di sesi itu. Yang dikabarkan hanya selesai atau terputus.
const BERJALAN = ["jalan", "menyiapkan", "menunggu"];
function kabarSatu({ nama, worker, perlu }) {
  return [
    ...perlu.filter((p) => !p.wawancara).map((p) => ({ nama, perlu: p, kunci: JSON.stringify([nama, p.fitur, p.pr, p.nomor, p.judul]) })),
    ...worker.filter((w) => !BERJALAN.includes(w.keadaan)).map((w) => ({ nama, worker: w, kunci: JSON.stringify([nama, w.fitur, w.id, w.keadaan]) })),
  ];
}
export const semuaKabar = () => tandaSemua().flatMap(kabarSatu);
export const kunciKabar = (kabar) => kabar.map((k) => k.kunci).sort();

// Hanya yang belum pernah dikabarkan, ditambah daftar pendek worker yang masih berjalan.
export function teksKabarBaru(lama) {
  const baru = semuaKabar().filter((k) => !lama.includes(k.kunci));
  const bagian = [...new Set(baru.map((k) => k.nama))].map((nama) => {
    const milik = baru.filter((k) => k.nama === nama);
    return `## ${nama}\n${teksKoordinasi({ perlu: milik.flatMap((k) => k.perlu ?? []), worker: milik.flatMap((k) => k.worker ?? []) })}`;
  });
  const jalan = tandaSemua().flatMap(({ nama, worker }) => worker.filter((w) => BERJALAN.includes(w.keadaan)).map((w) => `- ${w.id}, ${w.fitur} (${nama}): ${w.status}`));
  return ["YANG BARU", bagian.join("\n\n") || "Ada pertanyaan atau hambatan yang sudah terjawab. Tidak ada hal baru.", `Masih berjalan (${jalan.length})`, ...jalan].join("\n");
}
