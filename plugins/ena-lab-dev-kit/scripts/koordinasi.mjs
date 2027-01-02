// Mode koordinasi: worker mengerjakan PR sendiri, dan pengguna hanya memutuskan hal krusial.
// Hanya dijalankan saat pengguna mengetik perintahnya, atau menekan pilihan di panel Herdr. Hook memblokir agent yang memanggil file ini.
//   node koordinasi.mjs mulai [project] <fitur> [PR] | mulai <temuan> | berhenti [fitur] | jawab [T1] <jawaban> | serahkan <fitur> [PR] | serahkan <temuan> | periksa <fitur> <PR> | sinkron <fitur> | putar <fitur>
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pegangKunci } from "./folder.mjs";
import { asli } from "./folder-kerja.mjs";
import { catatRiwayat } from "./kemajuan.mjs";
import { bacaKoordinasi, pusatKoordinasi, tanyaTerbuka, ubahKoordinasi } from "./koordinasi-data.mjs";
import { Tolak, akarRepo, jalankan, wajibProfil } from "./lib.mjs";
import { mulaiKoordinasi } from "./mulai-koordinasi.mjs";
import { lingkunganPanel, samakanHerdr } from "./herdr.mjs";
import { hentikanPekerja, pakaiLingkungan } from "./pekerja.mjs";
import { cocokProyek, folderIniProyek, kenalkanProyek, lupakanProyek, semuaPusat } from "./proyek.mjs";
import { lanjutkan, putar } from "./putar.mjs";
import { awalanAkun } from "./ringkas-koordinasi.mjs";
import { daftarWawancara, sesiMati } from "./sesi-wawancara.mjs";
import { segarkanPapan, susunPapan } from "./papan.mjs";
import { teksSemua } from "./semua-proyek.mjs";
import { adalahTemuan, folderHasilTemuan } from "./temuan.mjs";
import { tulisPapan } from "./tulis-papan.mjs";
import { bukaTilde } from "./wilayah.mjs";

const FOLDER = path.dirname(fileURLToPath(import.meta.url));

// Perintah tanpa nama fitur membuka koordinator untuk semua project.
async function mulai(akar, kata) {
  if (kata[0] === "kenalkan") {
    const folder = kata.slice(2).join(" ") || akar;
    if (!kata[1] || !folder) throw new Tolak("Tulis nama dan folder project intinya, misalnya: /ena-lab-dev-kit:koordinasi kenalkan INGRAM ~/Repositories/be_practicum");
    const tujuan = folderIniProyek(path.resolve(bukaTilde(folder)));
    if (!tujuan) throw new Tolak(`${folder} belum memakai dev-kit. Buka Claude di folder itu dan ketik /ena-lab-dev-kit:siapkan sekali.`);
    const p = kenalkanProyek(tujuan, kata[1]);
    console.log(`Project ${p.nama} dikenal, dengan project inti di ${p.pusat}.`);
  } else if (kata[0] === "lupakan") console.log(`Project ${lupakanProyek(kata[1]).nama} dikeluarkan dari daftar. Isi foldernya tidak berubah.`);
  else if (kata.length && !(kata.length === 1 && cocokProyek(kata[0]).length)) return mulaiKoordinasi(kata);
  console.log(`KOORDINATOR UNTUK SEMUA PROJECT\n${teksSemua()}`);
}

// Wawancara tidak ikut ditutup, karena pengguna bisa sedang menulis jawaban di sana.
function sebutWawancara(pusat, fitur) {
  const buka = pusat.flatMap(daftarWawancara).filter((w) => (!fitur || w.fitur === fitur) && w.keadaan !== "selesai" && !sesiMati(w));
  if (buka.length) console.log(`Wawancara yang masih terbuka dan tidak ikut ditutup:\n${buka.map((w) => `- ${w.fitur}. Untuk menutupnya, ketik /stop di sesi itu, atau di terminal: ${awalanAkun(w)}claude stop ${w.idLatar}`).join("\n")}`);
}

