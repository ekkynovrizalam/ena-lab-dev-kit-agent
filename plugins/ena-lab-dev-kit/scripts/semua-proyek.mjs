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
