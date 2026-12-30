// Menyiapkan folder kerja kedua dan seterusnya, supaya beberapa PR bisa dikerjakan bersamaan di terminal terpisah.
// Hanya dijalankan saat pengguna mengetik perintahnya: node paralel.mjs <fitur> [PR]  atau  node paralel.mjs tutup
import fs from "node:fs";
import path from "node:path";
import { siapkanBahan } from "./bahan-bersamaan.mjs";
import { kabarBersamaan } from "./bersamaan.mjs";
import { daftarFolder, folderCatatan, folderUtama, kutip, pegangKunci } from "./folder.mjs";
import { claudeTerbuka, sesiLainDiFolder, tulisUtuh } from "./kemajuan.mjs";
import { FOLDER_FITUR, Tolak, akarRepo, bacaProfil, cocokGlob, git, gitAtauNull, jalankan, periksaNamaFitur, sidikFile, statusGerbang, wajibProfil } from "./lib.mjs";
import { branchFitur } from "./nama-branch.mjs";
import { repoTerkait } from "./pasangan.mjs";
import { pekerjaanBranchIni, versiTerbaru } from "./alur.mjs";
import { ambilTerbaru, bacaAktif, branchUtama, catatAktif, catatanGagalAmbil } from "./pr-aktif.mjs";
import { asalPr, periksaDokumenBaru, wajibAdaDokumen } from "./siapkan-branch.mjs";
import { branchMemuat, versiResmi } from "./sumber.mjs";
import { adalahTemuan, semuaTemuan } from "./temuan.mjs";
import { bacaUrutan, jelaskanTunggu, petaRepo, pilihPr, statusUrutan } from "./urutan.mjs";

const MAKS_BAWAAN = 3;
const asli = (p) => (fs.existsSync(p) ? fs.realpathSync(p) : path.resolve(p));
const fileDaftar = (akar) => path.join(folderCatatan(akar), "paralel.json");
const bacaDaftar = (akar) => (fs.existsSync(fileDaftar(akar)) ? JSON.parse(fs.readFileSync(fileDaftar(akar), "utf8")) : []);
// Hanya folder yang dibuat dev-kit. Folder kerja yang dibuat orang dengan cara lain tidak disentuh.
const folderDevKit = (akar) => daftarFolder(akar).filter((f) => bacaDaftar(akar).some((d) => asli(d) === asli(f.jalur)));

// File yang tidak ikut Git tetapi dibutuhkan untuk menjalankan aplikasi. Isinya tidak pernah dibaca atau ditampilkan.
function filePribadi(jalur) {
  const daftar = path.join(jalur, ".worktreeinclude");
  const pola = fs.existsSync(daftar) ? fs.readFileSync(daftar, "utf8").split(/\r?\n/).map((b) => b.trim()).filter((b) => b && !b.startsWith("#")) : [];
  const semua = (gitAtauNull(["ls-files", "--others", "--ignored", "--exclude-standard", "--directory", "-z"], jalur) ?? "").split("\0").filter((f) => f && !f.endsWith("/"));
  return semua.filter((f) => /^\.env(\.|$)/.test(path.basename(f)) || cocokGlob(f, pola) || cocokGlob(path.basename(f), pola.filter((p) => !p.includes("/"))));
}

// Folder yang sudah disiapkan tetapi belum dipakai: branch-nya belum pernah berubah sejak dibuka, dan tidak ada file yang ditulis.
function belumDipakai(f) {
  const jejak = f.branch ? gitAtauNull(["reflog", "show", "--format=%H", `refs/heads/${f.branch}`, "--"], f.jalur) : null;
  return Boolean(jejak) && jejak.split("\n").length === 1 && !git(["status", "--porcelain"], f.jalur).trim();
}

// Branch yang tidak jadi dipakai dihapus juga, supaya PR-nya kembali tercatat belum dimulai. Yang isinya hanya ada di situ dibiarkan.
function hapusBranchKosong(akar, branch) {
  const lain = (gitAtauNull(["for-each-ref", "--format=%(refname)", "--contains", `refs/heads/${branch}`, "refs/heads", "refs/remotes"], akar) ?? "").split("\n").filter((r) => r && r !== `refs/heads/${branch}`);
  const punyaServer = gitAtauNull(["config", `branch.${branch}.merge`], akar);
  return lain.length > 0 && !punyaServer && gitAtauNull(["branch", "--quiet", "-D", branch], akar) !== null;
}

