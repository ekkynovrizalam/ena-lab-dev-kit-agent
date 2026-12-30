// Menentukan seberapa dalam sebuah PR diuji dan direview. Fitur yang dipecah baru berguna setelah lengkap,
// jadi setiap bagian diperiksa ringan, dan pemeriksaan penuhnya sekali untuk gabungannya.
import fs from "node:fs";
import path from "node:path";
import { pakaiKumpul } from "./alur.mjs";
import { FOLDER_FITUR, FOLDER_PR } from "./lib.mjs";

const FILE = "hasil-uji.md";
// Yang belum dicentang manusia, dari daftar "- [ ]" di sebuah hasil uji.
export function belumDicoba(file) {
  if (!fs.existsSync(file)) return [];
  return [...fs.readFileSync(file, "utf8").matchAll(/^[ \t]*[-*] \[ \][ \t]*(\S.*?)\s*$/gm)].map((m) => m[1]);
}

// Hal yang ditunda dari bagian lain, supaya tidak hilang sebelum uji penuh.
function titipan(akar, fitur, hasil) {
  const folder = path.join(akar, FOLDER_FITUR, fitur);
  const pr = path.join(folder, FOLDER_PR);
  const letak = ["", ...(fs.existsSync(pr) ? fs.readdirSync(pr).map((d) => `${FOLDER_PR}/${d}/`) : [])].filter((l) => l !== hasil);
  return letak.flatMap((l) => belumDicoba(path.join(folder, l, FILE)).map((t) => `- ${l ? path.basename(l).toUpperCase() : "PR sebelumnya"}: ${t}`));
}

// hasil: letak hasil uji PR ini di folder fitur. milikSendiri: PR di repo ini beserta statusnya.
export function jenisUji(akar, fitur, id, milikSendiri, hasil) {
  const pr = milikSendiri.find((p) => p.id === id);
  if (!pr) return "JENIS PEMERIKSAAN: PENUH.";
  const sisa = milikSendiri.filter((p) => p.id !== id && !p.akhir && p.status !== "digabung");
  const daftarSisa = sisa.length ? `\nBagian lain yang belum selesai, jadi isinya adalah sisa pekerjaan dan bukan celah:\n${sisa.map((p) => `- ${p.id} ${p.isi}${p.kriteria ? ` (${p.kriteria})` : ""}`).join("\n")}` : "";
  const tunda = titipan(akar, fitur, hasil);
  const daftarTunda = tunda.length ? `\nDITUNDA DARI BAGIAN SEBELUMNYA dan belum dicentang:\n${tunda.join("\n")}` : "";
  if (pr.akhir) return `JENIS PEMERIKSAAN: PENUH. ${id} adalah gabungan semua bagian.${daftarTunda}`;
  if (pakaiKumpul(akar, fitur)) return `JENIS PEMERIKSAAN: RINGAN. ${id} hanya satu bagian. Pemeriksaan penuhnya sekali, di PR akhir setelah semua bagian digabung.${daftarSisa}`;
  if (sisa.length) return `JENIS PEMERIKSAAN: TENTUKAN DARI RENCANA. PR di fitur ini digabung langsung ke branch utama. RINGAN hanya bila rencana.md menulis bahwa ${id} harus dirilis bersama PR lain yang belum selesai. Selain itu PENUH.${daftarSisa}${daftarTunda}`;
  return `JENIS PEMERIKSAAN: PENUH.${milikSendiri.length > 1 ? ` ${id} adalah bagian terakhir di repo ini.` : ""}${daftarTunda}`;
}
