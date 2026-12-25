// Memeriksa isi .claude/dev-kit.json: node cek-profil.mjs
import fs from "node:fs";
import path from "node:path";
import { FILE_PROFIL, Tolak, akarRepo, jalankan, wajibProfil } from "./lib.mjs";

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
  const uk = p.ukuranFile;
  const bulat = (n) => Number.isInteger(n) && n > 0;
  if (!uk) peringatan.push("ukuranFile belum diisi, jadi dipakai batas bawaan 300 baris");
  else {
    if (!bulat(uk.maks)) salah.push("ukuranFile.maks harus angka, misalnya 300");
    if (uk.kecuali !== undefined && !Array.isArray(uk.kecuali)) salah.push("ukuranFile.kecuali harus daftar");
    if (Object.values(uk.khusus ?? {}).some((n) => !bulat(n))) salah.push("ukuranFile.khusus harus berisi angka");
  }
  if (p.kontrakApi && !fs.existsSync(path.join(akar, p.kontrakApi))) peringatan.push(`kontrakApi "${p.kontrakApi}" belum ada`);
  if (!fs.existsSync(path.join(akar, "AGENTS.md"))) peringatan.push("AGENTS.md belum ada");
  if (p.adaLayar && !fs.existsSync(path.join(akar, "DESIGN.md"))) peringatan.push("DESIGN.md belum ada, padahal project punya layar");
  for (const w of peringatan) console.log(`PERHATIKAN: ${w}`);
  if (salah.length) throw new Tolak(`${FILE_PROFIL} belum benar:\n${salah.map((s) => `- ${s}`).join("\n")}`);
  console.log("Profil benar.");
});