// Folder boleh dipakai lagi atau dihapus bila pekerjaannya sudah digabung dan tidak ada yang tertinggal di dalamnya.
function alasanDipakai(akar, f) {
  if (sesiLainDiFolder(f.jalur, null)) return "Claude masih bekerja di sana";
  const belum = git(["status", "--porcelain"], f.jalur).split("\n").filter(Boolean).length;
  if (belum) return `ada ${belum} file yang belum di-commit`;
  const profil = bacaProfil(f.jalur);
  if (!profil || !f.branch) return "branch-nya tidak dikenali";
  const { fitur, id } = pekerjaanBranchIni(f.jalur);
  if (id && adalahTemuan(id)) return semuaTemuan(f.jalur, profil).daftar.find((t) => t.id === id)?.beres ? null : `${id} belum digabung`;
  if (id) return statusUrutan(f.jalur, profil, fitur).pr.find((p) => p.id === id)?.status === "digabung" ? null : `${id} belum digabung`;
  const digabung = [`origin/${branchUtama(profil)}`, branchUtama(profil)].some((r) => gitAtauNull(["merge-base", "--is-ancestor", "HEAD", r], f.jalur) !== null);
  return digabung ? null : `branch ${f.branch} belum digabung`;
}

function tutup(akar) {
  const daftar = folderDevKit(akar);
  if (!daftar.length) return console.log("Tidak ada folder kerja tambahan yang perlu ditutup.");
  const utama = folderUtama(akar);
  const hasil = daftar.map((f) => {
    const nama = path.basename(f.jalur);
    if (asli(f.jalur) === asli(akar)) return `- ${nama} dibiarkan: kamu sedang di sini. Tutup dari folder ${utama}.`;
    const beda = filePribadi(f.jalur).filter((x) => !fs.existsSync(path.join(utama, x)) || sidikFile(path.join(utama, x)) !== sidikFile(path.join(f.jalur, x)));
    const batal = belumDipakai(f);
    const alasan = (batal ? (claudeTerbuka(f.jalur) ? "Claude masih terbuka di sana. Tutup dulu dengan /exit" : null) : alasanDipakai(akar, f)) ?? (beda.length ? `${beda.join(", ")} berbeda dengan yang di folder utama` : null);
    if (alasan) return `- ${nama} dibiarkan: ${alasan}.`;
    // Tanpa --force, jadi Git sendiri juga menolak bila masih ada perubahan.
    if (gitAtauNull(["worktree", "remove", f.jalur], akar) === null) return `- ${nama} dibiarkan: Git menolak menghapusnya.`;
    tulisUtuh(fileDaftar(akar), JSON.stringify(bacaDaftar(akar).filter((d) => asli(d) !== asli(f.jalur))));
    if (batal && hapusBranchKosong(akar, f.branch)) return `- ${nama} dihapus beserta branch ${f.branch}, karena belum ada pekerjaan di sana.`;
    return `- ${nama} dihapus. Branch ${f.branch} tetap ada.`;
  });
  console.log(`Folder kerja tambahan:\n${hasil.join("\n")}`);
}

// Folder lama yang sudah bebas dipakai lagi, supaya dependensinya tidak perlu dipasang ulang.
function bukaFolder(akar, profil, branch, asal) {
  const utama = folderUtama(akar);
  const milikKita = folderDevKit(akar).filter((f) => asli(f.jalur) !== asli(akar));
  const bebas = milikKita.find((f) => !belumDipakai(f) && alasanDipakai(akar, f) === null);
  const maks = profil.paralel?.maks ?? MAKS_BAWAAN;
  if (!bebas && milikKita.length + (asli(utama) === asli(akar) ? 1 : 2) >= maks) {
    throw new Tolak(`Sudah ada ${maks} folder yang dipakai bersamaan:\n${[{ jalur: utama }, ...folderDevKit(akar)].map((f) => `- ${f.jalur}`).join("\n")}\nSelesaikan salah satunya dulu. Batasnya bisa diubah di "paralel": { "maks": ${maks} } pada profil.`);
  }
  const buat = asal ? ["--no-track", "-c", branch, asal] : [branch];
  if (bebas) {
    git(["switch", "--quiet", ...buat], bebas.jalur);
    return { jalur: bebas.jalur, lama: true };
  }
  let n = 2;
  while (fs.existsSync(`${utama}-${n}`)) n++;
  const jalur = `${utama}-${n}`;
  gitAtauNull(["worktree", "prune"], akar);
  git(["worktree", "add", "--quiet", ...(asal ? ["--no-track", "-b", branch, jalur, asal] : [jalur, branch])], akar);
  tulisUtuh(fileDaftar(akar), JSON.stringify([...bacaDaftar(akar), jalur]));
  return { jalur, lama: false };
}

