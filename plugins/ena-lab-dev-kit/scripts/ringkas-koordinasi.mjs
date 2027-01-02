// Ringkasan mode koordinasi untuk papan, terminal, dan panel Herdr.
import path from "node:path";
import { dasarKerja } from "./dasar-kerja.mjs";
import { kutip } from "./folder.mjs";
import { ID_WAWANCARA, daftarWawancara, sesiMati, syaratTerbuka } from "./sesi-wawancara.mjs";
import { JENIS_TANYA, bacaKoordinasi, tanyaTerbuka } from "./koordinasi-data.mjs";

const TULISAN = {
  jalan: "bekerja", bertanya: "menunggu jawabanmu", selesai: "selesai dan sudah digabung", "siap-manusia": "selesai, menunggu kamu",
  "menunggu-gabung": "selesai, menunggu PR lain digabung", "gagal-mulai": "belum bisa dimulai", "menunggu-file": "menunggu file pribadi disalin",
};

const STATUS_WAWANCARA = { menyiapkan: "Claude sedang menyiapkan", menunggu: "menunggu jawabanmu", ditutup: "belum selesai, sesinya ditutup. Minta Om Koor melanjutkannya", terputus: "terputus, minta Om Koor melanjutkannya", selesai: "rencana sudah disetujui, siap diserahkan ke worker" };

// Sesi worker hanya terlihat dari akun Claude yang memulainya.
// Akun bawaan juga ditulis bila terminal pengguna memakai akun lain. Dibaca di awal, karena putaran menggantinya.
const AKUN_TERMINAL = process.env.CLAUDE_CONFIG_DIR;
export const awalanAkun = (d) => (d.lingkungan?.CLAUDE_CONFIG_DIR ? `CLAUDE_CONFIG_DIR=${kutip(d.lingkungan.CLAUDE_CONFIG_DIR)} ` : AKUN_TERMINAL ? "env -u CLAUDE_CONFIG_DIR " : "");

