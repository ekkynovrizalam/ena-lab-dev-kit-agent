// Mencatat persetujuan satu gerbang, lalu meng-commit dokumennya saja.
// Hanya dijalankan oleh skill setujui yang diketik manusia. Hook memblokir agent yang memanggil file ini.
// Pemakaian: node setujui.mjs <gerbang> <fitur> [PR] [sertakan <fitur lain>...], dua yang terakhir khusus gerbang 3
import fs from "node:fs";
import path from "node:path";
import { identitas, kirimDokumen, perbaruiTracker, periksaFolder, periksaRepo, sel, siapkanBranch, simpanDokumen } from "./dokumen.mjs";
import {
  BacaDulu, FILE_PERSETUJUAN, FILE_SUMBER, FOLDER_FITUR, NAMA_GERBANG, Tolak, akarRepo, bacaPersetujuan, berkasDokumen, catatanFitur,
  dokumenGerbang, fileBerisi, filePerubahan, folderPr, git, gitAtauNull, jalankan, lingkupFitur, periksaNamaFitur, sidikFile, statusGerbang, wajibProfil,
} from "./lib.mjs";
import { KUMPUL, branchPengumpul, caraAmbilUtama, ciMelewatkan, dasarPr, pakaiKumpul, pilihAlur, tertinggalDariUtama, versiTerbaru } from "./alur.mjs";
import { bentrokDengan } from "./bersamaan.mjs";
import { pesanCelah, rincianCelah } from "./celah.mjs";
import { caraKeluarkan, daftarFiturLain, dokumenFiturLain } from "./fitur-lain.mjs";
import { gambarKurang, periksaGambar } from "./gambar.mjs";
import { adaLayarBersama, bedaDenganInduk, repoTerkait } from "./pasangan.mjs";
import { perubahanDokumen } from "./perubahan-dokumen.mjs";
import { ambilTerbaru, branchSekarang, catatAktif, prBranchIni } from "./pr-aktif.mjs";
import { letakHasil } from "./hasil-pr.mjs";
import { belumDicoba } from "./jenis-uji.mjs";
import { bacaWawancara, catatWawancara, lepaskanFolder, periksaCabang } from "./sesi-wawancara.mjs";
import { pusatKoordinasi } from "./koordinasi-data.mjs";
import { caraLapor } from "./lapor-wawancara.mjs";
import { siapkanPr } from "./siapkan-pr.mjs";
import { jelaskan, periksaPerubahan } from "./ukuran.mjs";
import { temuanBranchIni } from "./cabang-temuan.mjs";
import { keadaan, semuaTemuan, temuanMenahan } from "./temuan.mjs";
import { CONTOH_KOLOM, bacaUrutan, daftarStatus, jelaskanTunggu, petaRepo, pilihPr, salahUrutan, statusUrutan } from "./urutan.mjs";

