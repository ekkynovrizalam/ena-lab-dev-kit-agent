// Menyusun papan Antre, Diproses, dan Selesai dari semua repo yang terkait.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FILE_PERSETUJUAN, FOLDER_FITUR, NAMA_GERBANG, bacaPersetujuan, bacaProfil, gitAtauNull, statusGerbang } from "./lib.mjs";
import { TANPA_PR, bacaKemajuan, bacaRiwayat, jam, lolosGerbang3, sebabTerputus, sesiTerakhir, terputus } from "./kemajuan.mjs";
import { daftarFolder, folderFitur, samaRepo } from "./folder.mjs";
import { namaDiPeta, repoTerkait } from "./pasangan.mjs";
import { syaratTerbuka } from "./sesi-wawancara.mjs";
import { ringkasKoordinasi, teksKoordinasi } from "./ringkas-koordinasi.mjs";
import { bacaAktif, branchSekarang, branchUtama } from "./pr-aktif.mjs";
import { adalahTemuan, keadaan, semuaTemuan } from "./temuan.mjs";
import { susunPr, teksPr } from "./pr-github.mjs";
import { susunTugas, teksTugas, tingkatTemuan } from "./tugas.mjs";
import { bacaUrutan, petaRepo, salahUrutan, statusUrutan, tulisStatus } from "./urutan.mjs";

export const FILE_PAPAN = "pantau.html";
export const KOLOM = { antre: "Antre", proses: "Diproses", selesai: "Selesai" };

// Dibuat di latar belakang, supaya Claude dan pengguna tidak menunggu.
export function segarkanPapan(akar, fitur) {
  if (process.env.DEV_KIT_TANPA_LATAR) return;
  const skrip = path.join(path.dirname(fileURLToPath(import.meta.url)), "perbarui-status.mjs");
  spawn(process.execPath, [skrip, fitur], { cwd: akar, detached: true, stdio: "ignore" }).on("error", () => {}).unref();
}

// Repo yang dipantau, dengan nama menurut project inti. Papannya sama dari repo mana pun dibuka.
export function repoPantauan(akar, profil) {
  const inti = repoTerkait(akar, profil).find((r) => r.induk && r.ada);
  const pusat = inti ? { jalur: inti.jalur, profil: bacaProfil(inti.jalur) ?? { nama: inti.nama } } : { jalur: akar, profil };
  const jalur = new Map([[pusat.profil.nama, pusat.jalur], ...repoTerkait(pusat.jalur, pusat.profil).filter((r) => r.ada).map((r) => [r.nama, r.jalur])]);
  if (![...jalur.values()].some((p) => samaRepo(p, akar))) jalur.set(profil.nama, akar);
  return { pusat, jalur };
}