// Hanya fitur yang modenya menyala. perlu berisi hal yang menunggu tindakan pengguna, yang paling penting lebih dulu.
export function ringkasKoordinasi(pusat) {
  const worker = [];
  const perlu = [];
  for (const [fitur, d] of Object.entries(bacaKoordinasi(pusat)).filter(([, x]) => x.aktif)) {
    for (const t of tanyaTerbuka(d)) {
      perlu.push({ fitur, pr: t.pr, nomor: t.nomor, judul: JENIS_TANYA[t.jenis], isi: t.isi, pilihan: t.pilihan, saran: t.saran, perintah: `/ena-lab-dev-kit:jawab ${t.nomor} <nomor pilihan atau jawabanmu>` });
    }
    for (const [id, t] of Object.entries(d.pr)) {
      const dilihat = t.keadaan === "jalan" && t.perluDilihat;
      // Permintaan awalnya hanya ditampilkan di panel Herdr. Arahannya bisa memuat rincian celah, jadi tidak ditulis ke riwayat atau halaman papan.
      const minta = { disebut: (d.pilih ?? []).includes(id), oleh: d.oleh ?? null, arahan: d.arahan?.[id] ?? null, dasar: dasarKerja(fitur, id, t.folder) };
      worker.push({ fitur, id, repo: t.repo, isi: t.isi, keadaan: t.keadaan, dilihat: Boolean(dilihat), status: dilihat ? `berhenti di sesinya: ${t.perluDilihat}` : TULISAN[t.keadaan] ?? t.keadaan, folder: t.folder, mulai: t.mulai, pada: t.selesai ?? t.mulai, idLatar: t.ditutup ? null : t.idLatar, laporan: t.laporan, minta, akun: d.lingkungan?.CLAUDE_CONFIG_DIR ?? null, lihat: t.idLatar && !t.ditutup ? `${awalanAkun(d)}claude attach ${t.idLatar}` : null });
      if (dilihat) perlu.push({ fitur, pr: id, judul: "Worker menunggu di sesinya", sesi: true, isi: t.izin ? `${id} meminta izin menjalankan ${t.izin}` : `${id} meminta izin atau masukan: ${t.perluDilihat}.`, perintah: `${awalanAkun(d)}claude attach ${t.idLatar}` });
      if (t.keadaan === "menunggu-file") perlu.push({ fitur, pr: id, judul: "Salin file pribadi", isi: `Dev-kit tidak menyalin file seperti .env. Setelah disalin, ketik /ena-lab-dev-kit:koordinasi ${fitur}`, perintah: t.salin.join("\n"), ulangi: "Sudah saya salin" });
      if (t.keadaan === "gagal-mulai") perlu.push({ fitur, pr: id, judul: "Worker belum bisa dimulai", isi: t.sebab, perintah: `/ena-lab-dev-kit:koordinasi ${fitur}`, ulangi: "Coba lagi" });
      if (t.keadaan === "siap-manusia" && t.gabung) perlu.push({ fitur, pr: id, judul: "Gabungkan perbaikannya", isi: `${t.laporan} Foldernya ${path.basename(t.folder)}.`, perintah: t.gabung });
      else if (t.keadaan === "siap-manusia") perlu.push({ fitur, pr: id, judul: "Menunggu gerbang 3", isi: `Buka Claude di folder ${path.basename(t.folder)}, baca perubahannya, lalu setujui.${t.tautanPr ? ` PR-nya sudah dibuat: ${t.tautanPr}` : ""}`, perintah: `/ena-lab-dev-kit:setujui 3 ${fitur}` });
    }
  }
  // Wawancara yang selesai masih ditampilkan sehari, supaya koordinator sempat menawarkan langkah berikutnya.
  for (const w of daftarWawancara(pusat).filter((x) => !x.selesai || Date.now() - Date.parse(x.selesai) < 86400000)) {
    const syarat = syaratTerbuka(pusat, w.fitur);
    // Sesi yang mati tidak bisa menerima jawaban, jadi tidak dihitung sebagai hal yang perlu dijawab dan tidak diberi perintah attach.
    const mati = sesiMati(w), lihat = w.keadaan === "selesai" || mati ? null : `${awalanAkun(w)}claude attach ${w.idLatar}`;
    worker.push({ fitur: w.fitur, id: ID_WAWANCARA, wawancara: true, repo: w.repo, isi: `Tahap ${w.tahap}`, tahap: w.tahap, keadaan: w.keadaan, dilihat: false, status: syarat.length ? `rencana sudah disetujui, tetapi belum boleh dimulai sebelum: ${syarat.join("; ")}` : STATUS_WAWANCARA[w.keadaan], syarat, laporan: w.laporan ?? null, folder: w.folder, mulai: w.mulai, pada: w.pada, idLatar: mati ? null : w.idLatar, minta: { disebut: true, oleh: null, arahan: w.arahan ?? null }, akun: w.lingkungan?.CLAUDE_CONFIG_DIR ?? null, lihat });
    if (w.keadaan === "menunggu") perlu.push({ fitur: w.fitur, pr: ID_WAWANCARA, wawancara: true, sesi: true, judul: "Wawancara menunggu jawabanmu", isi: `Tahap ${w.tahap} untuk ${w.fitur}. Jawab di sesinya.`, perintah: lihat });
  }
  return { worker, perlu };
}

export function teksKoordinasi({ worker, perlu }) {
  if (!worker.length && !perlu.length) return "";
  return [
    `Perlu kamu jawab (${perlu.length})`,
    ...perlu.map((p) => [`- ${p.nomor ? `${p.nomor} ` : ""}${p.judul}, ${p.fitur} ${p.pr}: ${p.isi}`, ...(p.pilihan ?? []).map((x, i) => `  ${i + 1}. ${x}${p.saran === i + 1 ? " (disarankan)" : ""}`), `  ${p.perintah.replace(/\n/g, "\n  ")}`].join("\n")),
    `Worker (${worker.length})`,
    ...worker.map((w) => `- ${w.id} (${w.repo}) ${w.isi}: ${w.status}${w.lihat && (w.wawancara || w.keadaan === "jalan") ? `, lihat dengan: ${w.lihat}` : ""}`),
  ].join("\n");
}