function petunjuk(akar, { jalur, lama, siap }, perintah) {
  const utama = folderUtama(akar);
  const salin = filePribadi(utama).filter((f) => !fs.existsSync(path.join(jalur, f)));
  const akun = process.env.CLAUDE_CONFIG_DIR ? `CLAUDE_CONFIG_DIR=${kutip(process.env.CLAUDE_CONFIG_DIR)} ` : "";
  const baris = [
    ...salin.flatMap((f) => [
      ...(fs.existsSync(path.dirname(path.join(jalur, f))) ? [] : [`mkdir -p ${kutip(path.dirname(path.join(jalur, f)))}`]),
      `cp ${kutip(path.join(utama, f))} ${kutip(path.join(jalur, f))}`,
    ]),
    `cd ${kutip(jalur)}`,
    `${akun}claude "${perintah}"`,
  ];
  const pasang = ["node_modules", ".dart_tool", "vendor", ".venv"].filter((d) => fs.existsSync(path.join(utama, d)) && !fs.existsSync(path.join(jalur, d)));
  console.log([
    `BERHASIL: folder kerja ${siap ? "sudah disiapkan sebelumnya dan belum dipakai" : lama ? "yang sudah selesai dipakai lagi" : "baru dibuat"}: ${jalur}`,
    `\nBUKA TERMINAL BARU, lalu tempel:\n${baris.join("\n")}`,
    ...(salin.length ? [`\nPerintah cp menyalin ${salin.join(", ")} dari folder utama. Dev-kit tidak membaca atau menyalinnya sendiri.`] : []),
    ...(pasang.length ? [`\nDependensi belum ada di folder baru (${pasang.join(", ")}), jadi perlu dipasang sekali di sana sebelum test dijalankan.`] : []),
    "\nYang masih dipakai bersama oleh semua folder: port, database lokal, dan Docker. Jalankan aplikasi, migrasi, dan test yang memakai database di satu folder dulu, atau beri port dan database yang berbeda.",
  ].join("\n"));
}

// Folder kerja yang memuat dokumen fitur ini dengan rencana yang sudah disetujui.
const rujukan = (akar, fitur) => [akar, ...daftarFolder(akar).map((f) => f.jalur)].find((j) => fs.existsSync(path.join(j, FOLDER_FITUR, fitur)));

// PR yang akan dipilih bangun di folder itu, supaya kodenya bisa diperiksa sebelum terminalnya dibuka.
function periksaPrPertama(akar, jalur, fitur) {
  if (!bacaUrutan(jalur, fitur)?.length) return;
  const s = statusUrutan(jalur, bacaProfil(jalur), fitur);
  const pr = s.milikSendiri.find((p) => p.status === "siap" && !p.akhir);
  const bahan = pr && siapkanBahan(akar, { ...pr, fitur, jalur, asal: gitAtauNull(["rev-parse", "HEAD"], jalur) });
  if (bahan) console.log(`\n${bahan}`);
}

// Fitur yang dokumennya belum ada di folder mana pun yang terbuka.
function fiturLain(akar, profil, fitur) {
  const awal = (perintah) => `/ena-lab-dev-kit:${perintah} ${fitur}`;
  const ada = branchMemuat(akar, fitur);
  if (ada) {
    const lokal = gitAtauNull(["rev-parse", "--verify", `refs/heads/${ada}`], akar) !== null;
    const folder = bukaFolder(akar, profil, ada, lokal ? null : `origin/${ada}`);
    if (!lokal) gitAtauNull(["branch", "--quiet", `--set-upstream-to=origin/${ada}`, ada], akar);
    const g = [1, 2].find((x) => !statusGerbang(folder.jalur, fitur, x).ok);
    petunjuk(akar, folder, awal({ 1: "analisis", 2: "rencana" }[g] ?? "bangun"));
    if (!g) periksaPrPertama(akar, folder.jalur, fitur);
    return;
  }
  const baru = branchFitur(akar, profil, fitur);
  const sudahAda = folderDevKit(akar).find((f) => f.branch === baru && asli(f.jalur) !== asli(akar));
  const inti = repoTerkait(akar, profil).find((r) => r.induk && r.ada);
  const bersama = inti && versiResmi(inti.jalur, fitur);
  if (!bersama && inti && branchMemuat(inti.jalur, fitur)) throw new Tolak(`Dokumen ${fitur} ada di project inti ${inti.nama}, tetapi gerbang 1 dan 2-nya belum lengkap. Selesaikan dulu di folder ${inti.jalur}.`);
  petunjuk(akar, sudahAda ? { jalur: sudahAda.jalur, siap: true } : bukaFolder(akar, profil, baru, versiTerbaru(akar, branchUtama(profil))), awal(bersama ? "bangun" : "kebutuhan"));
}

