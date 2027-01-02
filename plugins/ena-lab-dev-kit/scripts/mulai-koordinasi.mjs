// Memberi pekerjaan ke worker: seluruh fitur, satu PR, atau satu temuan, di project mana pun yang sudah dikenal.
// Dipakai koordinasi.mjs saat pengguna mengetik perintahnya, dan tugaskan.mjs saat Claude di sesi koordinator menjalankan permintaannya.
import { catatWawancara, syaratTerbuka } from "./sesi-wawancara.mjs";
import { pakaiKumpul } from "./alur.mjs";
import { identitas } from "./dokumen.mjs";
import { catatRiwayat } from "./kemajuan.mjs";
import { JENIS_TANYA, bacaKoordinasi, ubahKoordinasi } from "./koordinasi-data.mjs";
import { Tolak, bacaProfil, periksaNamaFitur, statusGerbang } from "./lib.mjs";
import { lingkunganKini } from "./pekerja.mjs";
import { ambilTerbaru, catatanGagalAmbil } from "./pr-aktif.mjs";
import { cariPekerjaan, folderIniProyek, kenalkanProyek, wajibAsalFitur } from "./proyek.mjs";
import { putar } from "./putar.mjs";
import { ringkasKoordinasi, teksKoordinasi } from "./ringkas-koordinasi.mjs";
import { daftarRepo, keadaan } from "./temuan.mjs";
import { penghalangLanjut } from "./folder-kerja.mjs";
import { bacaUrutan, daftarStatus, jelaskanTunggu, petaRepo, pilihPr, statusUrutan } from "./urutan.mjs";

const KRUSIAL = Object.values(JENIS_TANYA).slice(0, 5).map((t) => t.toLowerCase()).join(", ");
const izinFitur = (kumpul, utama) => [
  "Yang kamu izinkan untuk fitur ini, sampai mode dimatikan:",
  "- worker commit dan push di branch PR-nya sendiri",
  kumpul ? "- PR yang lolos lint, test, uji, dan review digabung otomatis ke branch fitur" : "- PR yang lolos dibuatkan pull request draf di GitHub, lalu menunggu setujui 3 darimu, karena fitur ini langsung ke branch utama",
  `Yang tetap hanya kamu: menggabungkan ke ${utama}, dan menjawab hal krusial (${KRUSIAL}).`,
].join("\n");
const izinTemuan = (id) => `Yang kamu izinkan: worker commit dan push di branch perbaikan ${id} saja, lalu membuat pull request-nya bila tujuannya branch utama. Menggabungkannya tetap kamu, dan hal krusial tetap ditanyakan (${KRUSIAL}).`;

function periksaPenyetuju(email, jalur) {
  for (const [repo, letak] of jalur) {
    const boleh = bacaProfil(letak)?.penyetuju?.[3] ?? [];
    if (boleh.length && !boleh.some((e) => e.toLowerCase() === email.toLowerCase())) throw new Tolak(`${email} tidak terdaftar sebagai penyetuju gerbang 3 di ${repo}, jadi tidak bisa memberi izin penggabungan otomatis.`);
  }
}

// Sesi hanya terlihat dari akun yang memulainya. Bila akunnya diganti diam-diam, worker yang masih hidup dikira mati dan dimulai dua kali.
function akunWorker(lama, fitur) {
  const lingkungan = lingkunganKini();
  const akunLama = lama?.lingkungan?.CLAUDE_CONFIG_DIR ?? null;
  if (lama?.aktif && akunLama !== lingkungan.CLAUDE_CONFIG_DIR && Object.values(lama.pr).some((t) => t.idLatar && !t.ditutup)) {
    lingkungan.CLAUDE_CONFIG_DIR = akunLama;
    console.log(`Worker tetap memakai akun Claude yang memulainya (${akunLama ?? "akun bawaan"}). Untuk memindahkannya ke akun ini, ketik /ena-lab-dev-kit:koordinasi berhenti, lalu /ena-lab-dev-kit:koordinasi ${fitur}`);
  }
  return lingkungan;
}

const TERPENUHI = "--syarat-terpenuhi";

// PR yang disebut harus bisa dimulai sekarang, supaya permintaannya tidak menunggu diam-diam.
function periksaPr(s, fitur, id, sudah, bekasWorker) {
  const p = pilihPr(s.pr, id);
  if (!p) throw new Tolak(`${id} tidak ada di rencana. Pilihannya: ${s.pr.map((x) => x.id).join(", ")}`);
  if (p.akhir) throw new Tolak(`${p.id} adalah gabungan semua bagian, jadi diperiksa kamu sendiri dengan /ena-lab-dev-kit:bangun`);
  if (sudah) return p;
  if (p.status === "menunggu") throw new Tolak(`${p.id} belum boleh dimulai. Yang ditunggu:\n${jelaskanTunggu(p.tungguMulai, s.pr)}`);
  if (p.status === "dikerjakan") {
    const sebab = penghalangLanjut(s.jalur.get(p.repo), fitur, p.id, { bekasWorker });
    if (sebab) throw new Tolak(`${p.id} sudah dimulai, dan belum bisa diteruskan worker: ${sebab}.`);
    return p;
  }
  if (p.status !== "siap") throw new Tolak(`${p.id} ${{ digabung: "sudah selesai dan digabung", disetujui: "sudah lolos gerbang 3, tinggal digabung" }[p.status] ?? "belum bisa dimulai"}.`);
  return p;
}

