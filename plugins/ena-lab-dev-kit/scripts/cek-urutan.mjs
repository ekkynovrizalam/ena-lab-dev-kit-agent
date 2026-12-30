// Dipanggil jalankan-perintah.mjs sebelum bangun: node cek-urutan.mjs <fitur> [PR]
// Memilih PR yang dikerjakan, lalu menyiapkan branch-nya. Keluar dengan kode 1 menghentikan bangun,
// jadi PR tidak dimulai sebelum prasyaratnya digabung.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { periksaRepo } from "./dokumen.mjs";
import { FILE_PERSETUJUAN, FOLDER_FITUR, Tolak, akarRepo, bacaPersetujuan, berkasDokumen, filePerubahan, git, gitAtauNull, jalankan, periksaNamaFitur, wajibProfil } from "./lib.mjs";
import { branchPengumpul, branchTujuan, caraAmbilUtama, pakaiKumpul, tertinggalDariUtama, versiTerbaru } from "./alur.mjs";
import { branchFitur, branchSerupa } from "./nama-branch.mjs";
import { kerjakanTemuan, temuanBranchIni } from "./cabang-temuan.mjs";
import { adalahTemuan, keadaan, rapikanId, semuaTemuan, temuanMenahan } from "./temuan.mjs";
import { adaKodeBaru, ambilTerbaru, bacaAktif, branchSekarang, catatAktif, catatanGagalAmbil, prBranchIni } from "./pr-aktif.mjs";
import { bacaUrutan, daftarStatus, jelaskanTunggu, petaRepo, pilihPr, statusUrutan } from "./urutan.mjs";

const daftarId = (daftar) => daftar.map((p) => p.id).join(", ");

const adaRef = (akar, r) => gitAtauNull(["rev-parse", "--verify", r], akar) !== null;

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
  const berjalan = milikSendiri.filter((p) => p.status === "dikerjakan");
  const diBranchUtama = diBranchInduk(akar, profil, fitur);
  const mungkin = [...berjalan, ...siap];
  const kodeDiPengumpul = pakaiKumpul(akar, fitur) && branchSekarang(akar) === branchPengumpul(akar, fitur) && filePerubahan(akar, "HEAD").some((f) => !berkasDokumen(f));
  if (!selesai && mungkin.length > 1 && (kodeDiPengumpul || (!diBranchUtama && adaKodeBaru(akar, profil)))) {
    throw new Tolak(`Branch ini sudah berisi kode, tetapi belum tercatat untuk PR yang mana. Sebutkan sekali saja, misalnya: /ena-lab-dev-kit:bangun ${fitur} ${mungkin[0].id}\nPilihannya:\n${daftarStatus(mungkin)}`);
  }
  if (berjalan.length) {
    const letak = Object.entries(bacaAktif(akar, fitur)).find(([, id]) => id === berjalan[0].id)?.[0];
    if (letak && letak !== branchSekarang(akar)) {
      throw new Tolak(`${berjalan[0].id} ${berjalan[0].isi} masih dikerjakan di branch ${letak}. Pindah dulu dengan: git switch ${letak}`);
    }
  }
  if (siap.length) return siap[0];
  if (milikSendiri.every((p) => p.status === "digabung")) throw new Tolak(`Semua PR di repo ini sudah digabung.\n${daftarStatus(pr)}`);
  const tunggu = [...new Set(milikSendiri.filter((p) => p.status !== "digabung").flatMap((p) => (p.status === "disetujui" ? [p.id] : p.tungguMulai)))];
  throw new Tolak(`Belum ada PR yang bisa dimulai di repo ini. Yang ditunggu:\n${jelaskanTunggu(tunggu, pr)}`);
}