jalankan(async () => {
  const [nama, namaPr, ...lebih] = process.argv.slice(2);
  if (!nama || lebih.length) throw new Tolak("Tulis nama fiturnya, misalnya: /ena-lab-dev-kit:paralel pengingat-tugas\nUntuk menghapus folder yang sudah selesai: /ena-lab-dev-kit:paralel tutup");
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  const ambil = async (jalur) => {
    const gagal = catatanGagalAmbil(await ambilTerbaru(jalur));
    if (gagal) console.log(gagal);
  };
  if (nama === "tutup") {
    await ambil(new Map([[profil.nama, akar]]));
    pegangKunci(akar, "urutan");
    return tutup(akar);
  }
  const fitur = periksaNamaFitur(nama);
  const dari = rujukan(akar, fitur);
  if (!dari) {
    await ambil(new Map([[profil.nama, akar], ...repoTerkait(akar, profil).filter((r) => r.induk && r.ada).map((r) => [r.nama, r.jalur])]));
    pegangKunci(akar, "urutan");
    return fiturLain(akar, profil, fitur);
  }
  const belum = [1, 2].map((g) => statusGerbang(dari, fitur, g)).find((s) => !s.ok);
  if (belum) throw new Tolak(`${belum.alasan} Fitur ini masih direncanakan di folder ${dari}, jadi belum ada PR yang bisa dibagi. Untuk mengerjakan fitur lain sambil menunggu, sebutkan nama fitur itu.`);
  if (!bacaUrutan(dari, fitur)?.length) throw new Tolak("rencana.md fitur ini belum punya tabel urutan PR, jadi dev-kit tidak tahu apa yang boleh dikerjakan bersamaan.");
  await ambil(petaRepo(dari, profil, fitur).jalur);
  pegangKunci(akar, "urutan");
  const s = statusUrutan(dari, profil, fitur);
  const diminta = namaPr ? pilihPr(s.milikSendiri, namaPr) : null;
  if (namaPr && !diminta) throw new Tolak(`"${namaPr}" bukan PR di repo ini. Pilihannya: ${s.milikSendiri.map((p) => p.id).join(", ")}.`);
  const pr = diminta ?? s.milikSendiri.find((p) => p.status === "siap" && !p.akhir);
  if (pr?.akhir) throw new Tolak(`${pr.id} adalah gabungan semua bagian, jadi dikerjakan sendirian setelah yang lain selesai. Ketik /ena-lab-dev-kit:bangun ${fitur}.`);
  const selesai = s.pr.filter((p) => p.status === "digabung").map((p) => p.id);
  const kabarkan = (folder, dipilih, tujuan, asal) => {
    petunjuk(akar, folder, `/ena-lab-dev-kit:bangun ${fitur}`);
    console.log(`\nPR di folder itu: ${dipilih.id} ${dipilih.isi}, di branch ${tujuan}.`);
    const kabar = kabarBersamaan(folder.jalur, fitur, dipilih.id, selesai);
    if (kabar) console.log(kabar);
    const siap = s.milikSendiri.filter((p) => p.status === "siap" && !p.akhir);
    const bahan = siapkanBahan(akar, { ...dipilih, fitur, jalur: folder.jalur, asal }, { siap, selesai });
    if (bahan) console.log(`\n${bahan}`);
  };
  // Perintah diketik lagi, misalnya karena Claude tertutup sebelum perintah untuk terminal baru sempat disalin.
  if (!pr || pr.status === "dikerjakan") {
    const aktif = bacaAktif(akar, fitur);
    const siapPakai = folderDevKit(akar).find((f) => asli(f.jalur) !== asli(akar) && aktif[f.branch] && (!pr || aktif[f.branch] === pr.id) && belumDipakai(f) && !claudeTerbuka(f.jalur));
    const milik = siapPakai && s.milikSendiri.find((p) => p.id === aktif[siapPakai.branch]);
    if (milik) return kabarkan({ jalur: siapPakai.jalur, siap: true }, milik, siapPakai.branch, siapPakai.branch);
  }
  if (!pr || pr.status !== "siap") {
    const tunggu = [...new Set((pr ? [pr] : s.milikSendiri.filter((p) => !p.akhir && p.status !== "digabung")).flatMap((p) => (p.status === "menunggu" ? p.tungguMulai : [p.id])))];
    throw new Tolak(tunggu.length
      ? `${pr ? `${pr.id} belum bisa` : "Belum ada PR yang bisa"} dikerjakan bersamaan. Yang ditunggu:\n${jelaskanTunggu(tunggu, s.pr)}\nUntuk mengerjakan fitur lain sambil menunggu, ketik /ena-lab-dev-kit:paralel <nama-fitur-lain>.`
      : `Semua PR di repo ini sudah digabung. Ketik /ena-lab-dev-kit:bangun ${fitur} untuk melihat langkah berikutnya.`);
  }
  const { asal, tujuan } = asalPr(dari, profil, fitur, pr);
  wajibAdaDokumen(dari, fitur, pr, asal);
  const folder = bukaFolder(akar, profil, tujuan, asal);
  catatAktif(akar, fitur, tujuan, pr.id);
  periksaDokumenBaru(folder.jalur, fitur);
  kabarkan(folder, pr, tujuan, asal);
});
