// Mengubah isi papan menjadi satu halaman HTML yang memuat ulang dirinya sendiri.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MENIT_TANPA_KABAR, TANDA_LANGKAH, jam, terputus } from "./kemajuan.mjs";
import { KOLOM_PR } from "./pr-github.mjs";
import { KELOMPOK, TINGKAT } from "./tugas.mjs";

const HALAMAN = path.join(path.dirname(fileURLToPath(import.meta.url)), "halaman");
const DETIK_MUAT_ULANG = 10;
const MAKS_RIWAYAT = 20;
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
<h3>${k.id === "Fitur" ? "Tahap perencanaan" : `${aman(k.id)}${k.isi ? ` ${aman(k.isi)}` : ""}`}${k.tingkat && k.tingkat < 4 && k.kolom !== "selesai" ? ` <span class="tingkat" data-tingkat="${k.tingkat}">${TINGKAT[k.tingkat]}</span>` : ""}</h3>
<p class="redup">${aman(k.repo)}</p>
<p>${aman(k.status)}</p>${langkah}
${k.kabar ? `<p class="kabar">${aman(k.kabar)}</p>` : ""}${file}${k.terputus ? `<p>${aman(lanjutkan(k))}</p>` : ""}</li>`;
}

// Hal yang menunggu pengguna di mode koordinasi, beserta worker yang sedang berjalan.
function koordinasiHtml({ perlu, worker }) {
  if (!perlu.length && !worker.length) return "";
  const item = perlu.map((p) => `<li class="kartu"><h3>${p.nomor ? `${aman(p.nomor)} ` : ""}${aman(p.judul)}</h3><p class="redup">${aman(p.fitur)} · ${aman(p.pr)}</p><p>${aman(p.isi)}</p>${p.pilihan ? `<ol>${p.pilihan.map((x, i) => `<li>${aman(x)}${p.saran === i + 1 ? " <span class=\"redup\">(disarankan)</span>" : ""}</li>`).join("")}</ol>` : ""}<p><code>${aman(p.perintah).replace(/\n/g, "<br>")}</code></p></li>`).join("");
  const selesai = worker.filter((w) => w.keadaan === "selesai").length;
  const baris = worker.filter((w) => w.keadaan !== "selesai").map((w) => `<tr><td>${aman(w.id)}</td><td>${aman(w.repo)}</td><td>${aman(w.isi)}</td><td>${aman(w.status)}</td></tr>`).join("");
  return `<section id="perlu"><h2>Perlu kamu jawab <span>${perlu.length}</span></h2><ul>${item || '<li class="redup">Tidak ada. Worker berjalan sendiri.</li>'}</ul></section><h2>Worker</h2><div class="tabel"><table><thead><tr><th>PR</th><th>Repo</th><th>Isi</th><th>Keadaan</th></tr></thead><tbody>${baris || '<tr><td colspan="4">Tidak ada worker yang berjalan.</td></tr>'}</tbody></table></div>${selesai ? `<p class="redup">${selesai} worker sudah selesai.</p>` : ""}`;
}

// Satu tugas utama dengan subtugasnya. Yang berjalan terbuka, yang tinggal temuan dilipat.
function tugasHtml(t, kartu) {
  const cari = (id) => kartu.find((k) => k.fitur === t.fitur && k.id === id);
  const buka = [t.utama, ...t.pr, ...t.temuan].map(cari).filter((k) => k && k.kolom !== "selesai").sort((a, b) => Number(b.terputus) - Number(a.terputus) || Number(b.kolom === "proses") - Number(a.kolom === "proses"));
  const jumlah = [`tahap ${t.tahap}`, t.pr.length ? `${t.prSelesai} dari ${t.pr.length} PR selesai` : "", t.temuan.length ? `${t.temuan.length} temuan${t.wajib ? `, ${t.wajib} wajib` : ""}${t.keamanan ? `, ${t.keamanan} keamanan` : ""}` : ""].filter(Boolean).join(" · ");
  return `<details class="tugas" id="tugas-${aman(t.fitur)}"${t.kelompok === "aktif" ? " open" : ""}><summary><strong>${aman(t.fitur)}</strong> <span class="redup">${aman(t.repo.join(", "))}</span><br><span class="redup">${aman(jumlah)}</span><br>Berikutnya: ${aman(t.berikut)}</summary><ul>${buka.map(kartuHtml).join("")}</ul></details>`;
}

const tautan = (url) => (/^https:\/\/github\.com\//.test(url ?? "") ? aman(url) : "#");
function prHtml(github) {
  if (!github) return "";
  const kolom = Object.entries(KOLOM_PR).map(([kunci, judul]) => {
    const isi = github.daftar.filter((x) => x.kolom === kunci);
    return `<div><h3>${judul} <span>${isi.length}</span></h3><ul>${isi.map((x) => `<li><a href="${tautan(x.url)}">#${x.nomor} ${aman(x.judul)}</a><p class="redup">${aman(x.repo)} · ${aman(x.dari)} ke ${aman(x.ke)} · ${aman(x.oleh)}</p><p>${aman(x.sebab)}${x.lama ? `, ${x.lama} hari tidak berubah` : ""}</p></li>`).join("") || '<li class="redup">Tidak ada.</li>'}</ul></div>`;
  }).join("");
  return `<section id="pr"><h2>PR di GitHub <span>${github.daftar.length}</span></h2>${github.gagal.map((g) => `<p class="redup">Belum bisa dibaca, ${aman(g)}</p>`).join("")}<div class="kolom">${kolom}</div></section>`;
}

export function halamanPapan({ inti, kartu, tugas, github, riwayat, koordinasi }) {
  const daftar = Object.entries(KELOMPOK).map(([kunci, judul]) => {
    const isi = tugas.filter((t) => t.kelompok === kunci);
    const teks = kunci === "selesai" ? `<p class="redup">${isi.map((t) => aman(t.fitur)).join(", ") || "Belum ada yang selesai."}</p>` : isi.map((t) => tugasHtml(t, kartu)).join("") || '<p class="redup">Tidak ada.</p>';
    return `<section><h2>${judul} <span>${isi.length}</span></h2>${teks}</section>`;
  }).join("");
  const baris = riwayat.slice(0, MAKS_RIWAYAT).map((r) => `<tr><td>${aman(jam(r.pada))}</td><td>${aman(r.repo)}</td><td>${aman([r.fitur, r.pr === "-" ? "" : r.pr].filter(Boolean).join(" "))}</td><td>${aman(r.teks)}</td></tr>`).join("");
  const putus = kartu.filter((k) => terputus(k.sesi) && k.terputus).length;
  const bagian = {
    INTI: aman(inti), DETIK: DETIK_MUAT_ULANG, MENIT: MENIT_TANPA_KABAR, WAKTU: aman(jam(new Date())), TUGAS: daftar, PR: prHtml(github), KOORDINASI: koordinasiHtml(koordinasi),
    PUTUS: putus ? `<p id="putus" role="status">${putus} pekerjaan terputus. Lihat bagian Sedang berjalan.</p>` : '<p id="putus" role="status" hidden></p>',
    RIWAYAT: baris || '<tr><td colspan="4">Belum ada riwayat.</td></tr>',
    GAYA: ["halaman.css", "papan.css"].map((f) => fs.readFileSync(path.join(HALAMAN, f), "utf8")).join("\n"),
  };
  return fs.readFileSync(path.join(HALAMAN, "papan.html"), "utf8").replace(/\{\{([A-Z]+)\}\}/g, (_, k) => bagian[k]);
}
