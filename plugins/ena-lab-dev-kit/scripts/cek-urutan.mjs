// Dipanggil jalankan-perintah.mjs sebelum bangun: node cek-urutan.mjs <fitur> [PR]
// Memilih PR yang dikerjakan, lalu menyiapkan branch-nya. Keluar dengan kode 1 menghentikan bangun,
// jadi PR tidak dimulai sebelum prasyaratnya digabung.
import { periksaRepo } from "./dokumen.mjs";
import { FOLDER_FITUR, Tolak, akarRepo, bacaPersetujuan, berkasDokumen, filePerubahan, git, gitAtauNull, jalankan, periksaNamaFitur, wajibProfil } from "./lib.mjs";
import { bentrokDengan, kabarBersamaan } from "./bersamaan.mjs";
import { siapkanBahan } from "./bahan-bersamaan.mjs";
import { folderBranch, pegangKunci } from "./folder.mjs";
import { asalPr, kabarTertinggal, periksaDokumenBaru, wajibAdaDokumen } from "./siapkan-branch.mjs";
import { branchPengumpul, branchTujuan, caraAmbilUtama, pakaiKumpul, tertinggalDariUtama, versiTerbaru } from "./alur.mjs";
import { kerjakanTemuan, temuanBranchIni } from "./cabang-temuan.mjs";
import { pusatKoordinasi, tugasFolderIni } from "./koordinasi-data.mjs";
import { syaratTerbuka } from "./sesi-wawancara.mjs";
import { adalahTemuan, keadaan, rapikanId, semuaTemuan, temuanMenahan, temuanMenahanRilis } from "./temuan.mjs";
import { adaKodeBaru, ambilTerbaru, bacaAktif, branchSekarang, catatAktif, catatanGagalAmbil, prBranchIni } from "./pr-aktif.mjs";
import { bacaUrutan, daftarStatus, jelaskanTunggu, petaRepo, pilihPr, statusUrutan } from "./urutan.mjs";

const daftarId = (daftar) => daftar.map((p) => p.id).join(", ");

// Branch tempat PR digabung, jadi pekerjaan PR tidak ditulis langsung di sana.
const diBranchInduk = (akar, profil, fitur) => {
  const branch = branchSekarang(akar);
  return (profil.branchUtama ?? ["main", "master"]).includes(branch) || (pakaiKumpul(akar, fitur) && branch === branchPengumpul(akar, fitur));
};

// PR akhir dikerjakan di branch pengumpul sendiri, setelah isinya lengkap dan memuat branch utama terbaru.
function siapkanAkhir(akar, profil, fitur, pr) {
  const kumpul = branchPengumpul(akar, fitur);
  const kode = filePerubahan(akar, "HEAD").filter((f) => !berkasDokumen(f));
  if (branchSekarang(akar) !== kumpul) {
    const lain = folderBranch(akar, kumpul);
    if (lain) throw new Tolak(`Semua bagian sudah digabung ke ${kumpul}, dan branch itu sedang terbuka di folder ${lain}. Buka Claude di sana, lalu ketik /ena-lab-dev-kit:bangun ${fitur}`);
    if (kode.length) throw new Tolak(`Semua bagian sudah digabung ke ${kumpul}, tetapi masih ada kode yang belum di-commit di sini: ${kode.slice(0, 5).join(", ")}. Commit atau simpan dulu.`);
    git(["switch", "--quiet", kumpul], akar);
    console.log(`Pindah ke branch ${kumpul}.`);
  }
  if (versiTerbaru(akar, kumpul) !== kumpul && gitAtauNull(["merge", "--quiet", "--ff-only", `origin/${kumpul}`], akar) === null) {
    throw new Tolak(`Branch ${kumpul} di komputer ini berbeda dari yang di server. Satukan dulu dengan: git pull`);
  }
  const jumlah = tertinggalDariUtama(akar, profil, "HEAD");
  if (jumlah) {
    throw new Tolak(`Semua bagian sudah jadi. Sebelum PR akhir, branch ${kumpul} perlu mengambil ${jumlah} commit terbaru dari branch utama, supaya yang diuji sama dengan yang nanti digabung. Jalankan di terminal:\n${caraAmbilUtama(akar, profil, fitur)}\nBila ada bentrok, minta Claude membantu menyelesaikannya, lalu kamu yang commit. Setelah itu ketik /ena-lab-dev-kit:bangun ${fitur} lagi.`);
  }
  catatAktif(akar, fitur, kumpul, pr.id);
  console.log(`PR AKHIR: semua bagian sudah terkumpul di ${kumpul}. Tidak ada fitur baru yang ditulis di sini. Langkah berikutnya uji, review, lalu setujui 3 untuk gabungannya.`);
}

