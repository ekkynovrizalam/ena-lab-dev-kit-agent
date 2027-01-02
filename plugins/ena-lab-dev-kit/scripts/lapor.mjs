// Satu-satunya jalan worker untuk bertanya, mencatat keputusan, menyimpan kode, dan menggabungkan bagiannya.
// Ditolak di luar mode koordinasi. Pemakaian:
//   node lapor.mjs tanya <jenis> --isi "..." --pilihan "..." --pilihan "..." --boleh 1 --saran 1
//   node lapor.mjs putuskan "<keputusan dan alasannya>"
//   node lapor.mjs simpan "<pesan commit>"
//   node lapor.mjs selesai
//   node lapor.mjs petunjuk bangun|uji|review
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { adaRincian } from "./celah.mjs";
import { selesaikan, simpanKode } from "./gabung-bagian.mjs";
import { catatRiwayat } from "./kemajuan.mjs";
import { JENIS_TANYA, tambahTanya, tanyaTerbuka, tugasFolderIni, ubahKoordinasi } from "./koordinasi-data.mjs";
import { FOLDER_FITUR, Tolak, akarRepo, folderPr, jalankan, wajibProfil } from "./lib.mjs";
import { segarkanPapan } from "./papan.mjs";
import { adalahTemuan, folderHasilTemuan } from "./temuan.mjs";

function uraiOpsi(arg) {
  const hasil = { pilihan: [] };
  for (let i = 0; i < arg.length; i += 2) {
    const nama = arg[i].replace(/^--/, "");
    const nilai = arg[i + 1]?.trim();
    if (!arg[i].startsWith("--") || !nilai) throw new Tolak(`Opsi tidak lengkap di: ${arg[i]}`);
    if (nama === "pilihan") hasil.pilihan.push(nilai);
    else hasil[nama] = nilai;
  }
  return hasil;
}

function tanya(tugas, jenis, arg) {
  if (!Object.hasOwn(JENIS_TANYA, jenis ?? "")) throw new Tolak(`Jenisnya salah satu dari: ${Object.entries(JENIS_TANYA).map(([k, v]) => `${k} (${v})`).join(", ")}. Hal lain diputuskan sendiri dan dicatat dengan: lapor.mjs putuskan`);
  const { isi, pilihan, boleh = "", saran = "1" } = uraiOpsi(arg);
  if (!isi || pilihan.length < 2 || pilihan.length > 4) throw new Tolak('Isi --isi dan dua sampai empat --pilihan. Pengguna tidak mengikuti pekerjaanmu, jadi sebutkan akibat setiap pilihan.');
  if (tanyaTerbuka(tugas.data).some((t) => t.pr === tugas.id)) throw new Tolak("Masih ada pertanyaan yang belum dijawab untuk PR ini. Tunggu jawabannya dulu.");
  const nomor = (t) => t.split(",").map((n) => Number(n.trim())).filter((n) => n >= 1 && n <= pilihan.length);
  if (jenis !== "gagal" && !nomor(boleh).length) throw new Tolak("Isi --boleh dengan nomor pilihan yang mengizinkan perubahannya, misalnya --boleh 1.");
  // Catatan ini tampil di papan, yang bisa dibuka orang lain.
  if (jenis === "keamanan" && adaRincian([isi, ...pilihan].join(" "))) throw new Tolak("Tulis ringkasannya saja, tanpa nama file, nomor baris, endpoint, atau kode. Sebutkan bahwa rinciannya ada di percakapan worker ini.");
  const t = tambahTanya(tugas.pusat, tugas.fitur, { pr: tugas.id, jenis, isi, pilihan, boleh: nomor(boleh), saran: nomor(saran)[0] ?? 1 });
  catatRiwayat(akarRepo(), { fitur: tugas.fitur, pr: tugas.id, jenis: "tanya", teks: `${t}: ${isi}` });
  return `Pertanyaan ${t} tercatat dan tampil di papan pengguna. Berhenti sekarang dan jangan mengerjakan bagian yang ditanyakan. Setelah dijawab, sesi ini dilanjutkan otomatis.`;
}

