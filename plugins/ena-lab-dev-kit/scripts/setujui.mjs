// Mencatat persetujuan satu gerbang, lalu meng-commit dokumennya saja.
// Hanya dijalankan oleh skill setujui yang diketik manusia. Hook memblokir agent yang memanggil file ini.
// Pemakaian: node setujui.mjs <gerbang> <fitur> [PR, khusus gerbang 3]
import fs from "node:fs";
import path from "node:path";
import { identitas, kirimDokumen, perbaruiTracker, periksaFolder, periksaRepo, sel, siapkanBranch, simpanDokumen } from "./dokumen.mjs";
import {
  FILE_PERSETUJUAN, FILE_SUMBER, FOLDER_FITUR, NAMA_GERBANG, Tolak, akarRepo, bacaPersetujuan, berkasDokumen, dasarBranch,
  dokumenGerbang, fileBerisi, filePerubahan, git, jalankan, lingkupFitur, periksaNamaFitur, sidikFile, statusGerbang, wajibProfil,
} from "./lib.mjs";
import { gambarKurang, periksaGambar } from "./gambar.mjs";
import { adaLayarBersama, bedaDenganInduk, repoTerkait } from "./pasangan.mjs";
import { ambilTerbaru, prBranchIni } from "./pr-aktif.mjs";
import { jelaskan, periksaPerubahan } from "./ukuran.mjs";
import { CONTOH_KOLOM, bacaUrutan, daftarStatus, jelaskanTunggu, petaRepo, pilihPr, salahUrutan, statusUrutan } from "./urutan.mjs";

