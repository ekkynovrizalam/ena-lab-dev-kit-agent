// Membuat satu halaman HTML berisi dokumen, diagram, dan mockup sebuah fitur, supaya bisa ditinjau di browser.
// Pemakaian: node lihat.mjs <fitur> [--buka | --browser | --herdr]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { bukaDiBrowser } from "./buka.mjs";
import { folderCatatanSendiri } from "./folder.mjs";
import { tulisDokumenHerdr } from "./dokumen-herdr.mjs";
import { bukaDiHerdr, saranHerdr } from "./herdr.mjs";
import { pusatKoordinasi } from "./koordinasi-data.mjs";
import { dokumenMd, isiPihakKetiga, periksaGambar } from "./gambar.mjs";
import {
  DOKUMEN_UJI, FILE_STATUS, FOLDER_FITUR, FOLDER_PR, NAMA_GERBANG, Tolak, akarRepo, bacaPersetujuan, daftarMockup, jalankan, periksaNamaFitur, statusGerbang, wajibProfil,
} from "./lib.mjs";
import { ambilTerbaru, catatanGagalAmbil } from "./pr-aktif.mjs";
import { bacaUrutan, petaRepo, salahUrutan, statusUrutan, tulisStatus } from "./urutan.mjs";

const HALAMAN = path.join(path.dirname(fileURLToPath(import.meta.url)), "halaman");
const URUTAN = ["gambaran.md", "kebutuhan.md", "analisis.md", "rencana.md", "kontrak.md", "hasil-uji.md", "hasil-review.md"];
const JENIS_GAMBAR = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" };

const judulFile = (f) => (f.startsWith("pr/") ? `${path.dirname(f).slice(3).toUpperCase()} ` : "") + path.basename(f, path.extname(f)).replace(/^\d+-/, "").replace(/-/g, " ").replace(/^./, (h) => h.toUpperCase());
const urutan = (f) => (URUTAN.indexOf(path.basename(f)) + URUTAN.length + 1) % (URUTAN.length + 1);

// Gambar yang disebut dokumen ikut dimasukkan, supaya halamannya tetap utuh saat dikirim ke orang lain.
function gambarDokumen(folder, teks) {
  const hasil = {};
  for (const [, tujuan] of teks.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]+)/g)) {
    const file = path.resolve(folder, tujuan);
    const jenis = JENIS_GAMBAR[path.extname(file).toLowerCase()];
    if (jenis && file.startsWith(folder + path.sep) && fs.existsSync(file) && !fs.lstatSync(file).isSymbolicLink()) {
      hasil[tujuan] = `data:${jenis};base64,${fs.readFileSync(file).toString("base64")}`;
    }
  }
  return hasil;
}

const hasilPr = (folder) => {
  const pr = path.join(folder, FOLDER_PR);
  return fs.existsSync(pr) ? fs.readdirSync(pr).flatMap((d) => [...DOKUMEN_UJI, "keputusan.md"].filter((n) => fs.existsSync(path.join(pr, d, n))).map((n) => `${FOLDER_PR}/${d}/${n}`)) : [];
};