// Branch baru dibuat dari branch utama terbaru, supaya prasyarat yang sudah digabung ikut terbawa.
function buatBranch(akar, profil, fitur, pr) {
  const induk = branchTujuan(akar, profil, fitur, pr.id);
  const kumpul = pakaiKumpul(akar, fitur);
  // Dokumennya bisa ditulis di branch dengan nama lain. Isinya dijadikan awal branch pengumpul.
  if (kumpul && ![`refs/heads/${induk}`, `refs/remotes/origin/${induk}`].some((r) => adaRef(akar, r))) {
    if (adaKodeBaru(akar, profil)) throw new Tolak(`Branch ${induk} untuk mengumpulkan PR belum ada, dan branch ini sudah berisi kode. Buat dari commit terakhir sebelum kodenya dengan: git branch ${induk} <commit>`);
    git(["branch", "--no-track", induk], akar);
    console.log(`Branch ${induk} dibuat untuk mengumpulkan semua PR fitur ini.`);
  }
  const asal = versiTerbaru(akar, induk);
  const tujuan = branchFitur(akar, profil, fitur, pr.id);
  const lama = branchSerupa(akar, profil, tujuan);
  if (lama) throw new Tolak(`Branch untuk ${pr.id} sudah ada. Pindah dulu dengan: git switch ${lama}`);
  periksaRepo(akar, fitur);
  // Dokumen fitur lain yang belum di-commit tetap di folder kerja dan tidak ikut branch baru.
  const belum = filePerubahan(akar, "HEAD").filter((f) => !berkasDokumen(f) || f.startsWith(`${FOLDER_FITUR}/${fitur}/`));
  // Kode yang belum di-commit boleh ikut pindah bila branch barunya dimulai dari commit yang sama.
  const samaTitik = kumpul && gitAtauNull(["rev-parse", "HEAD"], akar) === gitAtauNull(["rev-parse", asal], akar);
  if (belum.length && !samaTitik) throw new Tolak(`${pr.id} perlu branch baru, tetapi masih ada perubahan yang belum di-commit: ${belum.slice(0, 5).join(", ")}. Commit atau simpan dulu.`);
  if (!adaRef(akar, `${asal}:${FOLDER_FITUR}/${fitur}/${FILE_PERSETUJUAN}`)) {
    throw new Tolak(`${pr.id} perlu branch baru, tetapi dokumen fitur ini belum ada di ${asal}. Gabungkan PR yang sedang berjalan dulu.`);
  }
  git(["switch", "--quiet", "--no-track", "-c", tujuan, asal], akar);
  catatAktif(akar, fitur, tujuan, pr.id);
  console.log(`Branch baru dibuat untuk ${pr.id}: ${tujuan}, dari ${asal}.`);
  const jumlah = kumpul ? tertinggalDariUtama(akar, profil, asal) : 0;
  if (jumlah) console.log(`PERHATIKAN: ${induk} tertinggal ${jumlah} commit dari branch utama. Sebaiknya diambil sekarang selagi sedikit. Sampaikan perintah ini ke pengguna:\n${caraAmbilUtama(akar, profil, fitur)}\ngit switch ${tujuan}\ngit merge ${induk}`);
  // Dokumen di branch utama bisa lebih lama daripada yang baru diperiksa.
  const folder = path.dirname(fileURLToPath(import.meta.url));
  for (const skrip of [["sinkron.mjs", fitur], ["cek-gerbang.mjs", "2", fitur]]) {
    const r = spawnSync(process.execPath, [path.join(folder, skrip[0]), ...skrip.slice(1)], { cwd: akar, encoding: "utf8" });
    if (r.status !== 0) throw new Tolak(`Dokumen di branch ini perlu diperbarui.\n${r.stdout.trim()}`);
    if (skrip[0] === "sinkron.mjs" && r.stdout.trim()) console.log(r.stdout.trim());
  }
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
  const s = statusUrutan(akar, profil, fitur);
  const { pr, milikSendiri, sendiri } = s;
  if (!milikSendiri.length) throw new Tolak(`Rencana ini tidak punya PR untuk repo ${sendiri}.`);

  const diBranchIni = prBranchIni(akar, fitur, milikSendiri);
  const selesai = diBranchIni?.status === "digabung";
  if (nama && !pilihPr(milikSendiri, nama)) throw new Tolak(`"${nama}" bukan PR di repo ini. Pilihannya: ${daftarId(milikSendiri)}.`);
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
  const menahan = temuanMenahan(temuan.daftar, fitur, dipilih.id);
  const milikRepoIni = menahan.find((t) => t.repo === temuan.sendiri);
  if (milikRepoIni) {
    kerjakanTemuan(akar, profil, fitur, milikRepoIni, temuan.sendiri);
    return;
  }
  if (menahan.length) console.log(`${dipilih.id} belum bisa lolos gerbang 3 sampai temuan ini beres:\n${menahan.map((t) => `- ${t.id} ${t.judul}, diperbaiki di repo ${t.repo}. ${keadaan(t)}.`).join("\n")}`);
  const titipan = temuan.daftar.filter((t) => t.sifat === "wajib" && !t.beres && t.repo === temuan.sendiri && !menahan.includes(t) && t.fitur === fitur && !milikSendiri.some((p) => p.id === t.pr));
  if (titipan.length) console.log(`Ditunggu repo lain, sampaikan ke pengguna:\n${titipan.map((t) => `- ${t.id} ${t.judul}. Kerjakan dengan: /ena-lab-dev-kit:bangun ${fitur} ${t.id}`).join("\n")}`);
  console.log(`PR yang dikerjakan: ${dipilih.id} ${dipilih.isi}`);
  if (dipilih.status === "disetujui") console.log(`${dipilih.id} sudah lolos gerbang 3 dan tinggal digabung di GitHub. Setelah digabung, ketik bangun lagi untuk PR berikutnya. Bila kodenya masih diubah, setujui 3 perlu diulang.`);
  if (dipilih.tungguGabung.length) console.log(`Boleh dibangun sekarang, tetapi baru boleh digabung setelah:\n${jelaskanTunggu(dipilih.tungguGabung, pr)}`);
  console.log(`Status semua PR:\n${daftarStatus(statusUrutan(akar, profil, fitur).pr)}`);
});