function putuskan(akar, { fitur, id }, kalimat) {
  if (!kalimat) throw new Tolak("Tulis keputusannya beserta alasan singkatnya.");
  const file = path.join(akar, adalahTemuan(id) ? folderHasilTemuan(id) : path.join(FOLDER_FITUR, fitur, folderPr(id)), "keputusan.md");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (!fs.existsSync(file)) fs.writeFileSync(file, `# Keputusan worker ${id}\n\nHal yang diputuskan sendiri karena tidak termasuk hal krusial.\n\n`);
  fs.appendFileSync(file, `- ${kalimat.replace(/\s+/g, " ")}\n`);
  catatRiwayat(akar, { fitur, pr: id, jenis: "putusan", teks: kalimat.replace(/\s+/g, " ") });
  return "Keputusan dicatat. Lanjutkan pekerjaan.";
}

// Petunjuk tahap dibacakan dari sini, karena folder plugin berada di luar repo dan worker tidak boleh membaca di luar repo.
function petunjuk(tahap) {
  if (!["bangun", "uji", "review"].includes(tahap)) throw new Tolak("Pakai: petunjuk bangun, petunjuk uji, atau petunjuk review.");
  const folder = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "skills", tahap);
  const isi = fs.readFileSync(path.join(folder, "SKILL.md"), "utf8").replace(/^---\n[\s\S]*?\n---\n/, "")
    .replaceAll("${CLAUDE_PLUGIN_ROOT}", path.join(folder, "..", ".."));
  const template = fs.readdirSync(folder).filter((f) => f.startsWith("template-")).map((f) => `\n=== ${f} ===\n${fs.readFileSync(path.join(folder, f), "utf8")}`);
  return [isi, ...template].join("\n");
}

async function selesai(akar, profil, tugas) {
  const { pusat, fitur, id } = tugas;
  const h = await selesaikan(akar, profil, tugas);
  const infoPr = h.pr?.url ? ` PR: ${h.pr.url}` : h.pr?.gagal ? ` PR belum bisa dibuat otomatis: ${h.pr.gagal}.` : "";
  const laporan = `${h.temuan ? `${id} sudah diperbaiki dan lolos uji serta review. Baca perubahannya, lalu gabungkan ke ${h.tujuan}.` : h.menunggu ?? (h.manusia ? `${id} lolos uji dan review. PR ini langsung ke ${h.tujuan}, jadi gerbang 3 dan penggabungannya menunggu pengguna.` : `${id} lolos uji dan review, dan sudah digabung ke ${h.tujuan} (${h.digabung}).`)}${infoPr}`;
  ubahKoordinasi(pusat, fitur, (d) => {
    d.pr[id] = { ...d.pr[id], keadaan: h.menunggu ? "menunggu-gabung" : h.manusia ? "siap-manusia" : "selesai", laporan, tujuan: h.tujuan, gabung: h.gabung ?? null, tautanPr: h.pr?.url ?? null, selesai: new Date().toISOString() };
  });
  catatRiwayat(akar, { fitur, pr: id, teks: h.menunggu ? "Worker selesai, menunggu PR lain digabung" : h.manusia ? "Worker selesai, menunggu persetujuanmu" : `Digabung otomatis ke ${h.tujuan}` });
  return `${laporan}${h.dijalankan ? `\nYang dijalankan skrip dan lulus: ${h.dijalankan.join(", ")}` : ""}\nTugasmu selesai. Tulis ringkasan paling banyak lima baris, lalu berhenti.`;
}

jalankan(async () => {
  const [aksi, ...sisa] = process.argv.slice(2);
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  const tugas = tugasFolderIni(akar);
  if (tanyaTerbuka(tugas.data).some((t) => t.pr === tugas.id) && ["simpan", "selesai"].includes(aksi)) throw new Tolak("Pertanyaanmu belum dijawab pengguna. Berhenti dan tunggu.");
  const kerja = {
    tanya: () => tanya(tugas, sisa[0], sisa.slice(1)),
    petunjuk: () => petunjuk(sisa[0]),
    putuskan: () => putuskan(akar, tugas, sisa.join(" ").trim()),
    simpan: () => {
      const commit = simpanKode(akar, profil, tugas, sisa.join(" ").trim());
      catatRiwayat(akar, { fitur: tugas.fitur, pr: tugas.id, jenis: "commit", teks: commit });
      return `Tersimpan: ${commit}`;
    },
    selesai: () => selesai(akar, profil, tugas),
  }[aksi];
  if (!kerja) throw new Tolak("Pakai: petunjuk, tanya, putuskan, simpan, atau selesai.");
  console.log(await kerja());
  segarkanPapan(akar, tugas.fitur);
});
