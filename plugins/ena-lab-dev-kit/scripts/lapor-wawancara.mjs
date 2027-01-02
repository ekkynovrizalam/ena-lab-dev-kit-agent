// Laporan pewawancara ke Om Koor setelah rencananya disetujui, supaya pengguna tidak perlu membawa pesannya sendiri.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TANPA_PR, catatRiwayat } from "./kemajuan.mjs";
import { pusatKoordinasi } from "./koordinasi-data.mjs";
import { Tolak, akarRepo, statusGerbang, wajibProfil } from "./lib.mjs";
import { segarkanPapan } from "./papan.mjs";
import { bacaWawancara, catatWawancara } from "./sesi-wawancara.mjs";

const SKRIP = path.join(path.dirname(fileURLToPath(import.meta.url)), "wawancara.mjs");
const rapikan = (t) => t.replace(/\s+/g, " ").trim();

export const caraLapor = (fitur) => `LAPOR KE OM KOOR SEKARANG, sebelum menjawab pengguna:
node "${SKRIP}" --lapor ${fitur} --isi "<satu atau dua kalimat hasilnya>" --syarat "<syarat mulai>"
--syarat hanya untuk syarat sebelum kode ditulis yang tidak ada di tabel urutan PR, misalnya fitur lain harus sudah rilis atau angka lama harus dicatat dulu. Ulangi --syarat untuk setiap syarat, dan hilangkan bila tidak ada. Tulis tanpa tanda kutip ganda, backtick, dan tanda dolar.`;

export function lapor({ fitur, isi, syarat }) {
  const akar = akarRepo(), pusat = pusatKoordinasi(akar, wajibProfil(akar));
  if (!bacaWawancara(pusat)[fitur]) throw new Tolak(`Wawancara ${fitur} tidak tercatat, jadi tidak ada yang dilaporkan.`);
  const belum = [1, 2].map((g) => statusGerbang(akar, fitur, g)).find((s) => !s.ok);
  if (belum) throw new Tolak(`${belum.alasan} Laporan dikirim setelah rencananya disetujui.`);
  if (!isi?.trim()) throw new Tolak("Isi --isi dengan hasil wawancaranya dalam satu atau dua kalimat.");
  const daftar = syarat.map(rapikan).filter(Boolean);
  catatWawancara(pusat, fitur, { laporan: rapikan(isi), syarat: daftar, syaratTerpenuhi: null });
  catatRiwayat(akar, { fitur, pr: TANPA_PR, jenis: "selesai", teks: `Dilaporkan ke Om Koor: ${rapikan(isi)}${daftar.length ? ` Syarat mulai: ${daftar.join("; ")}` : ""}` });
  segarkanPapan(akar, fitur);
  console.log(`TERLAPOR: ${fitur}${daftar.length ? `, dengan ${daftar.length} syarat mulai yang menahan penyerahannya` : ""}. Sampaikan isinya ke pengguna dalam dua atau tiga kalimat. Jangan memintanya menyampaikan apa pun ke Om Koor, dan jangan mengirim pesan ke sesi lain.`);
}
