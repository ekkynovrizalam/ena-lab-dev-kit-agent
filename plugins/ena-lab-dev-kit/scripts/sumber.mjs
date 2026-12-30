// Satu sumber dokumen fitur: versi terakhir yang disetujui di project inti.
// Dibaca dari commit di semua branch, bukan dari file yang sedang terbuka, jadi tidak bergantung pada branch project inti saat ini.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { FILE_PERSETUJUAN, FOLDER_FITUR, Tolak, folderPr, fileSistem, git, gitAtauNull } from "./lib.mjs";

const letak = (fitur, nama) => `${FOLDER_FITUR}/${fitur}/${nama}`;

// Isi beberapa file di beberapa branch, dalam satu kali panggilan Git. Yang tidak ada dilewati. Mengembalikan [{ ref, isi }].
function bacaBanyak(akar, ref, daftarFile) {
  const minta = ref.flatMap((x) => daftarFile.map((f) => ({ ref: x, f })));
  if (!minta.length) return [];
  const r = spawnSync("git", ["cat-file", "--batch"], { cwd: akar, input: `${minta.map((m) => `${m.ref}:${m.f}`).join("\n")}\n`, maxBuffer: 256 * 1024 * 1024 });
  const hasil = [];
  let i = 0;
  for (const m of minta) {
    const akhir = r.stdout.indexOf(10, i);
    if (akhir === -1) break;
    const ukuran = r.stdout.toString("utf8", i, akhir).match(/ blob (\d+)$/)?.[1];
    i = akhir + 1;
    if (ukuran === undefined) continue; // Tidak ada di branch ini.
    hasil.push({ ref: m.ref, isi: r.stdout.toString("utf8", i, i + Number(ukuran)) });
    i += Number(ukuran) + 1;
  }
  return hasil;
}

const uraiJson = (isi) => {
  try {
    return JSON.parse(isi);
  } catch {
    return {};
  }
};

// Catatan PR yang lolos gerbang 3 di branch yang disebut, baik di folder PR-nya maupun di catatan lama. Yang belakangan menang.
export function catatanPrDi(akar, fitur, ref, id) {
  const file = [FILE_PERSETUJUAN, ...id.map((x) => `${folderPr(x)}/${FILE_PERSETUJUAN}`)].map((n) => letak(fitur, n));
  return Object.assign({}, ...bacaBanyak(akar, ref, file).map(({ isi }) => uraiJson(isi)).map((c) => (c.id ? { [c.id]: c } : c.pr ?? {})));
}

function semuaRef(akar) {
  return git(["for-each-ref", "--sort=-committerdate", "--format=%(refname)", "refs/heads", "refs/remotes/origin"], akar)
    .split("\n").filter((r) => r && r !== "refs/remotes/origin/HEAD");
}
const bacaDiSemuaBranch = (akar, file) => bacaBanyak(akar, semuaRef(akar), [file]);

const namaRef = (ref) => ref.replace(/^refs\/(heads|remotes)\//, "");

function catatanSemuaBranch(akar, fitur) {
  return bacaDiSemuaBranch(akar, letak(fitur, FILE_PERSETUJUAN)).flatMap(({ ref, isi }) => {
    try {
      const data = JSON.parse(isi);
      return data.gerbang ? [{ ref, data }] : [];
    } catch {
      return [];
    }
  });
}

// Branch yang memuat dokumen fitur ini, untuk mengarahkan pengguna bila branch yang terbuka tidak memuatnya.
export function branchMemuat(akar, fitur) {
  const semua = [...new Set([...catatanSemuaBranch(akar, fitur), ...bacaDiSemuaBranch(akar, letak(fitur, "kebutuhan.md"))].map((r) => r.ref))];
  const lokal = semua.find((r) => r.startsWith("refs/heads/"));
  return lokal || semua[0] ? namaRef(lokal ?? semua[0]).replace(/^origin\//, "") : null;
}

export const adaFitur = (akar, fitur) => fs.existsSync(path.join(akar, FOLDER_FITUR, fitur)) || branchMemuat(akar, fitur) !== null;

// Catatan PR yang lolos gerbang 3, digabung dari semua branch.
export const catatanPr = (akar, fitur, id) => catatanPrDi(akar, fitur, semuaRef(akar).reverse(), id);

// Persetujuan terbaru yang gerbang 1 dan 2-nya lengkap, atau null. Revisi yang belum disetujui tidak dihitung.
export function versiResmi(akar, fitur) {
  const waktu = ({ data }) => [data.gerbang[1].pada, data.gerbang[2].pada].sort().at(-1);
  const lengkap = catatanSemuaBranch(akar, fitur).filter(({ data }) => data.gerbang[1] && data.gerbang[2]);
  const pilihan = lengkap.sort((a, b) => waktu(b).localeCompare(waktu(a)))[0];
  if (!pilihan) return null;
  const commit = git(["log", "-1", "--format=%H", pilihan.ref, "--", letak(fitur, FILE_PERSETUJUAN)], akar).trim();
  return { ref: pilihan.ref, branch: namaRef(pilihan.ref), commit, gerbang: pilihan.data.gerbang, alur: pilihan.data.alur, pada: waktu(pilihan) };
}

const sidik = (isi) => createHash("sha256").update(isi.toString("utf8").replace(/\r\n/g, "\n")).digest("hex");

// Isi semua dokumen versi resmi: Map nama file ke Buffer. Yang dikunci gerbang dicocokkan dengan sidiknya.
export function dokumenResmi(akar, fitur, resmi) {
  const folder = `${FOLDER_FITUR}/${fitur}/`;
  const terkunci = { ...resmi.gerbang[1].dokumen, ...resmi.gerbang[2].dokumen };
  const daftar = (ref) => git(["ls-tree", "-r", "-z", ref, "--", folder], akar).split("\0").filter((b) => /^100/.test(b)).map((b) => b.slice(b.indexOf("\t") + 1 + folder.length)).filter((f) => !fileSistem(f));
  const isi = (ref, f) => git(["show", `${ref}:${folder}${f}`], akar, { encoding: "buffer" });
  const hasil = new Map(daftar(resmi.ref).filter((f) => !Object.hasOwn(terkunci, f)).map((f) => [f, isi(resmi.ref, f)]));
  const adaDiCommit = new Set(daftar(resmi.commit));
  for (const [f, s] of Object.entries(terkunci)) {
    const b = adaDiCommit.has(f) ? isi(resmi.commit, f) : null;
    if (!b || sidik(b) !== s) throw new Tolak(`Isi ${f} yang disetujui tidak ditemukan di branch ${resmi.branch}. Setujui ulang gerbangnya di project inti.`);
    hasil.set(f, b);
  }
  return hasil;
}

// Memberi tahu bila dokumen di project inti sedang direvisi, tanpa menghentikan pekerjaan di repo ini.
export function sedangDirevisi(akar, fitur, resmi) {
  const folder = path.join(akar, FOLDER_FITUR, fitur);
  if (!fs.existsSync(folder) || gitAtauNull(["merge-base", "--is-ancestor", resmi.commit, "HEAD"], akar) === null) return [];
  return Object.entries({ ...resmi.gerbang[1].dokumen, ...resmi.gerbang[2].dokumen })
    .filter(([f, s]) => !fs.existsSync(path.join(folder, f)) || sidik(fs.readFileSync(path.join(folder, f))) !== s).map(([f]) => f);
}