// PR berikutnya adalah yang pertama di tabel yang prasyaratnya sudah digabung.
function pilihBerikutnya(akar, profil, fitur, s, selesai) {
  const { milikSendiri, pr } = s;
  const siap = milikSendiri.filter((p) => p.status === "siap");
  const aktif = Object.entries(bacaAktif(akar, fitur));
  const letakPr = (p) => aktif.find(([, id]) => id === p.id)?.[0];
  // Yang sedang dibuka di folder kerja lain dikerjakan terminal lain, jadi tidak diambil di sini.
  const diFolderLain = new Map(milikSendiri.filter((p) => p.status === "dikerjakan" && letakPr(p)).map((p) => [p.id, folderBranch(akar, letakPr(p))]).filter(([, f]) => f));
  const berjalan = milikSendiri.filter((p) => p.status === "dikerjakan" && !diFolderLain.has(p.id));
  const diBranchUtama = diBranchInduk(akar, profil, fitur);
  const mungkin = [...berjalan, ...siap];
  const kodeDiPengumpul = pakaiKumpul(akar, fitur) && branchSekarang(akar) === branchPengumpul(akar, fitur) && filePerubahan(akar, "HEAD").some((f) => !berkasDokumen(f));
  if (!selesai && mungkin.length > 1 && (kodeDiPengumpul || (!diBranchUtama && adaKodeBaru(akar, profil)))) {
    throw new Tolak(`Branch ini sudah berisi kode, tetapi belum tercatat untuk PR yang mana. Sebutkan sekali saja, misalnya: /ena-lab-dev-kit:bangun ${fitur} ${mungkin[0].id}\nPilihannya:\n${daftarStatus(mungkin)}`);
  }
  if (berjalan.length) {
    const letak = letakPr(berjalan[0]);
    if (letak && letak !== branchSekarang(akar)) {
      throw new Tolak(`${berjalan[0].id} ${berjalan[0].isi} masih dikerjakan di branch ${letak}. Pindah dulu dengan: git switch ${letak}\nUntuk mengerjakan PR lain bersamaan di terminal baru, ketik /ena-lab-dev-kit:paralel ${fitur}`);
    }
  }
  if (siap.length) return siap[0];
  if (milikSendiri.every((p) => p.status === "digabung")) throw new Tolak(`Semua PR di repo ini sudah digabung.\n${daftarStatus(pr)}`);
  const tunggu = [...new Set(milikSendiri.filter((p) => p.status !== "digabung").flatMap((p) => (p.status === "disetujui" ? [p.id] : p.tungguMulai)))];
  throw new Tolak(`Belum ada PR yang bisa dimulai di repo ini. Yang ditunggu:\n${jelaskanTunggu(tunggu, pr)}${[...diFolderLain].map(([id, f]) => `\n${id} sedang dikerjakan di folder ${f}.`).join("")}`);
}

// Worker yang pertanyaannya sudah dijawab harus kembali ke PR-nya, karena jawabannya bisa tentang temuan yang menahan itu.
// Penggabungannya tetap ditahan gabung-bagian.mjs selama temuannya masih wajib.
function jawabanDitunggu(akar, id) {
  try {
    const t = tugasFolderIni(akar);
    return t.id === id && t.data.tanya.some((q) => q.pr === id && q.jawaban);
  } catch {
    return false; // Bukan worker.
  }
}

// Branch baru dibuat dari branch utama terbaru, supaya prasyarat yang sudah digabung ikut terbawa.
function buatBranch(akar, profil, fitur, pr) {
  const awal = asalPr(akar, profil, fitur, pr);
  const { asal, tujuan, kumpul } = awal;
  periksaRepo(akar, fitur);
  // Dokumen fitur lain yang belum di-commit tetap di folder kerja dan tidak ikut branch baru.
  const belum = filePerubahan(akar, "HEAD").filter((f) => !berkasDokumen(f) || f.startsWith(`${FOLDER_FITUR}/${fitur}/`));
  // Kode yang belum di-commit boleh ikut pindah bila branch barunya dimulai dari commit yang sama.
  const samaTitik = kumpul && gitAtauNull(["rev-parse", "HEAD"], akar) === gitAtauNull(["rev-parse", asal], akar);
  if (belum.length && !samaTitik) throw new Tolak(`${pr.id} perlu branch baru, tetapi masih ada perubahan yang belum di-commit: ${belum.slice(0, 5).join(", ")}. Commit atau simpan dulu.`);
  wajibAdaDokumen(akar, fitur, pr, asal);
  git(["switch", "--quiet", "--no-track", "-c", tujuan, asal], akar);
  catatAktif(akar, fitur, tujuan, pr.id);
  console.log(`Branch baru dibuat untuk ${pr.id}: ${tujuan}, dari ${asal}.`);
  kabarTertinggal(akar, profil, fitur, awal);
  periksaDokumenBaru(akar, fitur);
}

