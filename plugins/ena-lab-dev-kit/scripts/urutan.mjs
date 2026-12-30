// Urutan PR sebuah fitur, dibaca dari tabel "Urutan kerja" di rencana.md, beserta statusnya di setiap repo.
import fs from "node:fs";
import path from "node:path";
import { FILE_PERSETUJUAN, FILE_SUMBER, FOLDER_FITUR, bacaJson, bacaPersetujuan, bacaProfil, gitAtauNull } from "./lib.mjs";
import { repoTerkait } from "./pasangan.mjs";
import { pakaiKumpul, refPengumpul, tambahAkhir } from "./alur.mjs";
import { bacaAktif } from "./pr-aktif.mjs";
import { catatanPr } from "./sumber.mjs";

const KOLOM = { id: "pr", repo: "repo", isi: "isi", mulai: "mulai setelah", gabung: "gabung setelah" };
const POLA_ID = /^[A-Z][A-Z0-9]{0,7}-\d+$/;
export const CONTOH_KOLOM = "| PR | Repo | Isi | Kriteria | Mulai setelah | Gabung setelah | Sakelar |";

const sel = (baris) => baris.trim().replace(/^\||\|$/g, "").split("|").map((s) => s.replace(/[`*]/g, "").trim());

// Mengembalikan null bila rencana belum memakai kolom urutan, misalnya rencana dari versi dev-kit lama.
export function bacaUrutan(akar, fitur) {
  const file = path.join(akar, FOLDER_FITUR, fitur, "rencana.md");
  if (!fs.existsSync(file)) return null;
  const baris = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n").split("\n");
  for (let i = 0; i < baris.length; i++) {
    if (!baris[i].trim().startsWith("|")) continue;
    const judul = sel(baris[i]).map((s) => s.toLowerCase());
    const letak = Object.fromEntries(Object.entries(KOLOM).map(([k, n]) => [k, judul.indexOf(n)]));
    if (Object.values(letak).includes(-1)) continue;
    const pr = [];
    for (let j = i + 2; baris[j]?.trim().startsWith("|"); j++) {
      const isi = sel(baris[j]);
      const daftar = (k) => (isi[letak[k]] ?? "").split(/[,\s]+/).filter((s) => s && s !== "-");
      if (isi.some(Boolean)) pr.push({ id: isi[letak.id] ?? "", repo: isi[letak.repo] ?? "", isi: isi[letak.isi] ?? "", kriteria: isi[judul.indexOf("kriteria")] ?? "", mulai: daftar("mulai"), gabung: daftar("gabung") });
    }
    return pr;
  }
  return null;
}

// Nama repo di tabel mengikuti project inti: nama di profilnya sendiri, dan nama pasangan di repoTerkait-nya.
export function petaRepo(akar, profil, fitur) {
  const fileSumber = path.join(akar, FOLDER_FITUR, fitur, FILE_SUMBER);
  if (!fs.existsSync(fileSumber)) {
    return { sendiri: profil.nama, jalur: new Map([[profil.nama, akar], ...repoTerkait(akar, profil).filter((r) => r.ada).map((r) => [r.nama, r.jalur])]) };
  }
  const induk = repoTerkait(akar, profil).find((r) => r.induk && r.ada);
  const profilInduk = induk && bacaProfil(induk.jalur);
  const saudara = profilInduk ? repoTerkait(induk.jalur, profilInduk) : [];
  const asli = (p) => (fs.existsSync(p) ? fs.realpathSync(p) : p);
  const sendiri = bacaJson(fileSumber).repo ?? saudara.find((r) => asli(r.jalur) === asli(akar))?.nama ?? profil.nama;
  const jalur = new Map(saudara.filter((r) => r.ada).map((r) => [r.nama, r.jalur]));
  if (profilInduk) jalur.set(profilInduk.nama, induk.jalur);
  jalur.set(sendiri, akar);
  return { sendiri, jalur };
}

// Mengembalikan daftar kesalahan pada tabelnya.
export function salahUrutan(pr, namaRepo) {
  const salah = [];
  const id = new Set(pr.map((p) => p.id));
  if (!pr.length) salah.push("tabelnya masih kosong");
  if (id.size !== pr.length) salah.push("ada nama PR yang sama");
  for (const p of pr) {
    if (!POLA_ID.test(p.id)) salah.push(`nama PR "${p.id}" harus seperti BE-1`);
    if (!namaRepo.includes(p.repo)) salah.push(`${p.id}: repo "${p.repo}" tidak dikenal. Pilihannya: ${namaRepo.join(", ")}`);
    for (const d of [...p.mulai, ...p.gabung]) if (!id.has(d)) salah.push(`${p.id}: "${d}" bukan nama PR di tabel ini. Tulis nama PR, atau "-" bila tidak menunggu`);
  }
  if (salah.length) return salah;
  // Setiap putaran mengeluarkan PR yang prasyaratnya sudah keluar. Yang tersisa berarti saling menunggu.
  let sisa = pr;
  for (;;) {
    const tertahan = sisa.filter((p) => [...p.mulai, ...p.gabung].some((d) => sisa.some((s) => s.id === d)));
    if (tertahan.length === sisa.length) break;
    sisa = tertahan;
  }
  return sisa.length ? [`${sisa.map((p) => p.id).join(", ")} saling menunggu, jadi tidak ada yang bisa selesai`] : [];
}

// PR dianggap digabung bila catatan persetujuannya sudah ada di branch tujuannya, yaitu branch utama atau branch pengumpul. Cara ini juga berlaku untuk squash merge.
function catatanDigabung(jalur, fitur, refTambahan = []) {
  const utama = bacaProfil(jalur)?.branchUtama?.[0] ?? "main";
  const file = `${FOLDER_FITUR}/${fitur}/${FILE_PERSETUJUAN}`;
  return Object.assign({}, ...[utama, `origin/${utama}`, ...refTambahan].map((ref) => {
    const isi = gitAtauNull(["show", `${ref}:${file}`], jalur);
    return isi ? JSON.parse(isi).pr ?? {} : {};
  }));
}

// Menambahkan status ke setiap PR: digabung, disetujui, dikerjakan, siap, menunggu, atau tidak diketahui.
export function statusUrutan(akar, profil, fitur, asli = bacaUrutan(akar, fitur)) {
  const kumpul = pakaiKumpul(akar, fitur);
  const pr = kumpul && asli.length ? tambahAkhir(asli) : asli;
  const { sendiri, jalur } = petaRepo(akar, profil, fitur);
  const digabung = new Map();
  const diUtama = new Map();
  const disetujui = new Map();
  const dikerjakan = new Set();
  for (const [nama, letak] of jalur) {
    diUtama.set(nama, catatanDigabung(letak, fitur));
    digabung.set(nama, kumpul ? catatanDigabung(letak, fitur, refPengumpul(letak, fitur)) : diUtama.get(nama));
    disetujui.set(nama, { ...catatanPr(letak, fitur), ...bacaPersetujuan(letak, fitur).pr });
    for (const id of Object.values(bacaAktif(letak, fitur))) dikerjakan.add(id);
  }
  const dasar = new Map(pr.map((p) => [p.id, !jalur.has(p.repo) ? "tidak diketahui" : (p.akhir ? diUtama : digabung).get(p.repo)[p.id] ? "digabung" : disetujui.get(p.repo)[p.id] ? "disetujui" : "belum"]));
  const belumDigabung = (daftar) => daftar.filter((d) => dasar.get(d) !== "digabung");
  const lengkap = pr.map((p) => {
    const tungguMulai = belumDigabung(p.mulai);
    const tungguGabung = belumDigabung([...new Set([...p.mulai, ...p.gabung])]);
    const s = dasar.get(p.id);
    return { ...p, tungguMulai, tungguGabung, status: s === "belum" ? (tungguMulai.length ? "menunggu" : dikerjakan.has(p.id) ? "dikerjakan" : "siap") : s };
  });
  return { sendiri, jalur, pr: lengkap, milikSendiri: lengkap.filter((p) => p.repo === sendiri) };
}

const TULISAN = {
  digabung: "selesai, sudah digabung",
  disetujui: "lolos gerbang 3, belum digabung",
  dikerjakan: "sedang dikerjakan",
  siap: "bisa dimulai",
  "tidak diketahui": "statusnya tidak bisa diperiksa karena repo-nya tidak ditemukan",
};
export const tulisStatus = (p) => TULISAN[p.status] ?? `menunggu ${p.tungguMulai.join(", ")}`;

export const daftarStatus = (pr) =>
  pr.map((p) => `- ${p.id} (${p.repo}) ${p.isi}: ${tulisStatus(p)}${p.status !== "digabung" && p.tungguGabung.length > p.tungguMulai.length ? `; baru boleh digabung setelah ${p.tungguGabung.join(", ")}` : ""}`).join("\n");

// Menjelaskan prasyarat yang belum jadi, beserta tindakan yang diperlukan.
export function jelaskanTunggu(daftar, semua) {
  return daftar.map((id) => {
    const p = semua.find((s) => s.id === id);
    const tindakan = {
      disetujui: `sudah lolos gerbang 3 di repo ${p.repo}, tinggal digabung di GitHub`,
      dikerjakan: `sedang dikerjakan di repo ${p.repo}`,
      "tidak diketahui": `tidak bisa diperiksa karena repo ${p.repo} tidak ditemukan di komputer ini`,
    }[p.status] ?? `belum selesai di repo ${p.repo}`;
    return `- ${id} ${p.isi}: ${tindakan}.`;
  }).join("\n");
}

export const pilihPr = (milikSendiri, nama) => milikSendiri.find((p) => p.id.toLowerCase() === nama.toLowerCase()) ?? null;
