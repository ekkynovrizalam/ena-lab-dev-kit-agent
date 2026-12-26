// Mencatat persetujuan satu gerbang, lalu meng-commit dokumennya saja.
// Hanya dijalankan oleh skill setujui yang diketik manusia. Hook memblokir agent yang memanggil file ini.
// Pemakaian: node setujui.mjs <gerbang> <fitur>
import fs from "node:fs";
import path from "node:path";
import { identitas, kirimDokumen, perbaruiTracker, periksaFolder, periksaRepo, sel, siapkanBranch, simpanDokumen } from "./dokumen.mjs";
import {
  FILE_PERSETUJUAN, FILE_SUMBER, FOLDER_FITUR, NAMA_GERBANG, Tolak, akarRepo, bacaPersetujuan, berkasDokumen, dasarBranch,
  dokumenGerbang, fileBerisi, filePerubahan, git, jalankan, lingkupFitur, periksaNamaFitur, sidikFile, statusGerbang, wajibProfil,
} from "./lib.mjs";
import { gambarKurang, periksaGambar } from "./gambar.mjs";
import { adaLayarBersama, bedaDenganInduk } from "./pasangan.mjs";
import { jelaskan, periksaPerubahan } from "./ukuran.mjs";

jalankan(async () => {
  const [g, fitur, ...lebih] = process.argv.slice(2);
  if (!/^[1-4]$/.test(g ?? "") || !fitur || lebih.length) {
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
    throw new Tolak(`Dokumen fitur ini berasal dari repo induk. Setujui gerbang ${g} di sana, lalu ketik /ena-lab-dev-kit:sambungkan ${fitur} di sini.`);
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
  // Gerbang sesudahnya dibuka ulang, karena dasarnya berubah.
  const dibuka = [];
  for (let i = gerbang + 1; i <= 4; i++) if (data.gerbang[i]) { delete data.gerbang[i]; dibuka.push(i); }
  const pesan = [`docs(${fitur}): setujui gerbang ${g} (${NAMA_GERBANG[g]})`, `Disetujui-oleh: ${oleh} <${email}>`];
  simpanDokumen(akar, fitur, pesan, (_, tracker) => {
    fs.writeFileSync(path.join(folder, FILE_PERSETUJUAN), `${JSON.stringify(data, null, 2)}\n`);
    perbaruiTracker(tracker, fitur, oleh, {
      [gerbang]: `Disetujui ${sel(oleh)}, ${pada.slice(0, 10)}`,
      ...Object.fromEntries(dibuka.map((i) => [i, "Perlu disetujui ulang"])),
    });
  });
  console.log(`BERHASIL: Gerbang ${g} (${NAMA_GERBANG[g]}) untuk ${fitur} disetujui oleh ${oleh}.`);
  if (dibuka.length) console.log(`Gerbang ${dibuka.join(", ")} perlu disetujui ulang.`);
  console.log(`Commit dokumen: ${git(["rev-parse", "--short", "HEAD"], akar).trim()} di branch ${branch}`);
  kirimDokumen(akar, profil, branch);
  if (gerbang === 2 && lingkup === "bersama") {
    console.log(`Fitur ini dikerjakan bersama. Di repo pasangannya, ketik /ena-lab-dev-kit:sambungkan ${fitur}`);
  }
});