jalankan(async () => {
  // Nomor gerbang boleh ditulis sebelum atau sesudah nama fitur.
  const arg = process.argv.slice(2);
  if (!/^\d$/.test(arg[0] ?? "") && /^\d$/.test(arg[1] ?? "")) arg.unshift(...arg.splice(1, 1));
  const letakSertakan = arg.indexOf("sertakan");
  const sertakan = letakSertakan === -1 ? [] : arg.splice(letakSertakan).slice(1);
  const [g, fitur, namaPr, ...lebih] = arg;
  if (!/^[1-4]$/.test(g ?? "") || !fitur || lebih.length || ((namaPr || letakSertakan !== -1) && g !== "3")) {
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

  // Menyetujui ulang tanpa perubahan akan membuka gerbang sesudahnya tanpa alasan.
  if (gerbang < 3 && statusGerbang(akar, fitur, gerbang).ok && Array.from({ length: gerbang - 1 }, (_, i) => i + 1).every((i) => statusGerbang(akar, fitur, i).ok)) {
    console.log(`BERHASIL: ${statusGerbang(akar, fitur, gerbang).alasan} Dokumennya tidak berubah, jadi tidak ada yang perlu dicatat lagi.`);
    return;
  }

  // 2. Gerbang sebelumnya dan dokumen.
  for (let i = 1; i < gerbang; i++) {
    const s = statusGerbang(akar, fitur, i);
    if (!s.ok) throw new Tolak(s.alasan);
  }
  const beda = bedaDenganInduk(akar, profil, fitur);
  if (beda) throw new Tolak(beda);
  let dokumen = dokumenGerbang(akar, fitur, g);
  const periksaDokumen = async () => {
    for (const nama of dokumen) {
      const file = path.join(folder, nama);
      if (!fileBerisi(file)) throw new Tolak(`${nama} belum ada atau masih kosong.`);
      if (fs.readFileSync(file, "utf8").includes("[PERLU DIJAWAB")) {
        throw new Tolak(`${nama} masih punya pertanyaan terbuka bertanda [PERLU DIJAWAB]. Selesaikan dulu.`);
      }
    }
    const salah = await periksaGambar(akar, fitur, dokumen);
    if (salah.length) throw new Tolak(`Ada gambar yang tidak bisa ditampilkan:\n${salah.map((s) => `- ${s}`).join("\n")}`);
  };
  if (gerbang < 3) await periksaDokumen();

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
  if (gerbang === 3 && temuanBranchIni(akar, fitur)) throw new Tolak(`Branch ini khusus untuk temuan ${temuanBranchIni(akar, fitur)}. Gerbang 3 disetujui di branch PR-nya, setelah perbaikan ini digabung ke sana.`);
  if (gerbang === 2 && urutan?.length && pakaiKumpul(akar, fitur) && !pilihAlur(urutan).kumpul && urutan.length > new Set(urutan.map((p) => p.repo)).size) {
    throw new Tolak("PR fitur ini sudah dikumpulkan di branch fitur, tetapi di rencana yang baru repo-reponya saling menunggu. Ubah prasyaratnya supaya satu repo bisa masuk branch utama lebih dulu.");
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

  const hasil = letakHasil(akar, profil, fitur, pr?.id);
  if (gerbang === 3) {
    dokumen = dokumen.map((n) => `${hasil}${n}`);
    await periksaDokumen();
  }

  // 3. Keadaan repo.
  periksaRepo(akar, fitur);
  periksaFolder(folder);

  if (gerbang < 3 && pakaiKumpul(akar, fitur) && branchSekarang(akar) === branchPengumpul(akar, fitur)) {
    await ambilTerbaru(new Map([[profil.nama, akar]]));
    const b = branchPengumpul(akar, fitur);
    if (versiTerbaru(akar, b) !== b && gitAtauNull(["merge", "--quiet", "--ff-only", `origin/${b}`], akar) === null) throw new Tolak(`Branch ${b} di server lebih baru. Jalankan git pull dulu, lalu ketik perintah ini lagi.`);
  }

  let kode;
  let dasar;
  let tujuan;
  let alurBaru = null;
  let catatanDokumen = "";
  let temuanDicatat = [];
  if (gerbang < 3) {
    const beda = perubahanDokumen(akar, fitur, gerbang);
    if (beda.teks && !beda.sudahTampil) {
      beda.tandai();
      throw new BacaDulu(`Ini yang berubah sejak gerbang ${g} terakhir disetujui. Tanda - adalah isi lama, tanda + isi baru.\n\n${beda.teks}\n\nBila sudah dibaca dan benar, ketik perintah yang sama sekali lagi: /ena-lab-dev-kit:setujui ${g} ${fitur}`);
    }
    // Cara menggabungkan PR ditentukan sekali. Fitur yang rencananya sudah pernah disetujui tetap memakai caranya semula.
    const lama = bacaPersetujuan(akar, fitur);
    if (gerbang === 2 && urutan?.length && !beda.pernah && !lama.alur && !lama.pr) alurBaru = pilihAlur(urutan);
    if (beda.pernah && !beda.teks) catatanDokumen = `Isi ${dokumen.join(", ")} sama dengan persetujuan sebelumnya. Persetujuan ini berlaku untuk dokumen gerbang sebelumnya yang baru.`;
  }
  if (gerbang === 3) {
    const belum = filePerubahan(akar, "HEAD").filter((f) => !berkasDokumen(f));
    if (belum.length) throw new Tolak(`Kode belum di-commit: ${belum.slice(0, 5).join(", ")}. Commit kodenya dulu, atau minta Claude melakukannya.`);
    ({ dasar, tujuan } = dasarPr(akar, profil, fitur) ?? {});
    if (!dasar) throw new Tolak("Branch utama di profil tidak ditemukan, jadi perubahan kode tidak bisa diperiksa.");
    const terbaru = versiTerbaru(akar, tujuan);
    const bentrok = bentrokDengan(akar, terbaru);
    if (bentrok.length) throw new Tolak(`Branch ini bentrok dengan isi terbaru ${tujuan}, jadi belum bisa digabung. File yang bentrok: ${bentrok.join(", ")}.\nJalankan di terminal:\ngit merge ${terbaru}\nMinta Claude membantu menyelesaikan bentroknya, lalu kamu yang commit. Setelah itu ulangi uji dan review, karena kodenya berubah.`);
    const besar = periksaPerubahan(akar, profil, dasar, filePerubahan(akar, dasar));
    if (besar.length) throw new Tolak(`Ada file yang terlalu besar:\n${besar.map((b) => `- ${jelaskan(b)}`).join("\n")}\nPisahkan dulu, lalu uji dan review ulang.`);
    const temuan = semuaTemuan(akar, profil).daftar;
    const menahan = temuanMenahan(akar, temuan, fitur, pr?.id);
    if (menahan.length) throw new Tolak(`Masih ada temuan yang wajib diselesaikan dulu:\n${menahan.map((t) => `- ${t.id} (${t.repo}) ${t.judul}: ${keadaan(t)}`).join("\n")}\nKetik /ena-lab-dev-kit:bangun ${fitur} untuk mengerjakannya.`);
    temuanDicatat = temuan.filter((t) => t.fitur === fitur && t.pr === (pr?.id ?? "-") && !t.beres);
    const lain = dokumenFiturLain(akar, dasar, fitur);
    const tidakAda = sertakan.filter((n) => !lain.has(n));
    if (tidakAda.length) throw new Tolak(`Branch ini tidak membawa dokumen fitur ${tidakAda.join(", ")}, jadi tidak ada yang perlu disertakan.`);
    const belumSetuju = new Map([...lain].filter(([n]) => !sertakan.includes(n)));
    if (belumSetuju.size) {
      throw new Tolak(`Branch ini juga membawa dokumen fitur lain:\n${daftarFiturLain(belumSetuju)}\n\nBila tidak sengaja, keluarkan dengan perintah ini di terminal. Filenya tetap ada di komputermu:\n${caraKeluarkan(belumSetuju, dasar, fitur)}\n\nBila memang harus ikut, ketik: /ena-lab-dev-kit:setujui 3 ${fitur}${namaPr ? ` ${namaPr}` : ""} sertakan ${[...lain.keys()].join(" ")}`);
    }
    for (const nama of dokumen) {
      const { adaKolom, salah: rincian } = rincianCelah(fs.readFileSync(path.join(folder, nama), "utf8"));
      if (rincian.length) throw new Tolak(pesanCelah(nama, rincian));
      if (path.basename(nama) === "hasil-review.md" && !adaKolom) catatanDokumen = "PERHATIKAN: tabel temuan di hasil-review.md belum punya kolom Jenis, jadi dev-kit tidak bisa memeriksa apakah ada rincian celah yang ikut ter-commit. Periksa sendiri sebelum mengirimnya.";
    }
    if (pr?.akhir && tertinggalDariUtama(akar, profil, "HEAD")) catatanDokumen += `${catatanDokumen ? "\n" : ""}PERHATIKAN: branch utama berubah lagi setelah diuji. Ambil dulu perubahannya bila menyentuh bagian yang sama:\n${caraAmbilUtama(akar, profil, fitur)}`;
    kode = git(["rev-parse", "HEAD"], akar).trim();
  }

  // 4. Catat dan simpan.
  const pusat = pusatKoordinasi(akar, profil);
  const diwawancarai = gerbang < 3 && Boolean(bacaWawancara(pusat)[fitur]);
  const dilepas = gerbang === 1 && diwawancarai ? lepaskanFolder(akar, fitur, pusat) : null;
  if (gerbang === 2 && diwawancarai) periksaCabang(akar, fitur, pusat);
  if (dilepas) console.log(dilepas);
  const branch = siapkanBranch(akar, profil, fitur, gerbang !== 3);
  const pada = new Date().toISOString();
  const data = catatanFitur(akar, fitur);
  const isiGerbang = {
    oleh, email, pada,
    dokumen: Object.fromEntries(dokumen.map((n) => [n, sidikFile(path.join(folder, n))])),
    ...(kode ? { kode } : {}),
  };
  if (alurBaru?.kumpul) data.alur = KUMPUL;
  if (!pr) data.gerbang[g] = isiGerbang;
  // Dicatat per PR, dan file yang dipakai bersama tidak disentuh, supaya PR lain yang berjalan bersamaan tidak bentrok.
  const catatanPr = pr && { id: pr.id, ...isiGerbang, ...(sertakan.length ? { dokumenLain: sertakan } : {}) };
  if (pr) catatAktif(akar, fitur, branch, pr.id);
  // Gerbang sesudahnya dibuka ulang, karena dasarnya berubah.
  const dibuka = [];
  for (let i = gerbang + 1; i <= 4; i++) if (data.gerbang[i]) { delete data.gerbang[i]; dibuka.push(i); }
  const prTunggal = pr && urutan.filter((p) => p.repo === pr.repo).length === 1;
  const pesan = [`docs(${fitur}): setujui gerbang ${g} (${NAMA_GERBANG[g]})${pr ? ` untuk ${pr.id}` : ""}`, `Disetujui-oleh: ${oleh} <${email}>`];
  simpanDokumen(akar, fitur, pesan, (_, tracker) => {
    if (catatanPr) {
      const file = path.join(folder, folderPr(pr.id), FILE_PERSETUJUAN);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, `${JSON.stringify(catatanPr, null, 2)}\n`);
      if (!prTunggal && !pr.akhir) return;
    } else fs.writeFileSync(path.join(folder, FILE_PERSETUJUAN), `${JSON.stringify(data, null, 2)}\n`);
    perbaruiTracker(tracker, fitur, oleh, {
      [gerbang]: `Disetujui ${sel(oleh)}, ${pada.slice(0, 10)}${pr ? ` (${pr.id})` : ""}`,
      ...(gerbang === 2 && new Set(urutan?.map((p) => p.repo)).size < (urutan?.length ?? 0) ? { 3: "Per PR, lihat pantau" } : {}),
      ...Object.fromEntries(dibuka.map((i) => [i, "Perlu disetujui ulang"])),
    });
  });
  console.log(`BERHASIL: Gerbang ${g} (${NAMA_GERBANG[g]}) untuk ${fitur}${pr ? ` ${pr.id}` : ""} disetujui oleh ${oleh}.`);
  if (catatanDokumen) console.log(catatanDokumen);
  if (diwawancarai) catatWawancara(pusat, fitur, { dibatalkan: null, selesai: gerbang === 2 ? pada : null, laporan: null, syarat: [], syaratTerpenuhi: null, ...(gerbang === 1 ? { cabang: branch } : {}) });
  if (diwawancarai && gerbang === 2) console.log(caraLapor(fitur));
  if (dibuka.length) console.log(`Gerbang ${dibuka.join(", ")} perlu disetujui ulang.`);
  console.log(`Commit dokumen: ${git(["rev-parse", "--short", "HEAD"], akar).trim()} di branch ${branch}`);
  kirimDokumen(akar, profil, branch);
  if (alurBaru?.alasan) console.log(alurBaru.alasan);
  const semuaPr = urutan ? statusUrutan(akar, profil, fitur, urutan) : null;
  const lanjutan = pr ? semuaPr.pr.filter((p) => [...p.mulai, ...p.gabung].includes(pr.id)).map((p) => `${p.id} (${p.repo})`) : [];
  if (lanjutan.length) console.log(`Yang menunggu ${pr.id} digabung: ${lanjutan.join(", ")}`);
  if (temuanDicatat.length) console.log(`Temuan yang dicatat dan tidak menahan PR ini:\n${temuanDicatat.map((t) => `- ${t.id} (${t.repo}) ${t.judul}${t.sifat === "wajib" ? `. ${keadaan(t)}` : ""}`).join("\n")}`);
  if (gerbang === 3) {
    const belum = belumDicoba(path.join(folder, `${hasil}hasil-uji.md`));
    if (belum.length) {
      console.log(pr && !pr.akhir && pakaiKumpul(akar, fitur)
        ? `${belum.length} hal di hasil uji belum dicentang, dan dibawa ke uji penuh di PR akhir.`
        : `PERHATIKAN: ${belum.length} hal di hasil uji belum dicentang. Setelah digabung ke ${tujuan}, perubahan ini bisa ikut dirilis, jadi pastikan sudah dicoba:\n${belum.map((b) => `- ${b}`).join("\n")}`);
    }
    const terakhir = pr !== null && semuaPr.milikSendiri.every((p) => p.id === pr.id || p.status === "digabung");
    const lewat = pr && !pr.akhir && pakaiKumpul(akar, fitur) ? ciMelewatkan(akar, tujuan) : [];
    if (lewat.length) console.log(`PERHATIKAN: CI di ${lewat.join(", ")} tidak berjalan untuk PR ke ${tujuan}, karena hanya diatur untuk branch lain. Tambahkan "${tujuan.split("/")[0]}/**" di pull_request.branches supaya PR kecil ikut diperiksa.`);
    console.log(`\n${siapkanPr({ akar, dasar, utama: tujuan, branch, fitur, pr, menunggu: lanjutan, oleh, lain: sertakan, terakhir, hasil })}`);
  }
  if (gerbang === 2 && urutan) console.log(`Status PR:\n${daftarStatus(semuaPr.pr)}`);
  if (gerbang === 2 && lingkup === "bersama") {
    console.log(`Fitur ini dikerjakan bersama. Di sini dan di repo pasangannya, langsung ketik /ena-lab-dev-kit:bangun ${fitur}. Dokumennya terbawa otomatis.`);
  }
});
