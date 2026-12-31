// Mode koordinasi: worker mengerjakan PR sendiri, dan pengguna hanya memutuskan hal krusial.
// Hanya dijalankan saat pengguna mengetik perintahnya, atau menekan pilihan di panel Herdr. Hook memblokir agent yang memanggil file ini.
//   node koordinasi.mjs mulai <fitur> | berhenti [fitur] | jawab [T1] <jawaban> | periksa <fitur> <PR> | sinkron <fitur> | putar <fitur>
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pakaiKumpul } from "./alur.mjs";
import { identitas } from "./dokumen.mjs";
import { asli } from "./folder-kerja.mjs";
import { catatRiwayat } from "./kemajuan.mjs";
import { JENIS_TANYA, bacaKoordinasi, pusatKoordinasi, tanyaTerbuka, ubahKoordinasi } from "./koordinasi-data.mjs";
import { Tolak, akarRepo, bacaProfil, jalankan, periksaNamaFitur, statusGerbang, wajibProfil } from "./lib.mjs";
import { hentikanPekerja, lingkunganKini, pakaiLingkungan } from "./pekerja.mjs";
import { ambilTerbaru, catatanGagalAmbil } from "./pr-aktif.mjs";
import { lanjutkan, putar } from "./putar.mjs";
import { segarkanPapan, susunPapan } from "./papan.mjs";
import { tulisPapan } from "./tulis-papan.mjs";
import { bacaUrutan, daftarStatus, petaRepo, statusUrutan } from "./urutan.mjs";
import { ringkasKoordinasi, teksKoordinasi } from "./ringkas-koordinasi.mjs";

const FOLDER = path.dirname(fileURLToPath(import.meta.url));

const IZIN = (kumpul, utama) => [
  "Yang kamu izinkan untuk fitur ini, sampai mode dimatikan:",
  "- worker commit dan push di branch PR-nya sendiri",
  kumpul ? "- PR yang lolos lint, test, uji, dan review digabung otomatis ke branch fitur" : "- PR yang lolos berhenti dan menunggu setujui 3 darimu, karena fitur ini langsung ke branch utama",
  `Yang tetap hanya kamu: menggabungkan ke ${utama}, dan menjawab hal krusial (${Object.values(JENIS_TANYA).slice(0, 5).map((t) => t.toLowerCase()).join(", ")}).`,
].join("\n");

async function mulai(akar, nama) {
  const fitur = periksaNamaFitur(nama);
  const profil = wajibProfil(akar);
  const pusat = pusatKoordinasi(akar, profil);
  if (pusat !== akar && asli(pusat) !== asli(akar)) throw new Tolak(`Mode koordinasi dinyalakan dari project inti. Buka Claude di folder ${pusat}, lalu ketik /ena-lab-dev-kit:koordinasi ${fitur}`);
  for (const g of [1, 2]) {
    const s = statusGerbang(akar, fitur, g);
    if (!s.ok) throw new Tolak(`${s.alasan} Worker baru boleh jalan setelah kebutuhan dan rencananya kamu setujui.`);
  }
  if (!bacaUrutan(akar, fitur)?.length) throw new Tolak("rencana.md belum punya tabel urutan PR, jadi pekerjaannya tidak bisa dibagi.");
  const { oleh, email } = identitas(akar);
  const { jalur } = petaRepo(akar, profil, fitur);
  for (const [repo, letak] of jalur) {
    const boleh = bacaProfil(letak)?.penyetuju?.[3] ?? [];
    if (boleh.length && !boleh.some((e) => e.toLowerCase() === email.toLowerCase())) throw new Tolak(`${email} tidak terdaftar sebagai penyetuju gerbang 3 di ${repo}, jadi tidak bisa memberi izin penggabungan otomatis.`);
  }
  const gagal = catatanGagalAmbil(await ambilTerbaru(jalur));
  if (gagal) console.log(gagal);
  const s = statusUrutan(akar, profil, fitur);
  const hilang = [...new Set(s.pr.map((p) => p.repo))].filter((r) => !jalur.has(r));
  if (hilang.length) throw new Tolak(`Repo ${hilang.join(", ")} tidak ditemukan di komputer ini.`);
  const lama = bacaKoordinasi(pusat)[fitur];
  const pertama = !lama?.aktif;
  const lingkungan = lingkunganKini();
  // Sesi hanya terlihat dari akun yang memulainya. Bila akunnya diganti diam-diam, worker yang masih hidup dikira mati dan dimulai dua kali.
  const akunLama = lama?.lingkungan?.CLAUDE_CONFIG_DIR ?? null;
  if (!pertama && akunLama !== lingkungan.CLAUDE_CONFIG_DIR && Object.values(lama.pr).some((t) => t.idLatar && !t.ditutup)) {
    lingkungan.CLAUDE_CONFIG_DIR = akunLama;
    console.log(`Worker tetap memakai akun Claude yang memulainya (${akunLama ?? "akun bawaan"}). Untuk memindahkannya ke akun ini, ketik /ena-lab-dev-kit:koordinasi berhenti, lalu /ena-lab-dev-kit:koordinasi ${fitur}`);
  }
  ubahKoordinasi(pusat, fitur, (d) => Object.assign(d, { aktif: true, oleh, email, mulai: d.mulai ?? new Date().toISOString(), lingkungan }));
  if (pertama) {
    catatRiwayat(akar, { fitur, pr: "-", teks: "Mode koordinasi dinyalakan" });
    console.log(`MODE KOORDINASI MENYALA untuk ${fitur}.\n${IZIN(pakaiKumpul(akar, fitur), profil.branchUtama?.[0] ?? "main")}\n`);
  }
  const kabar = putar(pusat, fitur, { ulangi: true });
  if (kabar.length) console.log(kabar.join("\n"));
  console.log(teksKoordinasi(ringkasKoordinasi(pusat)));
  console.log(`Status semua PR:\n${daftarStatus(statusUrutan(akar, profil, fitur).pr)}`);
}