// kata: "[project] <fitur> [PR]" atau "[project] <temuan>". arahan: kesepakatan dari percakapan yang tidak tertulis di dokumen mana pun.
// --syarat-terpenuhi: pengguna sudah memastikan syarat mulai yang dilaporkan pewawancara.
export async function mulaiKoordinasi(kataAsli, { arahan = null } = {}) {
  const kata = kataAsli.filter((k) => k !== TERPENUHI);
  const sini = folderIniProyek(process.cwd());
  const { proyek, fitur, id, temuan } = cariPekerjaan(kata, sini && kenalkanProyek(sini).pusat);
  const { pusat } = proyek;
  periksaNamaFitur(fitur);
  const profil = bacaProfil(pusat);
  const lama = bacaKoordinasi(pusat)[fitur];
  let asal = pusat;
  if (temuan) {
    if (temuan.beres) throw new Tolak(`${id} ${temuan.judul}: ${keadaan(temuan).toLowerCase()}.`);
    if (temuan.status === "selesai") throw new Tolak(`${id} ${temuan.judul} sudah diperbaiki di repo ${temuan.repo}, tinggal digabung.`);
    const { jalur } = daftarRepo(pusat, profil);
    if (!jalur.has(temuan.repo)) throw new Tolak(`Repo ${temuan.repo} tidak ditemukan di komputer ini.`);
    asal = jalur.get(temuan.repo);
  } else {
    asal = wajibAsalFitur(pusat, fitur);
    for (const g of [1, 2]) {
      const s = statusGerbang(asal, fitur, g);
      if (!s.ok) throw new Tolak(`${s.alasan} Worker baru boleh jalan setelah kebutuhan dan rencananya kamu setujui.`);
    }
    if (!bacaUrutan(asal, fitur)?.length) throw new Tolak("rencana.md belum punya tabel urutan PR, jadi pekerjaannya tidak bisa dibagi.");
  }
  const syarat = temuan ? [] : syaratTerbuka(pusat, fitur);
  if (syarat.length && !kataAsli.includes(TERPENUHI)) {
    throw new Tolak(`${fitur} belum boleh dimulai. Menurut wawancaranya, ini harus sudah terpenuhi dan tidak bisa diperiksa skrip:\n${syarat.map((s) => `- ${s}`).join("\n")}\nTanyakan ke pengguna. Bila pengguna memastikan semuanya sudah terpenuhi, ulangi dengan tambahan ${TERPENUHI}.`);
  }
  const { oleh, email } = identitas(asal);
  const jalur = temuan ? new Map([[temuan.repo, asal]]) : petaRepo(asal, bacaProfil(asal), fitur).jalur;
  if (!temuan) periksaPenyetuju(email, jalur);
  const gagal = catatanGagalAmbil(await ambilTerbaru(jalur));
  if (gagal) console.log(gagal);
  const status = () => statusUrutan(asal, bacaProfil(asal), fitur);
  let nomor = temuan?.id ?? null;
  if (!temuan) {
    const s = status();
    const hilang = [...new Set(s.pr.map((p) => p.repo))].filter((r) => !jalur.has(r));
    if (hilang.length) throw new Tolak(`Repo ${hilang.join(", ")} tidak ditemukan di komputer ini.`);
    if (id) nomor = periksaPr(s, fitur, id, Boolean(lama?.aktif && lama.pr[id]), Boolean(lama?.pr[id]?.folder)).id;
  }
  const lingkungan = akunWorker(lama, fitur);
  if (syarat.length) catatWawancara(pusat, fitur, { syaratTerpenuhi: new Date().toISOString() });
  const pertama = !lama?.aktif;
  // Tugas yang sudah selesai atau dihentikan di mode sebelumnya dilepas, supaya yang disebut lagi benar-benar dikerjakan.
  ubahKoordinasi(pusat, fitur, (d) => {
    const semua = nomor ? !pertama && d.semua !== false : true;
    Object.assign(d, { aktif: true, semua, oleh, email, mulai: d.mulai ?? new Date().toISOString(), lingkungan, pilih: [...new Set([...(pertama ? [] : d.pilih ?? []), ...(nomor ? [nomor] : [])])] });
    if (nomor && arahan) d.arahan = { ...d.arahan, [nomor]: arahan };
  });
  if (pertama || (nomor && !lama.pilih?.includes(nomor))) {
    catatRiwayat(asal, { fitur, pr: nomor ?? "-", teks: nomor ? "Diserahkan ke worker" : "Mode koordinasi dinyalakan" });
    console.log(temuan ? `${nomor} ${temuan.judul} DISERAHKAN KE WORKER di repo ${temuan.repo} (${proyek.nama}).\n${izinTemuan(nomor)}\n`
      : `MODE KOORDINASI MENYALA untuk ${fitur}${nomor ? `, hanya ${nomor}` : ""} (${proyek.nama}).\n${izinFitur(pakaiKumpul(asal, fitur), bacaProfil(asal).branchUtama?.[0] ?? "main")}\n`);
  }
  const kabar = putar(pusat, fitur, { ulangi: true });
  if (kabar.length) console.log(kabar.join("\n"));
  const d = bacaKoordinasi(pusat)[fitur];
  if (nomor && !d.pr[nomor]) console.log(`${nomor} menunggu giliran, karena repo-nya sedang dipakai worker lain untuk fitur ini.`);
  console.log(teksKoordinasi(ringkasKoordinasi(pusat)));
  if (!temuan) console.log(`Status semua PR:\n${daftarStatus(status().pr)}`);
  return { proyek, fitur, id: nomor };
}
