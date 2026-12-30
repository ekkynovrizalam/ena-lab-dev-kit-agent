// Mengubah isi papan menjadi satu halaman HTML yang memuat ulang dirinya sendiri.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MENIT_TANPA_KABAR, TANDA_LANGKAH, jam, terputus } from "./kemajuan.mjs";
import { KOLOM } from "./papan.mjs";

const HALAMAN = path.join(path.dirname(fileURLToPath(import.meta.url)), "halaman");
const DETIK_MUAT_ULANG = 10;
const MAKS_RIWAYAT = 20;
const KOSONG = { antre: "Tidak ada yang menunggu.", proses: "Tidak ada yang sedang dikerjakan.", selesai: "Belum ada yang selesai." };
const aman = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const NAMA_LANGKAH = { antre: "antre", diproses: "sedang dikerjakan", selesai: "selesai" };
const lanjutkan = (k) => `Buka Claude di ${k.sesi.folder ? `folder ${k.sesi.folder}` : `repo ${k.repo}`}, lalu ketik /ena-lab-dev-kit:${k.sesi.tahap} ${k.fitur}`;

function kartuHtml(k) {
  const langkah = k.kolom === "proses" && k.langkah.length
    ? `<ol class="langkah">${k.langkah.map((l) => `<li data-status="${l.status}"><span aria-hidden="true">${TANDA_LANGKAH[l.status]}</span> ${aman(l.nama)}<span class="baca"> (${NAMA_LANGKAH[l.status]})</span></li>`).join("")}</ol>` : "";
  // Sesi yang masih bekerja diperiksa lagi di browser, karena crash tidak sempat memperbarui halaman ini.
  const pantau = k.sesi?.keadaan === "bekerja" && !k.terputus ? ` data-terakhir="${aman(k.sesi.terakhir)}" data-lanjut="${aman(lanjutkan(k))}"` : "";
  const file = k.terputus && k.sesi.file ? `<p class="redup">File terakhir: <code>${aman(k.sesi.file)}</code></p>` : "";
  return `<li class="kartu"${k.terputus ? ' data-terputus="ya"' : ""}${pantau}>
<h3>${k.id === "Fitur" ? aman(k.fitur) : `${aman(k.id)}${k.isi ? ` ${aman(k.isi)}` : ""}`}</h3>
<p class="redup">${aman(k.fitur)} · ${aman(k.repo)}</p>
<p>${aman(k.status)}</p>${langkah}
${k.kabar ? `<p class="kabar">${aman(k.kabar)}</p>` : ""}${file}${k.terputus ? `<p>${aman(lanjutkan(k))}</p>` : ""}</li>`;
}

export function halamanPapan({ inti, kartu, riwayat }) {
  const kolom = Object.entries(KOLOM).map(([kunci, judul]) => {
    const isi = kartu.filter((k) => k.kolom === kunci).sort((a, b) => Number(b.terputus) - Number(a.terputus));
    return `<section><h2>${judul} <span>${isi.length}</span></h2><ul>${isi.map(kartuHtml).join("") || `<li class="redup">${KOSONG[kunci]}</li>`}</ul></section>`;
  }).join("");
  const baris = riwayat.slice(0, MAKS_RIWAYAT).map((r) => `<tr><td>${aman(jam(r.pada))}</td><td>${aman(r.repo)}</td><td>${aman([r.fitur, r.pr === "-" ? "" : r.pr].filter(Boolean).join(" "))}</td><td>${aman(r.teks)}</td></tr>`).join("");
  const putus = kartu.filter((k) => terputus(k.sesi) && k.terputus).length;
  const bagian = {
    INTI: aman(inti), DETIK: DETIK_MUAT_ULANG, MENIT: MENIT_TANPA_KABAR, WAKTU: aman(jam(new Date())), KOLOM: kolom,
    PUTUS: putus ? `<p id="putus" role="status">${putus} pekerjaan terputus. Lihat kolom Diproses.</p>` : '<p id="putus" role="status" hidden></p>',
    RIWAYAT: baris || '<tr><td colspan="4">Belum ada riwayat.</td></tr>',
    GAYA: ["halaman.css", "papan.css"].map((f) => fs.readFileSync(path.join(HALAMAN, f), "utf8")).join("\n"),
  };
  return fs.readFileSync(path.join(HALAMAN, "papan.html"), "utf8").replace(/\{\{([A-Z]+)\}\}/g, (_, k) => bagian[k]);
}
