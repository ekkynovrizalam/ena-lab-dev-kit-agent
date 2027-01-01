// Tindakan pada pull request di GitHub. Hanya dijalankan saat pengguna menekan tombolnya di panel Herdr. Hook memblokir agent yang memanggil file ini.
//   node aksi-pr.mjs setujui|gabung <repo> <nomor> <sha yang dilihat pengguna>
//   node aksi-pr.mjs siapkan <repo> <nomor>     menyiapkan folder di branch PR itu, untuk diperbaiki
//   node aksi-pr.mjs buka <repo> <nomor>        membuka halamannya di browser
import fs from "node:fs";
import path from "node:path";
import { bukaDiBrowser } from "./buka.mjs";
import { gh, jelaskanGagal, repoGithub } from "./buat-pr.mjs";
import { daftarFolder, folderUtama, kutip, pegangKunci } from "./folder.mjs";
import { bukaFolder, filePribadi } from "./folder-kerja.mjs";
import { lingkunganPanel } from "./herdr.mjs";
import { catatRiwayat } from "./kemajuan.mjs";
import { Tolak, akarRepo, bacaProfil, gitAtauNull, jalankan, wajibProfil } from "./lib.mjs";
import { repoPantauan, susunPapan } from "./papan.mjs";
import { pakaiLingkungan } from "./pekerja.mjs";
import { ambilTerbaru } from "./pr-aktif.mjs";
import { ambilPrGithub, bacaPrGithub, ghJson, kaitkan, nilaiPr, satuPr } from "./pr-github.mjs";
import { tulisPapan } from "./tulis-papan.mjs";

// Branch berumur panjang, misalnya development ke main, selalu digabung dengan merge commit supaya riwayat keduanya tetap tersambung.
async function caraGabung(letak, x) {
  const r = await ghJson(letak, "repo", "view", repoGithub(letak), "--json", "viewerDefaultMergeMethod,mergeCommitAllowed,squashMergeAllowed,rebaseMergeAllowed");
  if (x.rilis) {
    if (!r.mergeCommitAllowed) throw new Tolak("Repo ini tidak mengizinkan merge commit, padahal PR rilis perlu itu supaya kedua branch tetap tersambung. Gabungkan lewat halaman GitHub.");
    return "--merge";
  }
  const bawaan = { MERGE: ["--merge", r.mergeCommitAllowed], SQUASH: ["--squash", r.squashMergeAllowed], REBASE: ["--rebase", r.rebaseMergeAllowed] };
  const pilihan = bawaan[r.viewerDefaultMergeMethod];
  return pilihan?.[1] ? pilihan[0] : Object.values(bawaan).find(([, boleh]) => boleh)?.[0] ?? "--merge";
}

function siapkanFolder(letak, x) {
  if (x.fork || x.rilis) throw new Tolak(x.fork ? "PR ini dari fork, jadi perbaikannya dikerjakan pemiliknya." : `Branch ${x.dari} adalah branch utama. Perbaiki lewat fitur atau temuan, bukan langsung di PR rilis.`);
  const lepas = pegangKunci(letak, "urutan");
  try {
    const ada = daftarFolder(letak).find((f) => f.branch === x.dari)?.jalur;
    const lokal = gitAtauNull(["rev-parse", "--verify", `refs/heads/${x.dari}`], letak) !== null;
    const folder = ada ?? bukaFolder(letak, bacaProfil(letak), x.dari, lokal ? null : `origin/${x.dari}`).jalur;
    if (!lokal) gitAtauNull(["branch", "--quiet", `--set-upstream-to=origin/${x.dari}`, x.dari], folder);
    // Folder yang punya perubahan sendiri tidak dimajukan. Claude di sana yang memberi tahu bila tertinggal.
    gitAtauNull(["merge", "--quiet", "--ff-only", `origin/${x.dari}`], folder);
    const utama = folderUtama(letak);
    const kurang = folder === utama ? [] : filePribadi(utama).filter((f) => !fs.existsSync(path.join(folder, f)));
    if (kurang.length) console.log(`File pribadi belum ada di folder itu. Salin bila aplikasinya perlu dijalankan:\n${kurang.map((f) => `cp ${kutip(path.join(utama, f))} ${kutip(path.join(folder, f))}`).join("\n")}`);
    console.log(`FOLDER: ${folder}`);
  } finally {
    lepas();
  }
}

jalankan(async () => {
  pakaiLingkungan(lingkunganPanel());
  const [aksi, repo, nomor, sha] = process.argv.slice(2);
  const akar = akarRepo(), profil = wajibProfil(akar), { pusat, jalur } = repoPantauan(akar, profil);
  const letak = jalur.get(repo);
  if (!letak || !/^\d+$/.test(nomor ?? "") || !repoGithub(letak)) throw new Tolak(`PR ${repo ?? ""} #${nomor ?? ""} tidak dikenal.`);
  if (aksi === "buka") return bukaDiBrowser(`https://github.com/${repoGithub(letak)}/pull/${nomor}`);
  if (!["setujui", "gabung", "siapkan"].includes(aksi)) throw new Tolak("Pakai: setujui, gabung, siapkan, atau buka.");
  await ambilTerbaru(new Map([[repo, letak]]));
  // Dibaca ulang dari GitHub, karena yang tampil di papan bisa sudah berubah sejak terakhir diambil.
  const asli = await satuPr(letak, nomor);
  const x = nilaiPr(asli, { saya: bacaPrGithub(pusat.jalur)?.saya, utama: bacaProfil(letak).branchUtama, ...kaitkan(letak, asli, susunPapan(akar, profil).kartu) });
  const perbarui = async () => {
    await ambilPrGithub(pusat.jalur, jalur);
    tulisPapan(susunPapan(akar, profil));
  };
  if (aksi === "siapkan") return siapkanFolder(letak, x);
  if (sha !== x.sha) {
    await perbarui();
    throw new Tolak(`#${nomor} berubah sejak kamu melihatnya. Papannya sudah diperbarui. Baca lagi, lalu tekan tombolnya lagi.`);
  }
  if (!x.aksi.includes(aksi)) {
    await perbarui();
    throw new Tolak(`#${nomor} belum bisa ${aksi === "gabung" ? "digabung" : "disetujui"}: ${x.sebab}.`);
  }
  const r = aksi === "gabung"
    ? gh(letak, "pr", "merge", nomor, "--repo", repoGithub(letak), await caraGabung(letak, x), "--match-head-commit", sha)
    : gh(letak, "pr", "review", nomor, "--repo", repoGithub(letak), "--approve");
  if (r.status !== 0) throw new Tolak(`GitHub menolak: ${jelaskanGagal(r)}`);
  catatRiwayat(letak, { fitur: x.kait?.fitur ?? "-", pr: x.kait?.id ?? "-", teks: `PR #${nomor} ${aksi === "gabung" ? `digabung ke ${x.ke}` : "disetujui di GitHub"}` });
  await ambilTerbaru(new Map([[repo, letak]]));
  await perbarui();
  console.log(`BERHASIL: ${repo} #${nomor} ${aksi === "gabung" ? `digabung ke ${x.ke}` : "disetujui di GitHub"}.`);
});