function daftarFitur(letak) {
  const folder = path.join(letak, FOLDER_FITUR);
  const dariFolder = fs.existsSync(folder) ? fs.readdirSync(folder, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : [];
  return [...new Set([...dariFolder, ...Object.keys(bacaKemajuan(letak))])];
}

function rincian(letak, fitur, pr) {
  const { tahap, langkah = [] } = bacaKemajuan(letak)[fitur]?.[pr] ?? {};
  const sesi = sesiTerakhir(letak).get(`${fitur} ${pr}`) ?? null;
  return { tahap, langkah, sesi };
}

function keteranganSesi(sesi) {
  if (!sesi) return "";
  if (terputus(sesi)) return sebabTerputus(sesi);
  if (sesi.keadaan === "bekerja") return `Claude sedang bekerja, terakhir ${jam(sesi.terakhir)}`;
  return sesi.keadaan === "menunggu" ? `Menunggu kamu sejak ${jam(sesi.terakhir)}` : `Sesi ditutup ${jam(sesi.terakhir)}`;
}

const kartu = (isi, r) => {
  const berjalan = isi.kolom === "proses" && !isi.tanpaSesi;
  return { ...isi, tahap: r.tahap, langkah: r.langkah, sesi: berjalan ? r.sesi : null, terputus: berjalan && terputus(r.sesi), kabar: berjalan ? keteranganSesi(r.sesi) : "" };
};

// Folder kerja yang sedang membuka branch pekerjaan ini, termasuk folder utama.
function folderPekerjaan(letak, fitur, id) {
  const branch = letak && Object.entries(bacaAktif(letak, fitur)).find(([, x]) => x === id)?.[0];
  return branch ? daftarFolder(letak).find((f) => f.branch === branch)?.jalur ?? null : null;
}

// Tombol yang cocok untuk sebuah kartu di panel Herdr. Yang sudah dipegang worker diatur di susunPapan.
const aksiMulai = (dimulai, tahap) => (!dimulai ? ["kerjakan"] : tahap === "review" ? ["setujui"] : ["lanjutkan", "serahkan"]);
function aksiPr(p, tahap) {
  if (!["siap", "dikerjakan"].includes(p.status)) return [];
  // PR akhir memeriksa gabungan semua bagian, dan itu bagian pengguna.
  const aksi = aksiMulai(p.akhir || p.status === "dikerjakan", tahap);
  return p.akhir ? aksi.filter((a) => a !== "serahkan") : aksi;
}

function kartuPr(fitur, p, letak) {
  const r = letak ? rincian(letak, fitur, p.id) : { langkah: [], sesi: null };
  const kolom = { digabung: "selesai", disetujui: "proses", dikerjakan: "proses" }[p.status] ?? "antre";
  const branch = letak && kolom === "proses" ? Object.entries(bacaAktif(letak, fitur)).find(([, id]) => id === p.id)?.[0] : null;
  const folder = branch ? daftarFolder(letak).slice(1).find((f) => f.branch === branch)?.jalur : null;
  const tahap = p.status === "dikerjakan" ? `Tahap ${r.tahap ?? "bangun"}` : tulisStatus(p).replace(/^./, (h) => h.toUpperCase());
  const status = folder ? `${tahap}, di folder ${path.basename(folder)}` : tahap;
  return kartu({ kolom, repo: p.repo, fitur, id: p.id, isi: p.isi, status, folder, letak, buka: folderPekerjaan(letak, fitur, p.id), aksi: letak ? aksiPr(p, r.tahap) : [], tanpaSesi: p.status === "disetujui" }, r);
}

// Tahap perencanaan, dan fitur yang rencananya belum memakai tabel urutan PR.
function kartuFitur(fitur, repo, letak, sampai) {
  const catatan = bacaPersetujuan(letak, fitur).gerbang;
  const r = rincian(letak, fitur, TANPA_PR);
  let belum = [1, 2, 3].filter((g) => g <= sampai).map((g) => ({ g, ...statusGerbang(letak, fitur, g) })).find((s) => !s.ok);
  const utama = branchUtama(bacaProfil(letak));
  const diUtama = [`origin/${utama}`, utama].map((ref) => {
    const isi = gitAtauNull(["show", `${ref}:${FOLDER_FITUR}/${fitur}/${FILE_PERSETUJUAN}`], letak);
    return isi && JSON.parse(isi).gerbang?.[sampai];
  }).filter(Boolean);
  const digabung = diUtama.length > 0;
  // Setelah digabung, kode di branch utama terus berubah karena fitur lain. Itu tidak membuka ulang gerbang 3 fitur ini, kecuali fiturnya sedang dikerjakan lagi di branch-nya.
  if (belum?.g === 3 && !branchSekarang(letak)?.includes(fitur) && diUtama.some((x) => x.pada === catatan[3]?.pada)) belum = undefined;
  const kolom = belum ? "proses" : digabung || sampai < 3 ? "selesai" : "proses";
  const status = belum
    ? catatan[belum.g] ? belum.alasan : `Tahap ${r.tahap ?? NAMA_GERBANG[belum.g].toLowerCase()}. Gerbang ${belum.g} belum disetujui`
    : sampai < 3 ? "Kebutuhan dan rencana disetujui" : digabung ? "Selesai, sudah digabung" : "Lolos gerbang 3, menunggu digabung";
  return kartu({ kolom, repo, fitur, id: sampai < 3 ? "Rencana" : "Fitur", isi: "", status, letak, buka: letak, aksi: belum?.g === 3 ? [catatan[3] || r.tahap === "review" ? "setujui" : "lanjutkan"] : [], tanpaSesi: !belum || (sampai === 3 && lolosGerbang3(letak, fitur, TANPA_PR)) }, r);
}

const adaDokumen = (letak, fitur) => fs.existsSync(path.join(letak, FOLDER_FITUR, fitur));
// Folder yang memuat dokumen terbaru fitur ini. Fitur yang disusun di foldernya sendiri belum ada di folder utama, atau di sana masih versi lama.
function letakDokumen(letak, fitur) {
  const khusus = folderFitur(letak, fitur);
  const calon = khusus && adaDokumen(khusus, fitur) ? khusus : null;
  if (!adaDokumen(letak, fitur)) return calon ?? daftarFolder(letak).find((f) => adaDokumen(f.jalur, fitur))?.jalur ?? letak;
  if (!calon) return letak;
  const [baru, lama] = [calon, letak].map((j) => bacaPersetujuan(j, fitur).gerbang);
  return !baru[1] || !baru[2] || baru[2].pada > (lama[2]?.pada ?? "") ? calon : letak;
}

export function susunPapan(akar, profil) {
  const { pusat, jalur } = repoPantauan(akar, profil);
  const namaPusat = pusat.profil.nama;
  const semua = [];
  const selesaiDibaca = new Set();
  const gabungan = [];
  for (const [nama, letak] of jalur) {
    for (const fitur of daftarFitur(letak)) {
      const dok = letakDokumen(letak, fitur);
      const disalin = fs.existsSync(path.join(dok, FOLDER_FITUR, fitur, "sumber.json"));
      const urutan = bacaUrutan(dok, fitur);
      // Fitur yang dokumennya ditulis di repo pasangan memakai nama repo menurut profil repo itu.
      const peta = petaRepo(dok, bacaProfil(dok), fitur).jalur;
      const namaPapan = (repo) => [...jalur].find(([, l]) => peta.has(repo) && samaRepo(l, peta.get(repo)))?.[0] ?? namaDiPeta(jalur, repo);
      const pakaiUrutan = urutan?.length && !salahUrutan(urutan, [...jalur.keys(), ...peta.keys()]).length;
      if (pakaiUrutan) {
        if (selesaiDibaca.has(fitur)) continue;
        selesaiDibaca.add(fitur);
        if (!disalin) semua.push(kartuFitur(fitur, nama, dok, 2));
        const pr = statusUrutan(dok, bacaProfil(dok), fitur, urutan).pr.map((p) => ({ ...p, repo: namaPapan(p.repo) }));
        semua.push(...pr.map((p) => kartuPr(fitur, p, p.repo === nama ? dok : jalur.get(p.repo))));
        gabungan.push(...pr.filter((p) => p.akhir && p.status === "siap").map((p) => ({ ...p, fitur })));
      } else if (!selesaiDibaca.has(fitur)) {
        // Catatan tanpa dokumen, misalnya dari worker temuan, tidak menjadi kartu kedua untuk fitur yang dokumennya ada di repo lain.
        if (!adaDokumen(dok, fitur) && [...jalur.values()].some((l) => adaDokumen(l, fitur))) continue;
        semua.push(kartuFitur(fitur, nama, dok, 3));
      }
    }
  }
  for (const t of semuaTemuan(akar, profil).daftar) {
    const letak = jalur.get(t.repo);
    const r = letak ? rincian(letak, t.fitur, t.id) : { langkah: [], sesi: null };
    const dikerjakan = letak && Object.values(bacaAktif(letak, t.fitur)).includes(t.id);
    const kolom = t.beres ? "selesai" : dikerjakan ? "proses" : "antre";
    semua.push(kartu({ kolom, repo: t.repo, fitur: t.fitur, id: t.id, isi: t.judul, jenis: t.jenis, sifat: t.sifat, asal: t.asal, tingkat: tingkatTemuan(t), ditemukan: t.ditemukan, status: `Temuan. ${keadaan(t)}`, letak, buka: folderPekerjaan(letak, t.fitur, t.id), aksi: !letak || t.beres || t.status === "selesai" ? [] : aksiMulai(dikerjakan).filter((a) => a !== "setujui"), tanpaSesi: t.status === "selesai" }, r));
  }
  const riwayat = [...jalur].flatMap(([repo, letak]) => bacaRiwayat(letak).map((r) => ({ ...r, repo }))).sort((a, b) => b.pada.localeCompare(a.pada));
  const koordinasi = ringkasKoordinasi(pusat.jalur);
  // Setelah pengguna menyetujui gerbang 3, atau PR-nya digabung, worker itu tidak menunggu apa pun lagi darinya.
  for (const w of koordinasi.worker.filter((x) => x.keadaan === "siap-manusia")) {
    const k = semua.find((x) => x.fitur === w.fitur && x.id === w.id);
    const kini = k?.kolom === "selesai" ? ["selesai", "selesai dan sudah digabung"] : k?.tanpaSesi && !adalahTemuan(k.id) ? ["disetujui", "sudah kamu setujui, belum digabung"] : null;
    if (!kini) continue;
    [w.keadaan, w.status] = kini;
    koordinasi.perlu = koordinasi.perlu.filter((x) => x.fitur !== w.fitur || x.pr !== w.id);
  }
  // Pekerjaan worker sudah selesai, jadi yang ditulis langkah pengguna, bukan tahap terakhirnya.
  for (const w of koordinasi.worker.filter((x) => x.keadaan === "siap-manusia")) {
    const k = semua.find((x) => x.fitur === w.fitur && x.id === w.id && x.kolom === "proses" && !x.tanpaSesi);
    if (k) Object.assign(k, { status: `Lolos uji dan review, menunggu setujui 3 darimu${k.folder ? ` di folder ${path.basename(k.folder)}` : ""}`, kabar: "", terputus: false });
  }
  // Giliran worker yang berhenti sebentar, misalnya menunggu test di latar, bukan berarti menunggu pengguna.
  for (const w of koordinasi.worker.filter((x) => x.keadaan === "jalan")) {
    const k = semua.find((x) => x.fitur === w.fitur && x.id === w.id);
    if (k && w.dilihat) k.kabar = "Menunggu izin darimu di sesinya";
    else if (k?.sesi?.keadaan === "menunggu") k.kabar = "Worker sedang bekerja";
  }
  for (const w of koordinasi.worker) {
    const k = semua.find((x) => x.fitur === w.fitur && x.id === w.id);
    if (k) k.aksi = w.keadaan === "siap-manusia" && !adalahTemuan(w.id) ? ["setujui"] : [];
  }
  // Syarat mulai di luar tabel urutan PR dilaporkan pewawancara. Tanpa ini kartunya menulis "bisa dimulai".
  for (const k of semua.filter((x) => x.kolom === "antre" && x.aksi?.length && !adalahTemuan(x.id))) {
    const syarat = syaratTerbuka(pusat.jalur, k.fitur);
    if (syarat.length) Object.assign(k, { aksi: [], status: `Belum boleh dimulai sebelum: ${syarat.join("; ")}` });
  }
  // Setelah semua bagian selesai, langkah berikutnya milik pengguna. Tanpa ini papan tampak selesai begitu saja.
  for (const p of gabungan.filter((x) => koordinasi.worker.some((w) => !w.wawancara && w.fitur === x.fitur && namaDiPeta(jalur, w.repo) === x.repo))) {
    const menahan = semua.filter((k) => k.fitur === p.fitur && k.sifat === "wajib" && k.kolom !== "selesai").map((k) => k.id);
    koordinasi.perlu.push({ fitur: p.fitur, pr: p.id, judul: "Periksa gabungannya", isi: `${menahan.length ? `Ditahan temuan wajib yang belum selesai: ${menahan.join(", ")}. ` : ""}Semua bagian ${p.repo} sudah digabung ke branch fitur. Buka Claude di folder ${path.basename(folderFitur(jalur.get(p.repo), p.fitur) ?? jalur.get(p.repo))}, lalu ketik perintah di bawah. Sesudahnya uji, review, dan setujui 3 untuk gabungannya.`, perintah: `/ena-lab-dev-kit:bangun ${p.fitur}` });
  }
  return { inti: namaPusat, pusat: pusat.jalur, jalur, kartu: semua, tugas: susunTugas(semua, koordinasi), github: susunPr(pusat.jalur, jalur, semua), riwayat, koordinasi };
}

const tandaKartu = (k) => (k.id === "Fitur" ? k.fitur : `${k.fitur} ${k.id}`);

// Bentuk teks untuk terminal.
export function papanTeks({ kartu: semua, tugas, github, koordinasi }) {
  const tulis = (k) => {
    const selesai = k.langkah.filter((l) => l.status === "selesai").length;
    const langkah = k.langkah.length && k.kolom === "proses" ? `, langkah selesai ${selesai} dari ${k.langkah.length}` : "";
    return `- ${KOLOM[k.kolom]}: ${tandaKartu(k)} (${k.repo})${k.isi ? ` ${k.isi}` : ""}: ${k.status}${langkah}${k.kabar ? `. ${k.terputus ? "TERPUTUS: " : ""}${k.kabar}` : ""}`;
  };
  return [teksKoordinasi(koordinasi), ...teksTugas(tugas, semua, tulis), ...teksPr(github)].filter(Boolean).join("\n");
}