function berhenti(akar, kata) {
  const milik = kata.length ? cocokProyek(kata[0]) : [];
  const fiturnya = milik.length ? kata[1] : kata[0];
  // Tanpa nama, yang dihentikan hanya project yang sedang dibuka. Dari folder lain, semuanya.
  const pusat = milik.length ? milik.map((p) => p.pusat) : akar && !kata.length ? [pusatKoordinasi(akar)] : semuaPusat(akar);
  const aktif = pusat.flatMap((p) => Object.entries(bacaKoordinasi(p)).filter(([f, d]) => d.aktif && (!fiturnya || f === fiturnya)).map(([f, d]) => [p, f, d]));
  if (!aktif.length) {
    console.log("Mode koordinasi memang sedang tidak menyala.");
    return sebutWawancara(pusat, fiturnya);
  }
  for (const [pusat, fitur, d] of aktif) {
    // Dimatikan dulu, supaya tidak ada putaran yang memulai worker lagi di tengah penghentian.
    ubahKoordinasi(pusat, fitur, (x) => { x.aktif = false; });
    pakaiLingkungan(d.lingkungan);
    const jalan = Object.entries(d.pr).filter(([, t]) => t.idLatar && !t.ditutup);
    for (const [, t] of jalan) hentikanPekerja(t);
    catatRiwayat(pusat, { fitur, pr: "-", teks: "Mode koordinasi dimatikan" });
    segarkanPapan(pusat, fitur);
    const sisa = jalan.filter(([, t]) => !["selesai", "siap-manusia"].includes(t.keadaan));
    console.log(`MODE KOORDINASI MATI untuk ${fitur}.${sisa.length ? ` Pekerjaan yang belum selesai tetap ada:\n${sisa.map(([id, t]) => `- ${id} di folder ${t.folder}. Untuk melanjutkan sendiri, buka Claude di sana dan ketik /ena-lab-dev-kit:bangun ${fitur}`).join("\n")}` : ""}`);
  }
  sebutWawancara(pusat, fiturnya);
}

function jawab(akar, arg) {
  const semua = semuaPusat(akar).flatMap((pusat) => Object.entries(bacaKoordinasi(pusat)).filter(([, d]) => d.aktif).flatMap(([fitur, d]) => tanyaTerbuka(d).map((t) => ({ pusat, fitur, ...t }))));
  if (!semua.length) throw new Tolak("Tidak ada pertanyaan yang menunggu jawaban.");
  const daftar = semua.map((t) => `- ${t.nomor} (${t.fitur} ${t.pr}): ${t.isi}\n${t.pilihan.map((p, i) => `  ${i + 1}. ${p}`).join("\n")}`).join("\n");
  const sebut = /^T\d+$/i.test(arg[0] ?? "") ? arg.shift().toUpperCase() : null;
  // Nomor pertanyaan bisa sama di dua fitur atau dua project, jadi namanya boleh ditambahkan.
  const milik = arg.length > 1 ? cocokProyek(arg[0]).map((p) => p.pusat).filter((p) => semua.some((t) => t.pusat === p)) : [];
  if (milik.length) arg.shift();
  const namaFitur = semua.some((t) => t.fitur === arg[0]) ? arg.shift() : null;
  const sebutan = semua.filter((t) => (!sebut || t.nomor === sebut) && (!namaFitur || t.fitur === namaFitur) && (!milik.length || milik.includes(t.pusat)));
  const disini = akar && kenalkanProyek(akar).pusat;
  const cocok = sebutan.length > 1 && sebutan.some((t) => t.pusat === disini) ? sebutan.filter((t) => t.pusat === disini) : sebutan;
  const isi = arg.join(" ").trim();
  if (cocok.length !== 1 || !isi) throw new Tolak(`Tulis nomor pertanyaan dan jawabannya, misalnya: /ena-lab-dev-kit:jawab ${semua[0].nomor} 1\nYang menunggu:\n${daftar}`);
  const t = cocok[0], { pusat } = t;
  const pilih = /^\d$/.test(isi) ? Number(isi) : null;
  if (pilih !== null && !t.pilihan[pilih - 1]) throw new Tolak(`Pilihan ${pilih} tidak ada.\n${daftar}`);
  const jawaban = pilih ? t.pilihan[pilih - 1] : isi;
  // Worker lain yang berhenti pada saat yang sama juga memutar koordinasi. Tanpa kunci ini, worker yang dijawab dilanjutkan dua kali.
  const lepas = pegangKunci(pusat, "putar");
  try {
    ubahKoordinasi(pusat, t.fitur, (d) => {
      const q = d.tanya.find((x) => x.nomor === t.nomor);
      if (q.jawaban) throw new Tolak(`${t.nomor} baru saja dijawab: ${q.jawaban}`);
      Object.assign(q, { jawaban, pilih, dijawab: new Date().toISOString() });
    });
    catatRiwayat(pusat, { fitur: t.fitur, pr: t.pr, teks: `${t.nomor} dijawab: ${jawaban}` });
    console.log(`${t.nomor} dijawab: ${jawaban}`);
    if (t.jenis === "gagal" && pilih && !t.boleh.includes(pilih)) {
      ubahKoordinasi(pusat, t.fitur, (d) => { d.pr[t.pr].keadaan = "siap-manusia"; });
      console.log(`${t.pr} dilepas dari worker.`);
    } else {
      ubahKoordinasi(pusat, t.fitur, (d) => { d.pr[t.pr].coba = 1; });
      console.log(lanjutkan(pusat, t.fitur, t.pr) ?? `${t.pr} sudah selesai, jadi tidak dilanjutkan lagi.`);
    }
  } finally {
    lepas();
  }
  segarkanPapan(pusat, t.fitur);
}