jalankan(async () => {
  const fitur = periksaNamaFitur(process.argv[2]);
  const nama = process.argv[3];
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  const adaUrutan = bacaUrutan(akar, fitur) !== null;
  const diminta = adalahTemuan(nama) ? rapikanId(nama) : nama ? null : temuanBranchIni(akar, fitur);
  if (diminta) {
    const { sendiri, daftar } = semuaTemuan(akar, profil);
    const t = daftar.find((x) => x.id === diminta);
    if (!t) throw new Tolak(`Temuan ${diminta} tidak ditemukan. Daftarnya ada di TEMUAN.md.`);
    kerjakanTemuan(akar, profil, fitur, t, sendiri);
    return;
  }
  if (!adaUrutan) {
    console.log("Urutan PR: tidak bisa diperiksa otomatis, karena rencana.md belum punya kolom \"Mulai setelah\" dan \"Gabung setelah\". Periksa prasyaratnya di rencana.md dan sampaikan ke pengguna sebelum mulai.");
    return;
  }
  const gagal = catatanGagalAmbil(await ambilTerbaru(petaRepo(akar, profil, fitur).jalur));
  if (gagal) console.log(gagal);
  // Terminal lain bisa mengetik bangun pada saat yang sama. Yang belakangan menunggu, lalu melihat pilihan yang pertama.
  pegangKunci(akar, "urutan");
  const s = statusUrutan(akar, profil, fitur);
  const { pr, milikSendiri, sendiri } = s;
  if (!milikSendiri.length) throw new Tolak(`Rencana ini tidak punya PR untuk repo ${sendiri}.`);

  const diBranchIni = prBranchIni(akar, fitur, milikSendiri);
  const selesai = diBranchIni?.status === "digabung";
  if (nama && !pilihPr(milikSendiri, nama)) throw new Tolak(`"${nama}" bukan PR di repo ini. Pilihannya: ${daftarId(milikSendiri)}.`);
  const prDiminta = nama && pilihPr(milikSendiri, nama);
  const letakDiminta = prDiminta && Object.entries(bacaAktif(akar, fitur)).find(([, id]) => id === prDiminta.id)?.[0];
  const folderDiminta = letakDiminta && prDiminta.status !== "digabung" && letakDiminta !== branchSekarang(akar) ? folderBranch(akar, letakDiminta) : null;
  if (folderDiminta) throw new Tolak(`${prDiminta.id} sedang dikerjakan di folder ${folderDiminta}. Lanjutkan di sana, supaya tidak dikerjakan dua kali.`);
  const dipilih = nama ? pilihPr(milikSendiri, nama) : diBranchIni && !selesai ? diBranchIni : pilihBerikutnya(akar, profil, fitur, s, selesai);
  if (dipilih.status === "digabung") throw new Tolak(`${dipilih.id} sudah selesai dan digabung.\n${daftarStatus(pr)}`);
  if (dipilih.tungguMulai.length) {
    const lain = milikSendiri.filter((p) => p.status === "siap");
    throw new Tolak(`${dipilih.id} belum boleh dimulai. Yang ditunggu:\n${jelaskanTunggu(dipilih.tungguMulai, pr)}\n${lain.length ? `Yang bisa dikerjakan sekarang di repo ini: ${daftarId(lain)}.` : "Belum ada PR lain yang bisa dimulai di repo ini."}`);
  }

  // Prasyarat dari repo yang sama harus sudah ada di branch ini, bukan hanya di branch utama.
  const diSini = bacaPersetujuan(akar, fitur).pr ?? {};
  const tertinggal = dipilih.mulai.some((d) => pr.find((p) => p.id === d).repo === sendiri && !diSini[d]);
  const branch = branchSekarang(akar);
  if (!branch) throw new Tolak("Repo sedang tidak berada di branch mana pun.");
  if (dipilih.akhir) siapkanAkhir(akar, profil, fitur, dipilih);
  else if (selesai || tertinggal || diBranchInduk(akar, profil, fitur)) buatBranch(akar, profil, fitur, dipilih);
  else {
    if (diBranchIni && diBranchIni.id !== dipilih.id) console.log(`Branch ini tadinya dicatat untuk ${diBranchIni.id}, sekarang untuk ${dipilih.id}.`);
    catatAktif(akar, fitur, branch, dipilih.id);
  }
  const temuan = semuaTemuan(akar, profil);
  const menahan = temuanMenahan(akar, temuan.daftar, fitur, dipilih.id);
  const milikRepoIni = menahan.find((t) => t.repo === temuan.sendiri);
  if (milikRepoIni && jawabanDitunggu(akar, dipilih.id)) {
    console.log(`Temuan yang masih menahan penggabungan ${dipilih.id}:\n${menahan.map((t) => `- ${t.id} ${t.judul}. ${keadaan(t)}.`).join("\n")}\nIkuti dulu JAWABAN PENGGUNA. Sifat temuan hanya diubah bila jawabannya mengizinkan itu dengan jelas.`);
  } else if (milikRepoIni) {
    kerjakanTemuan(akar, profil, fitur, milikRepoIni, temuan.sendiri);
    return;
  }
  else if (menahan.length) console.log(`${dipilih.id} belum bisa lolos gerbang 3 sampai temuan ini beres:\n${menahan.map((t) => `- ${t.id} ${t.judul}, diperbaiki di repo ${t.repo}. ${keadaan(t)}.`).join("\n")}`);
  const titipan = temuan.daftar.filter((t) => t.sifat === "wajib" && !t.beres && t.repo === temuan.sendiri && !menahan.includes(t) && t.fitur === fitur && !milikSendiri.some((p) => p.id === t.pr));
  if (titipan.length) console.log(`Ditunggu repo lain, sampaikan ke pengguna:\n${titipan.map((t) => `- ${t.id} ${t.judul}. Kerjakan dengan: /ena-lab-dev-kit:bangun ${fitur} ${t.id}`).join("\n")}`);
  const rilis = temuanMenahanRilis(akar, temuan.daftar, fitur, dipilih.id).filter((t) => !titipan.includes(t));
  if (rilis.length) console.log(`MENAHAN PR AKHIR, bukan ${dipilih.id}:\n${rilis.map((t) => `- ${t.id} (${t.repo}) ${t.judul}. ${keadaan(t)}.${t.status === "selesai" ? "" : ` Bisa dikerjakan terpisah dengan: /ena-lab-dev-kit:koordinasi ${t.id}`}`).join("\n")}`);
  const syarat = syaratTerbuka(pusatKoordinasi(akar, profil), fitur);
  if (syarat.length) console.log(`SYARAT MULAI yang belum dipastikan. Tanyakan ke pengguna sebelum menulis kode:\n${syarat.map((x) => `- ${x}`).join("\n")}`);
  console.log(`PR yang dikerjakan: ${dipilih.id} ${dipilih.isi}`);
  if (dipilih.status === "disetujui") console.log(`${dipilih.id} sudah lolos gerbang 3 dan tinggal digabung di GitHub. Setelah digabung, ketik bangun lagi untuk PR berikutnya. Bila kodenya masih diubah, setujui 3 perlu diulang.`);
  if (dipilih.status === "disetujui" && !dipilih.akhir) {
    const tujuan = versiTerbaru(akar, branchTujuan(akar, profil, fitur, dipilih.id));
    const bentrok = bentrokDengan(akar, tujuan);
    if (bentrok.length) console.log(`${dipilih.id} sekarang BENTROK dengan ${tujuan} di: ${bentrok.join(", ")}. Pengguna menjalankan git merge ${tujuan}, lalu bantu menyelesaikan bentroknya. Setelah di-commit, ulangi uji, review, dan setujui 3.`);
  }
  const sudah = pr.filter((p) => p.status === "digabung").map((p) => p.id);
  const kabar = kabarBersamaan(akar, fitur, dipilih.id, sudah);
  if (kabar) console.log(kabar);
  // Hanya pasangan yang belum pernah diperiksa, misalnya karena PR ini dimulai tanpa lewat perintah paralel.
  const bahan = dipilih.akhir || dipilih.status === "disetujui" ? "" : siapkanBahan(akar, { ...dipilih, fitur, jalur: akar }, { selesai: sudah, hanyaBaru: true });
  if (bahan) console.log(bahan);
  if (dipilih.tungguGabung.length) console.log(`Boleh dibangun sekarang, tetapi baru boleh digabung setelah:\n${jelaskanTunggu(dipilih.tungguGabung, pr)}`);
  const bisaBersamaan = milikSendiri.filter((p) => p.status === "siap" && p.id !== dipilih.id && !p.akhir);
  if (bisaBersamaan.length) console.log(`BISA BERSAMAAN: ${daftarId(bisaBersamaan)} tidak menunggu ${dipilih.id}. Untuk mengerjakannya di terminal lain, pengguna mengetik /ena-lab-dev-kit:paralel ${fitur}`);
  console.log(`Status semua PR:\n${daftarStatus(statusUrutan(akar, profil, fitur).pr)}`);
});