// Urutan PR digambar dari tabel di rencana.md, satu kotak besar per repo.
function gambarUrutan(akar, profil, fitur) {
  const urutan = bacaUrutan(akar, fitur);
  if (!urutan || salahUrutan(urutan, [...new Set(urutan.map((p) => p.repo))]).length) return null;
  const { pr } = statusUrutan(akar, profil, fitur, urutan);
  const teks = (t) => t.replace(/["`<>#;]/g, " ").trim();
  const baris = ["flowchart LR"];
  [...new Set(pr.map((p) => p.repo))].forEach((repo, i) => {
    baris.push(`subgraph R${i}["${teks(repo)}"]`);
    for (const p of pr.filter((x) => x.repo === repo)) baris.push(`${p.id}["<b>${p.id}</b> ${teks(p.isi)}<br/><i>${teks(tulisStatus(p))}</i>"]:::${p.status.replace(/ .*/, "")}`);
    baris.push("end");
  });
  for (const p of pr) {
    for (const d of p.mulai) baris.push(`${d} --> ${p.id}`);
    for (const d of p.gabung.filter((x) => !p.mulai.includes(x))) baris.push(`${d} -.-> ${p.id}`);
  }
  baris.push("classDef digabung fill:#0b5d57,color:#fff", "classDef menunggu fill:#fff,stroke-dasharray:5 4", "classDef dikerjakan stroke-width:4px", "classDef siap stroke-width:2px");
  return baris.join("\n");
}

jalankan(async () => {
  const fitur = periksaNamaFitur(process.argv[2]);
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  const folder = path.join(akar, FOLDER_FITUR, fitur);
  if (!fs.existsSync(folder)) throw new Tolak(`Fitur "${fitur}" belum ada di ${FOLDER_FITUR}.`);
  const dokumen = [...dokumenMd(folder).filter((f) => f !== FILE_STATUS), ...hasilPr(folder)].sort((a, b) => urutan(a) - urutan(b) || a.localeCompare(b)).map((nama) => {
    const isi = fs.readFileSync(path.join(folder, nama), "utf8");
    return { nama, judul: judulFile(nama), isi, gambar: gambarDokumen(folder, isi) };
  });
  const mockup = daftarMockup(akar, fitur).map((nama) => {
    const isi = fs.readFileSync(path.join(folder, nama), "utf8");
    return { nama, judul: isi.match(/<title>([^<]+)<\/title>/i)?.[1].trim() ?? judulFile(nama), isi };
  });
  const catatan = bacaPersetujuan(akar, fitur).gerbang;
  const gerbang = [1, 2, 3].map((g) => {
    const s = statusGerbang(akar, fitur, g);
    return { nama: `${g}. ${NAMA_GERBANG[g]}`, status: s.ok ? "Disetujui" : catatan[g] ? "Perlu disetujui ulang" : "Belum disetujui", keterangan: s.alasan };
  });
  const salah = await periksaGambar(akar, fitur);
  const gagal = bacaUrutan(akar, fitur) ? catatanGagalAmbil(await ambilTerbaru(petaRepo(akar, profil, fitur).jalur)) : "";

  const data = JSON.stringify({ fitur, dokumen, mockup, gerbang, urutan: gambarUrutan(akar, profil, fitur) }).replace(/</g, "\\u003c");
  const bagian = {
    JUDUL: fitur,
    GAYA: fs.readFileSync(path.join(HALAMAN, "halaman.css"), "utf8"),
    DATA: data,
    ...Object.fromEntries(
      [["MARKED", isiPihakKetiga("marked.umd.js")], ["MERMAID", isiPihakKetiga("mermaid.min.js")], ["SKRIP", fs.readFileSync(path.join(HALAMAN, "halaman.js"), "utf8")]]
        .map(([k, v]) => [k, v.replace(/<\/script/gi, "<\\/script")]),
    ),
  };
  const html = fs.readFileSync(path.join(HALAMAN, "halaman.html"), "utf8").replace(/\{\{([A-Z]+)\}\}/g, (_, k) => bagian[k]);

  // Disimpan di folder Git supaya tidak ikut di-commit.
  const tujuan = folderCatatanSendiri(akar);
  fs.mkdirSync(tujuan, { recursive: true });
  const file = path.join(tujuan, `tinjau-${fitur}.html`);
  fs.writeFileSync(file, html);
  const pusat = pusatKoordinasi(akar, profil);
  const herdr = process.argv.some((a) => ["--buka", "--herdr"].includes(a)) ? await tulisDokumenHerdr(pusat, { fitur, repo: profil.nama, akar, halaman: file, dokumen, gerbang }) : null;
  const diHerdr = herdr !== null && process.argv.includes("--buka") && bukaDiHerdr(pusat, { bagian: "dokumen", dokumen: herdr });
  if (process.argv.includes("--browser") || (process.argv.includes("--buka") && !diHerdr)) bukaDiBrowser(file);
  if (diHerdr) console.log("Dibuka di panel Herdr.");
  console.log(`Halaman tinjau: ${pathToFileURL(file).href}`);
  console.log(`Isinya: ${dokumen.map((d) => d.judul).join(", ")}, dan ${mockup.length} mockup layar.`);
  if (saranHerdr(pusat)) console.log(saranHerdr(pusat));
  if (gagal) console.log(gagal);
  if (salah.length) console.log(`Gambar yang bermasalah:\n${salah.map((s) => `- ${s}`).join("\n")}`);
});
