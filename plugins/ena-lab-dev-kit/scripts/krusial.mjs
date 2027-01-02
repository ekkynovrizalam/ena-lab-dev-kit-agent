// Mengenali perubahan yang harus diputuskan pengguna, dari diff dan bukan dari penilaian worker.
import fs from "node:fs";
import path from "node:path";
import { FOLDER_FITUR, berkasDokumen, cocokGlob, filePerubahan, git, gitAtauNull } from "./lib.mjs";

const PAKET = /(^|\/)(package\.json|composer\.json|pubspec\.yaml|requirements[\w-]*\.txt|pyproject\.toml|Pipfile|Gemfile|go\.mod|Cargo\.toml|pom\.xml|build\.gradle(\.kts)?|[\w.-]+\.csproj)$/;
const KELOMPOK_JSON = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies", "require", "require-dev"];
export const MIGRASI = /migrat|\.sql$/i;
const TURUN = /exports\.down\b|\bdown\s*[:=(]|--\s*(migrate:?\s*)?down\b|--\s*\+goose\s+down/i;
const MERUSAK = /\b(drop\s+(table|column|schema|database)|truncate\b|delete\s+from|(drop|remove|delete)(Table|Column|Collection)\w*\s*\()/i;
const ATURAN = ["**/.github/workflows/**", ".github/workflows/**", ".gitlab-ci.yml", ".claude/**", "AGENTS.md", "CLAUDE.md", "**/AGENTS.md", "**/CLAUDE.md"];
const DILEWATI = /\b(it|test|describe)\.(skip|todo)\b|\bx(it|describe)\s*\(|\bskip\s*:\s*(true|['"])|@(Disabled|Ignore)\b|@pytest\.mark\.skip/;

const isiDi = (akar, ref, f) => gitAtauNull(["show", `${ref}:${f}`], akar) ?? "";
const isiKini = (akar, f) => (fs.existsSync(path.join(akar, f)) ? fs.readFileSync(path.join(akar, f), "utf8") : "");
const barisBaru = (lama, kini) => {
  const ada = new Set(lama.split("\n").map((b) => b.trim()));
  return kini.split("\n").map((b) => b.trim()).filter((b) => b && !ada.has(b));
};

function paketBaru(f, lama, kini) {
  if (/\.json$/.test(f)) {
    const nama = (teks) => {
      try {
        const j = JSON.parse(teks);
        return KELOMPOK_JSON.flatMap((k) => Object.keys(j[k] ?? {}));
      } catch {
        return [];
      }
    };
    const dulu = nama(lama);
    return nama(kini).filter((n) => !dulu.includes(n));
  }
  // Nomor versi yang berubah tidak dihitung sebagai library baru.
  const token = (b) => b.match(/(?:implementation|api|compileOnly|testImplementation|gem|include=|<artifactId>|require)?[\s("'=]*([A-Za-z@][\w@./:-]*)/i)?.[1]?.replace(/:[\d.]+$/, "").replace(/:$/, "") ?? "";
  const dulu = new Set(lama.split("\n").map((b) => token(b.trim())));
  return [...new Set(barisBaru(lama, kini).filter((b) => !/^(#|\/\/|version|name|description|\[|<\/)/.test(b)).map(token).filter((n) => n && !dulu.has(n)))];
}

// Mengembalikan [{ jenis, isi }]. Yang sudah tertulis di rencana yang disetujui tidak dihitung sebagai hal baru.
export function deteksiKrusial(akar, profil, fitur, dasar) {
  const rencana = isiKini(akar, `${FOLDER_FITUR}/${fitur}/rencana.md`);
  const hasil = [];
  const tambah = (jenis, isi) => hasil.push({ jenis, isi });
  for (const f of filePerubahan(akar, dasar)) {
    const ada = fs.existsSync(path.join(akar, f));
    const uji = cocokGlob(f, profil.folderTest ?? []);
    if (berkasDokumen(f)) {
      if (/\/(kebutuhan|analisis|rencana|kontrak)\.md$|\/mockup\//.test(f) && gitAtauNull(["cat-file", "-e", `${dasar}:${f}`], akar) !== null) tambah("kebutuhan", `${f} berubah`);
      continue;
    }
    if (cocokGlob(f, ATURAN)) tambah("aturan", `${f} berubah`);
    if (uji && !ada) tambah("aturan", `test ${f} dihapus`);
    if (!ada) continue;
    const [lama, kini] = [isiDi(akar, dasar, f), isiKini(akar, f)];
    if (uji && barisBaru(lama, kini).some((b) => DILEWATI.test(b))) tambah("aturan", `ada test yang dilewati di ${f}`);
    if (PAKET.test(f)) {
      const baru = paketBaru(f, lama, kini).filter((n) => !rencana.includes(n));
      if (baru.length) tambah("biaya", `library baru di ${f}: ${baru.slice(0, 8).join(", ")}`);
    }
    if (MIGRASI.test(f) && !uji && !/[._-]down\./i.test(f)) {
      // Bagian mundur sebuah migrasi memang menghapus yang baru dibuat, jadi hanya bagian majunya yang diperiksa.
      const maju = kini.split(TURUN)[0];
      const merusak = barisBaru(lama, maju).filter((b) => !/^(--|\/\/|#|\*)/.test(b)).find((b) => MERUSAK.test(b));
      if (merusak) tambah("data", `migrasi ${f} menghapus data atau kolom`);
    }
  }
  return hasil;
}

const RAHASIA_FILE = /(^|\/)(\.env(\.(?!example|sample|template)[\w-]+)?|id_(rsa|ed25519|ecdsa)|[\w.-]+\.(pem|p12|pfx|jks|keystore))$/i;
const RAHASIA_ISI = /-----BEGIN [A-Z ]*PRIVATE KEY-----|\bAKIA[0-9A-Z]{16}\b|\bgh[pousr]_[A-Za-z0-9]{36,}\b|\bsk-ant-[\w-]{20,}/;
export const berkasRahasia = (akar, daftar) => daftar.filter((f) => {
  const file = path.join(akar, f);
  if (RAHASIA_FILE.test(f)) return fs.existsSync(file);
  return fs.existsSync(file) && fs.statSync(file).size < 1e6 && RAHASIA_ISI.test(fs.readFileSync(file, "latin1"));
});

export const adaTandaBentrok = (akar) => git(["diff", "--name-only", "--diff-filter=U", "-z"], akar).split("\0").filter((f) => f && /^(<{7}|>{7}) /m.test(isiKini(akar, f)));
