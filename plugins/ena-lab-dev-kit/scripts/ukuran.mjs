// Aturan ukuran file. File baru tidak boleh melewati batas. File lama yang sudah besar tidak boleh
// bertambah dibanding branch utama, sehingga tidak perlu daftar pengecualian yang bisa diubah agent.
import fs from "node:fs";
import path from "node:path";
import { cocokGlob, git, gitAtauNull } from "./lib.mjs";

export const MAKS_BAWAAN = 300;
const AKHIRAN_KODE = new Set(
  ("js jsx ts tsx mjs cjs mts cts vue svelte astro dart php py rb go rs java kt kts swift scala cs fs vb c h cc cpp hpp m mm " +
    "ex exs erl clj lua pl r jl sql css scss sass less html hbs ejs twig sh ps1").split(" "),
);
const BUATAN_MESIN = [
  "**/node_modules/**", "**/vendor/**", "**/dist/**", "**/build/**", "**/generated/**", "**/migrations/**",
  "**/*.g.dart", "**/*.freezed.dart", "**/*.gen.*", "**/*.generated.*", "**/*.min.*", "**/*.pb.*", "**/*_pb2.py", "**/*.designer.cs",
];

// Baris kosong tidak dihitung, supaya kode tidak dipadatkan demi lolos.
export const hitungBaris = (teks) => teks.split("\n").filter((b) => b.trim()).length;

export function batasFile(rel, profil) {
  const aturan = profil?.ukuranFile ?? {};
  if (!AKHIRAN_KODE.has(path.extname(rel).slice(1).toLowerCase())) return null;
  if (cocokGlob(rel, [...BUATAN_MESIN, ...(aturan.kecuali ?? [])])) return null;
  for (const [glob, maks] of Object.entries(aturan.khusus ?? {})) if (cocokGlob(rel, [glob])) return maks;
  return aturan.maks ?? MAKS_BAWAAN;
}

function barisDi(akar, commit, rel) {
  try {
    return hitungBaris(git(["show", `${commit}:${rel}`], akar));
  } catch {
    return 0;
  }
}

// Mengembalikan null bila sesuai, atau rincian pelanggarannya.
export function periksaFile(akar, profil, rel, dasar, asal = rel) {
  const maks = batasFile(rel, profil);
  const file = path.join(akar, rel);
  if (maks === null || !fs.existsSync(file) || !fs.lstatSync(file).isFile()) return null;
  const kini = hitungBaris(fs.readFileSync(file, "utf8"));
  if (kini <= maks) return null;
  const lama = dasar ? barisDi(akar, dasar, asal) : 0;
  if (lama > maks && kini <= lama) return null;
  return { rel, kini, maks, lama: lama > maks ? lama : null };
}

export const jelaskan = ({ rel, kini, maks, lama }) =>
  lama
    ? `${rel}: ${kini} baris, bertambah dari ${lama} (batas ${maks}). File lama yang besar tidak boleh bertambah.`
    : `${rel}: ${kini} baris, melewati batas ${maks}.`;

export function periksaPerubahan(akar, profil, dasar, daftar) {
  const asal = new Map();
  const nama = (gitAtauNull(["diff", "--name-status", "-M", "-z", dasar, "--"], akar) ?? "").split("\0");
  for (let i = 0; i < nama.length; i++) {
    if (/^R\d+$/.test(nama[i])) {
      asal.set(nama[i + 2], nama[i + 1]);
      i += 2;
    } else i += 1;
  }
  return daftar.map((f) => periksaFile(akar, profil, f, dasar, asal.get(f) ?? f)).filter(Boolean);
}

export function semuaMelebihi(akar, profil) {
  return git(["ls-files", "--cached", "--others", "--exclude-standard", "-z"], akar)
    .split("\0").filter(Boolean)
    .map((f) => periksaFile(akar, profil, f, null)).filter(Boolean)
    .sort((a, b) => b.kini - a.kini);
}