jalankan(async () => {
  // Nomor gerbang boleh ditulis sebelum atau sesudah nama fitur.
  const arg = process.argv.slice(2);
  if (!/^\d$/.test(arg[0] ?? "") && /^\d$/.test(arg[1] ?? "")) arg.unshift(...arg.splice(1, 1));
  const [g, fitur, namaPr, ...lebih] = arg;
  if (!/^[1-4]$/.test(g ?? "") || !fitur || lebih.length || (namaPr && g !== "3")) {
    throw new Tolak("Tulis nomor gerbang lalu nama fitur, misalnya: /ena-lab-dev-kit:setujui 1 pengingat-tugas");
  }
  if (g === "4") throw new Tolak("Gerbang 4 belum tersedia di versi ini. Tahap rilis menyusul di gelombang 2.");
  const gerbang = Number(g);
  periksaNamaFitur(fitur);
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  const folder = path.join(akar, FOLDER_FITUR, fitur);
  if (!fs.existsSync(folder)) throw new Tolak(`Folder ${FOLDER_FITUR}/${fitur} tidak ada.`);

  if (gerbang < 3 && fs.existsSync(path.join(folder, FILE_SUMBER))) {
    const inti = repoTerkait(akar, profil).find((r) => r.induk);
    throw new Tolak(`Gerbang ${g} disetujui di project inti${inti ? ` ${inti.nama}, di folder ${inti.jalur}` : ""}. Buka Claude di sana dan ketik /ena-lab-dev-kit:setujui ${g} ${fitur}. Setelah itu, kembali ke sini dan ketik /ena-lab-dev-kit:bangun ${fitur}.`);
  }

  const lingkup = lingkupFitur(akar, fitur);
  if (!["bersama", "terpisah"].includes(lingkup)) throw new Tolak(`Lingkup di kebutuhan.md harus "bersama" atau "terpisah", bukan "${lingkup}".`);

  // 1. Siapa yang menyetujui.
  const { oleh, email } = identitas(akar);
  const boleh = profil.penyetuju?.[g] ?? [];
  if (boleh.length && !boleh.some((e) => e.toLowerCase() === email.toLowerCase())) {
    throw new Tolak(`${email} tidak terdaftar sebagai penyetuju gerbang ${g} di profil.`);
  }

  // 2. Gerbang sebelumnya dan dokumen.
  for (let i = 1; i < gerbang; i++) {
    const s = statusGerbang(akar, fitur, i);
    if (!s.ok) throw new Tolak(s.alasan);
  }
  const beda = bedaDenganInduk(akar, profil, fitur);
  if (beda) throw new Tolak(beda);
  const dokumen = dokumenGerbang(akar, fitur, g);
  for (const nama of dokumen) {
    const file = path.join(folder, nama);
    if (!fileBerisi(file)) throw new Tolak(`${nama} belum ada atau masih kosong.`);
    if (fs.readFileSync(file, "utf8").includes("[PERLU DIJAWAB")) {
      throw new Tolak(`${nama} masih punya pertanyaan terbuka bertanda [PERLU DIJAWAB]. Selesaikan dulu.`);
    }
  }

  const salah = await periksaGambar(akar, fitur, dokumen);
  if (salah.length) throw new Tolak(`Ada gambar yang tidak bisa ditampilkan:\n${salah.map((s) => `- ${s}`).join("\n")}`);
  // Fitur yang gerbangnya pernah disetujui sebelum aturan gambar ada tidak ditahan.
  if (!bacaPersetujuan(akar, fitur).gerbang[g]) {
    const layar = profil.adaLayar || (lingkup === "bersama" && adaLayarBersama(akar, profil));
    const kurang = gambarKurang(akar, fitur, gerbang, layar);
    if (kurang.length) throw new Tolak(kurang.join(" "));
  }

  const urutan = gerbang > 1 ? bacaUrutan(akar, fitur) : null;
  if (gerbang === 2) {
    const wajibUrutan = !bacaPersetujuan(akar, fitur).gerbang[2];
    if (!urutan && wajibUrutan) throw new Tolak(`Tabel "Urutan kerja" di rencana.md harus punya kolom ini, supaya urutan PR bisa dijaga:\n${CONTOH_KOLOM}`);
    const salahnya = urutan ? salahUrutan(urutan, [...new Set([profil.nama, ...(profil.repoTerkait ?? []).map((r) => r.nama)])]) : [];
    if (salahnya.length) throw new Tolak(`Tabel "Urutan kerja" di rencana.md belum benar:\n${salahnya.map((s) => `- ${s}`).join("\n")}`);
  }
  let pr = null;
  if (gerbang === 3 && urutan) {
    await ambilTerbaru(petaRepo(akar, profil, fitur).jalur);
    const s = statusUrutan(akar, profil, fitur, urutan);
    // Persetujuan tidak boleh ditebak: tanpa catatan di branch ini, hanya dipilih bila calonnya satu.
    const calon = s.milikSendiri.filter((p) => ["siap", "dikerjakan", "disetujui"].includes(p.status));
    pr = namaPr ? pilihPr(s.milikSendiri, namaPr) : prBranchIni(akar, fitur, s.milikSendiri) ?? (calon.length === 1 ? calon[0] : null);
    if (!pr) throw new Tolak(`Branch ini belum tercatat untuk PR yang mana. Sebutkan sekali, misalnya: /ena-lab-dev-kit:setujui 3 ${fitur} ${calon[0]?.id ?? s.milikSendiri[0]?.id ?? "BE-1"}\n${daftarStatus(s.pr)}`);
    if (pr.status === "digabung") throw new Tolak(`${pr.id} sudah digabung. Ketik /ena-lab-dev-kit:bangun ${fitur} untuk PR berikutnya.\n${daftarStatus(s.pr)}`);
    if (pr.tungguGabung.length) throw new Tolak(`${pr.id} belum boleh digabung. Yang ditunggu:\n${jelaskanTunggu(pr.tungguGabung, s.pr)}`);
  } else if (namaPr) throw new Tolak("rencana.md belum punya tabel urutan PR, jadi nama PR tidak perlu ditulis.");

  // 3. Keadaan repo.
  periksaRepo(akar, fitur);
  periksaFolder(folder);

  let kode;
  if (gerbang === 3) {
    const belum = filePerubahan(akar, "HEAD").filter((f) => !berkasDokumen(f));
    if (belum.length) throw new Tolak(`Kode belum di-commit: ${belum.slice(0, 5).join(", ")}. Manusia perlu commit kodenya dulu.`);
    const dasar = dasarBranch(akar, profil);
    if (!dasar) throw new Tolak("Branch utama di profil tidak ditemukan, jadi perubahan kode tidak bisa diperiksa.");
    const besar = periksaPerubahan(akar, profil, dasar, filePerubahan(akar, dasar));
    if (besar.length) throw new Tolak(`Ada file yang terlalu besar:\n${besar.map((b) => `- ${jelaskan(b)}`).join("\n")}\nPisahkan dulu, lalu uji dan review ulang.`);
    kode = git(["rev-parse", "HEAD"], akar).trim();
  }

  // 4. Catat dan simpan.
  const branch = siapkanBranch(akar, profil, fitur, gerbang !== 3);
  const pada = new Date().toISOString();
  const data = bacaPersetujuan(akar, fitur);
  data.gerbang[g] = {
    oleh, email, pada,
    dokumen: Object.fromEntries(dokumen.map((n) => [n, sidikFile(path.join(folder, n))])),
    ...(kode ? { kode } : {}),
  };
  if (pr) data.pr = { ...data.pr, [pr.id]: { oleh, email, pada, kode } };
  // Gerbang sesudahnya dibuka ulang, karena dasarnya berubah.
  const dibuka = [];
  for (let i = gerbang + 1; i <= 4; i++) if (data.gerbang[i]) { delete data.gerbang[i]; dibuka.push(i); }
  const pesan = [`docs(${fitur}): setujui gerbang ${g} (${NAMA_GERBANG[g]})${pr ? ` untuk ${pr.id}` : ""}`, `Disetujui-oleh: ${oleh} <${email}>`];
  simpanDokumen(akar, fitur, pesan, (_, tracker) => {
    fs.writeFileSync(path.join(folder, FILE_PERSETUJUAN), `${JSON.stringify(data, null, 2)}\n`);
    perbaruiTracker(tracker, fitur, oleh, {
      [gerbang]: `Disetujui ${sel(oleh)}, ${pada.slice(0, 10)}${pr ? ` (${pr.id})` : ""}`,
      ...Object.fromEntries(dibuka.map((i) => [i, "Perlu disetujui ulang"])),
    });
  });
  console.log(`BERHASIL: Gerbang ${g} (${NAMA_GERBANG[g]}) untuk ${fitur}${pr ? ` ${pr.id}` : ""} disetujui oleh ${oleh}.`);
  if (dibuka.length) console.log(`Gerbang ${dibuka.join(", ")} perlu disetujui ulang.`);
  console.log(`Commit dokumen: ${git(["rev-parse", "--short", "HEAD"], akar).trim()} di branch ${branch}`);
  kirimDokumen(akar, profil, branch);
  if (pr) {
    const lanjutan = urutan.filter((p) => [...p.mulai, ...p.gabung].includes(pr.id)).map((p) => `${p.id} (${p.repo})`);
    if (lanjutan.length) console.log(`Yang menunggu ${pr.id} digabung: ${lanjutan.join(", ")}`);
  }
  if (gerbang === 2 && urutan) console.log(`Status PR:\n${daftarStatus(statusUrutan(akar, profil, fitur, urutan).pr)}`);
  if (gerbang === 2 && lingkup === "bersama") {
    console.log(`Fitur ini dikerjakan bersama. Di sini dan di repo pasangannya, langsung ketik /ena-lab-dev-kit:bangun ${fitur}. Dokumennya terbawa otomatis.`);
  }
});
