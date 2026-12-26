// Dipanggil jalankan-perintah.mjs sebelum bangun: node cek-urutan.mjs <fitur> [PR]
// Memilih PR yang dikerjakan, lalu menyiapkan branch-nya. Keluar dengan kode 1 menghentikan bangun,
// jadi PR tidak dimulai sebelum prasyaratnya digabung.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { periksaRepo } from "./dokumen.mjs";
import { FILE_PERSETUJUAN, FOLDER_FITUR, Tolak, akarRepo, bacaPersetujuan, filePerubahan, git, gitAtauNull, jalankan, periksaNamaFitur, wajibProfil } from "./lib.mjs";
import { adaKodeBaru, ambilTerbaru, bacaAktif, branchSekarang, branchUtama, catatAktif, catatanGagalAmbil, prBranchIni } from "./pr-aktif.mjs";
import { bacaUrutan, daftarStatus, jelaskanTunggu, petaRepo, pilihPr, statusUrutan } from "./urutan.mjs";

const daftarId = (daftar) => daftar.map((p) => p.id).join(", ");

// PR berikutnya adalah yang pertama di tabel yang prasyaratnya sudah digabung.
function pilihBerikutnya(akar, profil, fitur, s, selesai) {
  const { milikSendiri, pr } = s;
  const siap = milikSendiri.filter((p) => p.status === "siap");
  const berjalan = milikSendiri.filter((p) => p.status === "dikerjakan");
  const diBranchUtama = (profil.branchUtama ?? ["main", "master"]).includes(branchSekarang(akar));
  const mungkin = [...berjalan, ...siap];
  if (!selesai && !diBranchUtama && mungkin.length > 1 && adaKodeBaru(akar, profil)) {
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
  const utama = branchUtama(profil);
  const adaRef = (r) => gitAtauNull(["rev-parse", "--verify", r], akar) !== null;
  const lokalLebihBaru = adaRef(`refs/heads/${utama}`) && gitAtauNull(["merge-base", "--is-ancestor", `origin/${utama}`, utama], akar) !== null;
  const asal = adaRef(`refs/remotes/origin/${utama}`) && !lokalLebihBaru ? `origin/${utama}` : utama;
  const tujuan = `fitur/${fitur}-${pr.id.toLowerCase()}`;
  if (adaRef(`refs/heads/${tujuan}`)) throw new Tolak(`Branch untuk ${pr.id} sudah ada. Pindah dulu dengan: git switch ${tujuan}`);
  periksaRepo(akar, fitur);
  const belum = filePerubahan(akar, "HEAD");
  if (belum.length) throw new Tolak(`${pr.id} perlu branch baru, tetapi masih ada perubahan yang belum di-commit: ${belum.slice(0, 5).join(", ")}. Commit atau simpan dulu.`);
  if (!adaRef(`${asal}:${FOLDER_FITUR}/${fitur}/${FILE_PERSETUJUAN}`)) {
    throw new Tolak(`${pr.id} perlu branch baru, tetapi dokumen fitur ini belum ada di ${asal}. Gabungkan PR yang sedang berjalan dulu.`);
  }
  git(["switch", "--quiet", "--no-track", "-c", tujuan, asal], akar);
  catatAktif(akar, fitur, tujuan, pr.id);
  console.log(`Branch baru dibuat untuk ${pr.id}: ${tujuan}, dari ${asal}.`);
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
  if (!bacaUrutan(akar, fitur)) {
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
  if (selesai || tertinggal || (profil.branchUtama ?? ["main", "master"]).includes(branch)) buatBranch(akar, profil, fitur, dipilih);
  else {
    if (diBranchIni && diBranchIni.id !== dipilih.id) console.log(`Branch ini tadinya dicatat untuk ${diBranchIni.id}, sekarang untuk ${dipilih.id}.`);
    catatAktif(akar, fitur, branch, dipilih.id);
  }
  console.log(`PR yang dikerjakan: ${dipilih.id} ${dipilih.isi}`);
  if (dipilih.status === "disetujui") console.log(`${dipilih.id} sudah lolos gerbang 3 dan tinggal digabung di GitHub. Setelah digabung, ketik bangun lagi untuk PR berikutnya. Bila kodenya masih diubah, setujui 3 perlu diulang.`);
  if (dipilih.tungguGabung.length) console.log(`Boleh dibangun sekarang, tetapi baru boleh digabung setelah:\n${jelaskanTunggu(dipilih.tungguGabung, pr)}`);
  console.log(`Status semua PR:\n${daftarStatus(statusUrutan(akar, profil, fitur).pr)}`);
});