function berhenti(akar, nama) {
  const pusat = pusatKoordinasi(akar);
  const aktif = Object.entries(bacaKoordinasi(pusat)).filter(([f, d]) => d.aktif && (!nama || f === nama));
  if (!aktif.length) return console.log("Mode koordinasi memang sedang tidak menyala.");
  for (const [fitur, d] of aktif) {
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
}

function jawab(akar, arg) {
  const pusat = pusatKoordinasi(akar);
  const semua = Object.entries(bacaKoordinasi(pusat)).filter(([, d]) => d.aktif).flatMap(([fitur, d]) => tanyaTerbuka(d).map((t) => ({ fitur, ...t })));
  if (!semua.length) throw new Tolak("Tidak ada pertanyaan yang menunggu jawaban.");
  const daftar = semua.map((t) => `- ${t.nomor} (${t.fitur} ${t.pr}): ${t.isi}\n${t.pilihan.map((p, i) => `  ${i + 1}. ${p}`).join("\n")}`).join("\n");
  const sebut = /^T\d+$/i.test(arg[0] ?? "") ? arg.shift().toUpperCase() : null;
  // Nomor pertanyaan bisa sama di dua fitur, jadi nama fiturnya boleh ditambahkan.
  const namaFitur = semua.some((t) => t.fitur === arg[0]) ? arg.shift() : null;
  const cocok = semua.filter((t) => (!sebut || t.nomor === sebut) && (!namaFitur || t.fitur === namaFitur));
  const isi = arg.join(" ").trim();
  if (cocok.length !== 1 || !isi) throw new Tolak(`Tulis nomor pertanyaan dan jawabannya, misalnya: /ena-lab-dev-kit:jawab ${semua[0].nomor} 1\nYang menunggu:\n${daftar}`);
  const t = cocok[0];
  const pilih = /^\d$/.test(isi) ? Number(isi) : null;
  if (pilih !== null && !t.pilihan[pilih - 1]) throw new Tolak(`Pilihan ${pilih} tidak ada.\n${daftar}`);
  const jawaban = pilih ? t.pilihan[pilih - 1] : isi;
  ubahKoordinasi(pusat, t.fitur, (d) => Object.assign(d.tanya.find((x) => x.nomor === t.nomor), { jawaban, pilih, dijawab: new Date().toISOString() }));
  catatRiwayat(pusat, { fitur: t.fitur, pr: t.pr, teks: `${t.nomor} dijawab: ${jawaban}` });
  console.log(`${t.nomor} dijawab: ${jawaban}`);
  if (t.jenis === "gagal" && pilih && !t.boleh.includes(pilih)) {
    ubahKoordinasi(pusat, t.fitur, (d) => { d.pr[t.pr].keadaan = "siap-manusia"; });
    console.log(`${t.pr} dilepas dari worker.`);
  } else {
    ubahKoordinasi(pusat, t.fitur, (d) => { d.pr[t.pr].coba = 1; });
    console.log(lanjutkan(pusat, t.fitur, t.pr));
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
  if (jawaban.length) console.log(`JAWABAN PENGGUNA:\n${jawaban.map((q) => `- ${q.nomor} [${q.jenis}] ${q.isi}\n  Jawaban: ${q.jawaban}`).join("\n")}`);
}

jalankan(async () => {
  const [aksi, ...arg] = process.argv.slice(2);
  const akar = akarRepo();
  if (aksi === "mulai" && arg[0] === "berhenti") return berhenti(akar, arg[1]);
  if (aksi === "mulai") return mulai(akar, arg[0]);
  if (aksi === "berhenti") return berhenti(akar, arg[0]);
  if (aksi === "jawab") return jawab(akar, arg);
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
  throw new Tolak("Pakai: mulai, berhenti, jawab, periksa, sinkron, atau putar.");
});