// Sebelum worker mulai: modenya menyala, dan PR ini memang ditugaskan ke folder ini.
function periksa(akar, fitur, id) {
  const pusat = pusatKoordinasi(akar);
  const d = bacaKoordinasi(pusat)[fitur];
  const t = d?.aktif ? d.pr[id] : null;
  if (!t?.folder || asli(t.folder) !== asli(akar)) throw new Tolak(`Perintah ini dipakai koordinator untuk worker. Untuk mengerjakan sendiri, ketik /ena-lab-dev-kit:bangun ${fitur}`);
  const jawaban = d.tanya.filter((q) => q.pr === id && q.jawaban);
  console.log(`WORKER ${id} di mode koordinasi. Izin diberikan ${d.oleh}.\nSkrip lapor: node "${path.join(FOLDER, "lapor.mjs")}"`);
  if (d.arahan?.[id]) console.log(`ARAHAN YANG SUDAH DISEPAKATI PENGGUNA:\n${d.arahan[id]}`);
  if (adalahTemuan(id)) console.log(`Tempat hasil uji dan review ${id}: ${folderHasilTemuan(id)}/`);
  if (jawaban.length) console.log(`JAWABAN PENGGUNA:\n${jawaban.map((q) => `- ${q.nomor} [${q.jenis}] ${q.isi}\n  Jawaban: ${q.jawaban}`).join("\n")}`);
}

jalankan(async () => {
  const [aksi, ...arg] = process.argv.slice(2);
  // Perintah pengguna boleh diketik dari folder mana pun. Project yang sedang dibuka otomatis dikenal.
  const disini = folderIniProyek(process.cwd());
  if (["mulai", "berhenti", "jawab"].includes(aksi) && disini) kenalkanProyek(disini);
  if (aksi === "mulai" && arg[0] === "berhenti") return berhenti(disini, arg.slice(1));
  if (aksi === "mulai") {
    await mulai(disini, arg);
    // Panel Herdr hanya tambahan, jadi kegagalannya tidak menahan koordinator.
    await samakanHerdr(process.cwd()).catch(() => {});
    return;
  }
  if (aksi === "berhenti") return berhenti(disini, arg);
  if (aksi === "jawab") return jawab(disini, arg);
  const akar = akarRepo();
  // Tombol di panel Herdr. Sama dengan mulai, tetapi letak koordinatornya tidak ikut berpindah.
  if (aksi === "serahkan") {
    pakaiLingkungan(lingkunganPanel());
    await mulaiKoordinasi(arg);
    return tulisPapan(susunPapan(akar, wajibProfil(akar)));
  }
  if (aksi === "periksa") return periksa(akar, arg[0], arg[1]);
  if (aksi === "putar") {
    // Hook Stop dan pencatat sesi berjalan bersamaan. Ditunggu sebentar, supaya keadaan terakhirnya sudah tertulis.
    await new Promise((r) => setTimeout(r, Number(process.env.DEV_KIT_JEDA ?? 3000)));
    const pusat = pusatKoordinasi(akar);
    return console.log(putar(pusat, arg[0]).join("\n"));
  }
  // Dipanggil panel Herdr sebelum membuka sesi, supaya sesi yang sudah hilang dilanjutkan dulu.
  if (aksi === "sinkron") {
    const kabar = putar(pusatKoordinasi(akar), arg[0]);
    tulisPapan(susunPapan(akar, wajibProfil(akar))); // Ditulis langsung, karena panel membaca nomor sesinya begitu skrip ini selesai.
    return console.log(kabar.join("\n"));
  }
  throw new Tolak("Pakai: mulai, berhenti, jawab, serahkan, periksa, sinkron, atau putar.");
});
