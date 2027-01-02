// Memeriksa isi .claude/dev-kit.json: node cek-profil.mjs
import fs from "node:fs";
import path from "node:path";
import { FILE_PROFIL, Tolak, akarRepo, bacaJson, jalankan, wajibProfil } from "./lib.mjs";
import { repoTerkait } from "./pasangan.mjs";

jalankan(() => {
  const akar = akarRepo();
  const p = wajibProfil(akar);
  const salah = [];
  const peringatan = [];
  const daftarTeks = (n) => Array.isArray(p[n]) && p[n].length > 0 && p[n].every((x) => typeof x === "string" && x);
  if (typeof p.nama !== "string" || !p.nama) salah.push("nama wajib diisi");
  if (typeof p.adaLayar !== "boolean") salah.push("adaLayar harus true atau false");
  if (!daftarTeks("branchUtama")) salah.push('branchUtama harus daftar, misalnya ["main"]');
  if (!daftarTeks("folderTest")) salah.push('folderTest harus daftar, misalnya ["test/**"]');
  else if (p.folderTest.some((g) => /^(\*\*?|\.|\/|\.\/)\/?(\*\*?)?$/.test(g))) salah.push("folderTest terlalu luas, sebutkan foldernya");
  if (!p.perintah?.test) salah.push("perintah.test wajib diisi");
  if (!p.perintah?.lint) peringatan.push("perintah.lint kosong");
  for (const [g, daftar] of Object.entries(p.penyetuju ?? {})) {
    if (!["1", "2", "3", "4"].includes(g) || !Array.isArray(daftar)) salah.push(`penyetuju.${g} harus daftar email untuk gerbang 1 sampai 4`);
    else if (!daftar.length) peringatan.push(`penyetuju gerbang ${g} kosong, jadi siapa pun boleh menyetujui`);
  }
  if (!p.penyetuju) peringatan.push("penyetuju belum diisi, jadi siapa pun boleh menyetujui setiap gerbang");
  if (![1, 2, 3].includes(p.keamanan?.asvs)) salah.push("keamanan.asvs harus 1, 2, atau 3");
  if (p.versi !== undefined && (typeof p.versi !== "object" || p.versi === null || Array.isArray(p.versi) || Object.values(p.versi).some((v) => typeof v !== "string"))) salah.push('versi harus berisi nama alat dan versinya, misalnya {"flutter": "3.38.2"}');
  if (p.awalanBranch !== undefined && !/^[a-z][a-z0-9-]*$/.test(p.awalanBranch)) salah.push('awalanBranch harus satu kata huruf kecil, misalnya "feat"');
  const uk = p.ukuranFile;
  const bulat = (n) => Number.isInteger(n) && n > 0;
  if (!uk) peringatan.push("ukuranFile belum diisi, jadi dipakai batas bawaan 300 baris");
  else {
    if (!bulat(uk.maks)) salah.push("ukuranFile.maks harus angka, misalnya 300");
    if (uk.kecuali !== undefined && !Array.isArray(uk.kecuali)) salah.push("ukuranFile.kecuali harus daftar");
    if (Object.values(uk.khusus ?? {}).some((n) => !bulat(n))) salah.push("ukuranFile.khusus harus berisi angka");
  }
  const wpr = p.koordinasi?.workerPerRepo;
  const maksFolder = p.paralel?.maks ?? 3;
  if (wpr !== undefined && !bulat(wpr)) salah.push("koordinasi.workerPerRepo harus angka mulai dari 1");
  else if (wpr > 1 && wpr > maksFolder - 1) peringatan.push(`koordinasi.workerPerRepo ${wpr} tidak akan tercapai, karena hanya boleh ada ${maksFolder - 1} folder di luar folder utama. Naikkan paralel.maks menjadi ${wpr + 1}`);
  const terkait = p.repoTerkait ?? [];
  if (!Array.isArray(terkait) || terkait.some((r) => !r?.nama || !r?.jalur)) salah.push("repoTerkait harus daftar berisi nama dan jalur");
  else {
    if (terkait.filter((r) => r.induk).length > 1) salah.push("repoTerkait hanya boleh punya satu induk");
    if (terkait.some((r) => path.isAbsolute(r.jalur))) peringatan.push("jalur di repoTerkait sebaiknya relatif, misalnya ../nama-repo. Letak khusus di satu komputer ditulis di .claude/dev-kit.local.json");
    for (const r of repoTerkait(akar, p)) if (!r.ada) peringatan.push(`repo terkait ${r.nama} tidak ditemukan di ${r.jalur}`);
  }
  if (p.kontrakApi && !fs.existsSync(path.join(akar, p.kontrakApi))) peringatan.push(`kontrakApi "${p.kontrakApi}" belum ada`);
  const pengaturan = path.join(akar, ".claude/settings.json");
  if (!fs.existsSync(pengaturan) || bacaJson(pengaturan).permissions?.blockReadsOutsideWorkingDirectories !== true) {
    peringatan.push("permissions.blockReadsOutsideWorkingDirectories di .claude/settings.json belum true, jadi folder di luar repo bisa dibaca saat plugin tidak aktif");
  }
  if (!fs.existsSync(path.join(akar, "AGENTS.md"))) peringatan.push("AGENTS.md belum ada");
  if (p.adaLayar && !fs.existsSync(path.join(akar, "DESIGN.md"))) peringatan.push("DESIGN.md belum ada, padahal project punya layar");
  for (const w of peringatan) console.log(`PERHATIKAN: ${w}`);
  if (salah.length) throw new Tolak(`${FILE_PROFIL} belum benar:\n${salah.map((s) => `- ${s}`).join("\n")}`);
  console.log("Profil benar.");
});
