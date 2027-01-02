// Hook PreToolUse untuk Bash dan PowerShell.
// Agent boleh commit dan push di branch kerjanya, tetapi tidak boleh tag atau merge, tidak boleh memalsukan persetujuan,
// dan harus meminta izin sebelum membuka folder di luar repo.
// Ini lapis pertama. Skrip lain yang memanggil git sendiri tetap harus ditahan proteksi branch di GitHub.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cariBuang } from "./buang-perubahan.mjs";
import { FILE_PERSETUJUAN, FOLDER_FITUR, bacaProfil, gitAtauNull, masukanHook, tanyaHook, tolakHook } from "./lib.mjs";
import { bacaKoordinator, folderSemuaProyek, sudahDisebut } from "./proyek.mjs";
import { alasanTolakCommit } from "./izin-commit.mjs";
import { tanyaAtauTolak } from "./izin-worker.mjs";
import { nilaiOpsi, periksaPembuatanPr } from "./izin-pr.mjs";
import { salahNamaBranch } from "./nama-branch.mjs";
import { buatPemeriksa, bukaTilde, folderSementara, jalurAsli, pesanIzin } from "./wilayah.mjs";

const GIT_TERLARANG = new Set([
  "commit", "push", "merge", "rebase", "cherry-pick", "revert", "am",
  "commit-tree", "update-ref", "fast-import", "filter-branch", "send-pack", "replace",
]);
const GIT_OPSI_BERNILAI = new Set([
  "-C", "-c", "--git-dir", "--work-tree", "--namespace", "--exec-path", "--config-env", "--super-prefix",
]);
const SHELL = new Set(["sh", "bash", "zsh", "dash", "ksh", "fish", "cmd", "powershell", "pwsh", "eval", "iex", "invoke-expression", "wsl"]);
const PENAFSIR = new Set(["node", "python", "python3", "py", "ruby", "perl", "php", "deno", "bun"]);
const PEMBACA = new Set([
  "echo", "printf", "grep", "egrep", "rg", "cat", "head", "tail", "less", "more", "ls", "wc", "jq", "diff",
  "man", "which", "type", "test", "[", "write-output", "write-host", "select-string", "get-content", "gc",
]);

// sed -n 1,20p hanya menampilkan baris. Bentuk sed lain bisa menulis file.
const hanyaMembaca = (kata) => PEMBACA.has(nama(kata[0])) || (nama(kata[0]) === "sed" && kata[1] === "-n" && /^[\d,$;p\s]+$/.test(kata[2] ?? "") && !kata.slice(3).some((t) => t.startsWith("-")));

// Pembuatan PR yang ditemukan, juga di dalam perintah bersarang. Diperiksa di akhir, setelah larangan lain.
const buatPr = [];
// Commit dan push yang ditulis langsung, bukan di dalam perintah lain. Branch-nya diperiksa di akhir.
const kirim = [];
let pindahBranch = false;

const nama = (t) => t.replace(/\\/g, "/").split("/").pop().toLowerCase().replace(/\.(exe|cmd|bat)$/, "");

// Isi heredoc adalah teks, kecuali bila dikirim ke shell.
function buangHeredoc(teks) {
  const baris = teks.split("\n");
  const hasil = [];
  for (let i = 0; i < baris.length; i++) {
    hasil.push(baris[i]);
    const m = baris[i].match(/(?<!<)<<-?\s*(["']?)([A-Za-z_][\w-]*)\1/);
    if (!m) continue;
    const akhir = baris.findIndex((b, j) => j > i && b.trim() === m[2]);
    if (akhir === -1) continue;
    const keShell = /(^|[\s;&|(])(\S*\/)?(sh|bash|zsh|dash|ksh)(\s|$)/.test(baris[i]);
    const isi = baris.slice(i + 1, akhir);
    if (keShell) hasil.push(...isi);
    else if (!m[1]) {
      // Tanpa tanda kutip, $(...) dan `...` di dalam heredoc tetap dijalankan shell.
      for (const s of isi.join("\n").matchAll(/\$\(([^)]*)\)|`([^`]*)`/g)) hasil.push(s[1] ?? s[2]);
    }
    i = akhir;
  }
  return hasil.join("\n");
}

// {a,b} ditulis ulang oleh shell menjadi dua kata, jadi diperiksa satu per satu. Tiga penanda ini mewakili kurung dan koma yang tidak dikutip.
const PENANDA = { "{": "\u0001", ",": "\u0002", "}": "\u0003" };
const MAKS_KATA = 200;
function uraikanKurung(token) {
  let hasil = [token];
  while (hasil.some((t) => t.includes(PENANDA["{"]))) {
    if (hasil.length > MAKS_KATA) return [token.split(PENANDA["{"])[0]]; // Folder di depannya tetap diperiksa.
    hasil = hasil.flatMap((t) => {
      const m = t.match(/^([^]*)\u0001([^\u0001\u0003]*)\u0003([^]*)$/);
      return m ? m[2].split(PENANDA[","]).map((x) => m[1] + x + m[3]) : [t];
    });
  }
  return hasil;
}
// Letak penutup bila kurung ini pilihan kata seperti {a,b}, atau -1 bila kurung biasa.
function akhirPilihan(teks, mulai) {
  let tingkat = 0;
  let koma = false;
  for (let j = mulai; j < teks.length && !/[\s;|&()<>"'`\\$]/.test(teks[j]); j++) {
    if (teks[j] === "{") tingkat++;
    else if (teks[j] === "," && tingkat === 1) koma = true;
    else if (teks[j] === "}" && --tingkat === 0) return koma ? j : -1;
  }
  return -1;
}

// Memecah perintah menjadi segmen berisi token, dengan memperhatikan tanda kutip.
export function pecah(teks) {
  const segmen = [];
  const dalam = [];
  let token = "";
  let ada = false;
  let kini = [];
  const tutupToken = () => {
    if (ada) kini.push(...uraikanKurung(token));
    token = "";
    ada = false;
  };
  const tutupSegmen = () => {
    tutupToken();
    if (kini.length) segmen.push(kini);
    kini = [];
  };
  const ambilSubstitusi = (mulai) => {
    let tingkat = 1;
    let j = mulai;
    while (j < teks.length && tingkat > 0) {
      if (teks[j] === "(") tingkat++;
      else if (teks[j] === ")") tingkat--;
      j++;
    }
    dalam.push(teks.slice(mulai, j - 1));
    return j - 1;
  };
  for (let i = 0; i < teks.length; i++) {
    const c = teks[i];
    if (c === "'") {
      const j = teks.indexOf("'", i + 1);
      const ujung = j === -1 ? teks.length : j;
      token += teks.slice(i + 1, ujung);
      ada = true;
      i = ujung;
    } else if (c === '"') {
      ada = true;
      for (i++; i < teks.length && teks[i] !== '"'; i++) {
        if (teks[i] === "\\" && '"\\$`'.includes(teks[i + 1])) token += teks[++i];
        else if (teks[i] === "$" && teks[i + 1] === "(") i = ambilSubstitusi(i + 2);
        else if (teks[i] === "`") {
          const j = teks.indexOf("`", i + 1);
          const ujung = j === -1 ? teks.length : j;
          dalam.push(teks.slice(i + 1, ujung));
          i = ujung;
        } else token += teks[i];
      }
    } else if (c === "\\") {
      if (teks[i + 1] === "\n") i++;
      else if (/[A-Za-z0-9_.]/.test(teks[i + 1] ?? "") && /[:\w.]$/.test(token)) token += "/"; // jalur Windows
      else if (i + 1 < teks.length) {
        token += teks[++i];
        ada = true;
      }
    } else if (c === "$" && teks[i + 1] === "(") {
      i = ambilSubstitusi(i + 2);
      ada = true;
    } else if (c === "#" && !ada) {
      while (i + 1 < teks.length && teks[i + 1] !== "\n") i++;
    } else if (c === "{" && akhirPilihan(teks, i) !== -1) {
      const akhir = akhirPilihan(teks, i);
      token += teks.slice(i, akhir + 1).replace(/[{},]/g, (x) => PENANDA[x]);
      ada = true;
      i = akhir;
    } else if (/[;|&\n(){}`]/.test(c)) {
      if (c === "&" && (teks[i - 1] === ">" || teks[i + 1] === ">")) {
        token += c;
        ada = true;
      } else tutupSegmen();
    } else if (/\s/.test(c)) tutupToken();
    else {
      token += c;
      ada = true;
    }
  }
  tutupSegmen();
  return { segmen, dalam };
}

function aliasGit(sub, cwd) {
  try {
    return execFileSync("git", ["config", "--get", `alias.${sub}`], {
      cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

// langsung: "git" adalah kata pertama perintahnya, tanpa alias, shell, atau program lain di depannya.
function periksaGit(args, cwd, tingkat, langsung = false) {
  let i = 0;
  let folder = cwd;
  while (i < args.length && args[i].startsWith("-")) {
    if (args[i] === "-c" && /^alias\./i.test(args[i + 1] ?? "")) return "alias git sementara";
    // Opsi lain bisa mengganti identitas, hook, atau repo yang dipakai.
    if (args[i] === "-C") folder = path.resolve(folder, bukaTilde(args[i + 1] ?? ""));
    else if (args[i] !== "--no-pager") langsung = false;
    i += GIT_OPSI_BERNILAI.has(args[i]) ? 2 : 1;
  }
  const sub = (args[i] ?? "").toLowerCase();
  const sisa = args.slice(i + 1);
  if (!sub) return null;
  if (["switch", "checkout", "symbolic-ref", "worktree"].includes(sub) || (sub === "branch" && sisa.some((s) => /^(-[mMcCf]|--(move|copy|force))/.test(s)))) pindahBranch = true;
  if (["commit", "push"].includes(sub) && langsung && tingkat === 0) {
    kirim.push({ sub, args: sisa, cwd: folder });
    return null;
  }
  if (GIT_TERLARANG.has(sub)) {
    const batal = ["merge", "rebase", "cherry-pick", "revert", "am"].includes(sub) && sisa.includes("--abort");
    return batal ? null : `git ${sub}`;
  }
  if (sub === "pull" && !sisa.includes("--ff-only")) return "git pull tanpa --ff-only";
  if (sub === "tag") {
    // Tanpa nama tag, git hanya menampilkan daftar, misalnya git tag --sort=-creatordate.
    const tanpaNama = sisa.every((s, j) => s.startsWith("-") || ["--sort", "--format"].includes(sisa[j - 1]) || /^\d*[<>]/.test(s));
    const daftar = tanpaNama || sisa.some((s) => /^(-l|--list|-n\d*|--contains|--points-at|--merged|--no-merged|-v|--verify)$/.test(s));
    return daftar ? null : "git tag";
  }
  if (sub === "subtree" || sub === "lfs" || sub === "svn") {
    return sisa.some((s) => ["push", "merge", "add", "pull", "dcommit"].includes(s)) && sub !== "lfs" ? `git ${sub}` : null;
  }
  if (sub === "config" && sisa.some((s) => /^alias\./i.test(s)) && !sisa.some((s) => /^--(get|list|unset)/.test(s))) {
    return "pembuatan alias git";
  }
  const alias = /^[a-z0-9][\w-]*$/.test(sub) && tingkat < 4 ? aliasGit(sub, cwd) : "";
  if (alias) {
    return alias.startsWith("!")
      ? periksaTeks(alias.slice(1), cwd, tingkat + 1)
      : periksaGit([...pecah(alias).segmen.flat(), ...sisa], cwd, tingkat + 1);
  }
  return null;
}

function periksaGh(args) {
  const [a, b] = args.filter((s, i) => !s.startsWith("-") && !["-R", "--repo"].includes(args[i - 1]));
  if (a === "pr" && b === "merge") return "gh pr merge";
  if (a === "pr" && b === "review" && args.some((s) => s === "--approve" || /^-[a-z]*a[a-z]*$/.test(s))) return "gh pr review --approve";
  if (a === "pr" && ["create", "new"].includes(b)) buatPr.push(args);
  if (a === "release" && ["create", "edit", "delete", "upload"].includes(b)) return `gh release ${b}`;
  if (a === "repo" && b === "sync") return "gh repo sync";
  if (a === "api") {
    const teks = args.join(" ");
    const menulis = /(-X|--method)[ =]?(PUT|POST|PATCH|DELETE)/i.test(teks) || args.some((s) => /^(-f|-F|--field|--raw-field|--input)/.test(s));
    if (menulis && /(\/merges?\b|\/contents\/|\/git\/|mergePullRequest|createCommitOnBranch|\/reviews\b|PullRequestReview|PullRequestAutoMerge)/.test(teks)) return "gh api yang mengubah isi repo";
    if (menulis && (/\/pulls(?=$|[\s"'?])/.test(teks) || /createPullRequest/.test(teks))) buatPr.push(args);
  }
  return null;
}

export function periksaTeks(teks, cwd, tingkat = 0) {
  if (tingkat > 5) return "perintah bersarang terlalu dalam";
  const { segmen, dalam } = pecah(buangHeredoc(teks));
  for (const d of dalam) {
    const h = periksaTeks(d, cwd, tingkat + 1);
    if (h) return h;
  }
  let folder = cwd;
  for (const seg of segmen) {
    let mulai = 0;
    while (mulai < seg.length && /^[A-Za-z_]\w*=/.test(seg[mulai])) mulai++;
    const kata = seg.slice(mulai);
    if (!kata.length || hanyaMembaca(kata)) continue;

    if (nama(kata[0]) === "cd") folder = path.resolve(folder, bukaTilde(kata[1] ?? "~"));
    if (["pushd", "popd", "export", "alias", "source", "."].includes(nama(kata[0]))) pindahBranch = true;
    const gabung = kata.join(" ");
    if (/(setujui|sambungkan|sinkron|cek-urutan|paralel|jalankan-perintah|koordinasi|putar|pekerja|gabung-bagian|koordinasi-data|herdr|aksi-pr)\.mjs/.test(gabung)) return "SETUJUI";
    // Sesi Claude baru yang dibuka agent tidak boleh dipakai untuk mengetik persetujuan.
    if (kata.some((t) => nama(t) === "claude") && /setujui|sambungkan|koordinasi|jawab|kerjakan|dangerously|bypassPermissions/.test(teks)) return "SETUJUI";

    for (let i = 0; i < kata.length; i++) {
      const n = nama(kata[i]);
      let h = null;
      if (n === "git") h = periksaGit(kata.slice(i + 1), folder, tingkat, i === 0 && mulai === 0);
      else if (n === "gh") h = periksaGh(kata.slice(i + 1));
      else if (n === "npm" && /^(version|publish)$/.test(kata[i + 1] ?? "")) h = `npm ${kata[i + 1]}`;
      else if (SHELL.has(n)) {
        for (const t of kata.slice(i + 1)) if (/\s/.test(t)) h ??= periksaTeks(t, cwd, tingkat + 1);
        if (!h && ["eval", "iex", "cmd", "wsl"].includes(n)) h = periksaTeks(kata.slice(i + 1).filter((t) => !/^\/[a-z]$/i.test(t)).join(" "), cwd, tingkat + 1);
      } else if (PENAFSIR.has(n)) {
        const kode = kata.slice(i + 1).join(" ");
        if (/\bgit\b[\s"',[\]]+(?:-\S+[\s"',]+)*(commit|push|merge|tag|rebase)\b/.test(kode)) h = "git lewat skrip";
      }
      if (h) return h;
      if (n === "git" || n === "gh") break;
    }
    if (kata.some((t) => t.includes(FILE_PERSETUJUAN)) && nama(kata[0]) !== "git") return "PERSETUJUAN";
  }
  // Catatan mode koordinasi memuat jawaban pengguna dan daftar sesi koordinator, jadi hanya boleh dibaca.
  const catatan = teks.includes("ena-lab-dev-kit") ? /(koordinasi|sesi|proyek)\.json/ : /koordinasi\.json/;
  if (catatan.test(teks) && !segmen.every((s) => !s.some((t) => catatan.test(t)) || (hanyaMembaca(s) && !s.some((t) => />/.test(t))))) return "PERSETUJUAN";
  // Pengalihan ke file persetujuan, termasuk dari echo atau cat.
  if (new RegExp(`>\\s*["']?[^\\s"'|;&]*${FILE_PERSETUJUAN.replace(".", "\\.")}`).test(teks)) return "PERSETUJUAN";
  return null;
}

const PENCARI_LAPTOP = new Set(["mdfind", "locate", "plocate"]);
const PENCETAK = new Set(["echo", "printf", "write-output", "write-host"]);
const PENCARI_POLA = new Set(["grep", "egrep", "rg", "sed", "awk", "jq"]);

// Mengambil jalur dari satu token, atau null bila token itu bukan jalur yang bisa keluar dari repo.
function jalurDariToken(token) {
  const t = token.replace(/^\d*(>>?|<)&?/, "").replace(/^-[\w-]*=/, "").replace(/^\$(HOME|env:USERPROFILE)(?=$|[\\/])/i, "~");
  if (t.includes("://")) return null;
  if (!/^(~|\/|[A-Za-z]:[\\/])/.test(t) && !/(^|[\\/])\.\.([\\/]|$)/.test(t)) return null;
  return t.split(/[*?[]/)[0];
}

// Mengembalikan jalur pertama di luar wilayah yang diizinkan. Folder awal ikut berpindah setiap ada cd.
function cariLuar(teks, periksa, awal, tingkat = 0) {
  if (tingkat > 5) return null;
  let dasar = awal;
  const { segmen, dalam } = pecah(buangHeredoc(teks).replace(/\$\{HOME\}/g, "$HOME"));
  for (const d of dalam) {
    const h = cariLuar(d, periksa, dasar, tingkat + 1);
    if (h) return h;
  }
  for (const seg of segmen) {
    const kata = seg.map((t) => t.replace(/^[A-Za-z_]\w*=/, ""));
    const alat = nama(kata[0]);
    if (PENCARI_LAPTOP.has(alat)) return "seluruh isi komputer";
    if (alat === "cd" && kata.length === 1) kata.push("~");
    const pola = PENCARI_POLA.has(alat) ? kata.findIndex((t, i) => i > 0 && t !== "" && !t.startsWith("-")) : -1;
    for (let i = 0; i < kata.length; i++) {
      if (i === pola) continue;
      if (PENCETAK.has(alat) && !/^\d*>/.test(kata[i]) && !/^\d*>>?$/.test(kata[i - 1] ?? "")) continue;
      if (/\s/.test(kata[i])) {
        if (seg.some((t) => SHELL.has(nama(t)))) {
          const h = cariLuar(kata[i], periksa, dasar, tingkat + 1);
          if (h) return h;
        }
      }
      const jalur = jalurDariToken(kata[i]);
      const luar = jalur && periksa(jalur, dasar);
      if (luar) return luar;
    }
    if (alat === "cd" && kata[1] && kata[1] !== "-") dasar = path.resolve(dasar, bukaTilde(kata[1]));
  }
  return null;
}

const PENGHAPUS = new Set(["rm", "rmdir", "unlink", "trash", "mv", "del", "erase", "rd", "remove-item", "move-item", "ri", "mi"]);

// Mengembalikan jalur dokumen fitur yang akan dihapus atau dipindahkan, termasuk lewat folder di atasnya.
function cariHapusDokumen(teks, akar, awal, tingkat = 0) {
  if (tingkat > 5 || !akar) return null;
  const dokumen = path.join(jalurAsli(akar), FOLDER_FITUR);
  let dasar = awal;
  const { segmen, dalam } = pecah(buangHeredoc(teks));
  for (const seg of [...dalam.map((d) => ["sh", d]), ...segmen]) {
    const teksDalam = seg.find((t) => /\s/.test(t));
    const h = teksDalam && SHELL.has(nama(seg[0])) && cariHapusDokumen(teksDalam, akar, dasar, tingkat + 1);
    if (h) return h;
    if (nama(seg[0]) === "cd" && seg[1]) dasar = path.resolve(dasar, bukaTilde(seg[1]));
    const letak = seg.findIndex((t, i) => PENGHAPUS.has(nama(t)) && (i === 0 || ["git", "sudo", "xargs", "command"].includes(nama(seg[0]))));
    const hapusLewatFind = nama(seg[0]) === "find" && seg.some((t) => t === "-delete" || nama(t) === "rm");
    if (letak === -1 && !hapusLewatFind) continue;
    const target = seg.slice(hapusLewatFind ? 1 : letak + 1).filter((t) => !t.startsWith("-"));
    if (letak !== -1 && ["mv", "move-item", "mi"].includes(nama(seg[letak]))) target.pop();
    for (const t of target) {
      const file = jalurAsli(path.resolve(dasar, bukaTilde(t.split(/[*?[]/)[0])));
      if (file === dokumen || file.startsWith(dokumen + path.sep) || dokumen.startsWith(file + path.sep)) return t;
    }
  }
  return null;
}

const { tool_input: masukan = {}, cwd = process.cwd(), session_id: sesi } = masukanHook();

// Worker hanya boleh dibuat dari sesi koordinator, dan langsung berjalan hanya bila pengguna pernah menyebut nomor atau nama fiturnya di sesi itu.
const GIT_PEMBACA = new Set(["log", "show", "diff", "status", "blame"]);
// Mencari atau menampilkan teks tidak membuat worker. Keluaran ke file dan perintah bersarang tetap diperiksa.
function hanyaMenampilkan({ segmen, dalam }) {
  const aman = (seg) => nama(seg[0]) === "cd" || hanyaMembaca(seg) || (nama(seg[0]) === "git" && GIT_PEMBACA.has(seg[1]));
  const berbahaya = (t) => /^--(pre|output|ext-diff)/.test(t) || (t.includes(">") && !/^(\d?>&\d|[\d&]?>\/dev\/null)$/.test(t));
  return !dalam.length && segmen.every((seg) => aman(seg) && !seg.some(berbahaya));
}
function periksaTugaskan(teks) {
  if (!/tugaskan/.test(teks) || hanyaMenampilkan(pecah(teks))) return;
  const koordinator = bacaKoordinator(sesi);
  if (!koordinator) tolakHook("Worker hanya bisa dibuat dari sesi koordinator. Minta pengguna mengetik /ena-lab-dev-kit:koordinasi di sesi ini, lalu ulangi.");
  const { segmen, dalam } = pecah(teks);
  const seg = segmen.length === 1 && !dalam.length ? segmen[0] : [];
  if (nama(seg[0] ?? "") !== "node" || path.basename(seg[1] ?? "") !== "tugaskan.mjs") tolakHook("Jalankan tugaskan.mjs sendiri, tanpa digabung dengan perintah lain.");
  const letak = seg.indexOf("--arahan");
  const kata = seg.slice(2).filter((_, i) => letak === -1 || (i + 2 !== letak && i + 2 !== letak + 1)).filter((k) => k !== "--syarat-terpenuhi");
  if (!sudahDisebut(koordinator, kata)) tanyaHook(`Om Koor ingin menyerahkan ${kata.join(" ")} ke worker. Worker boleh commit dan push di branch-nya sendiri, dan bagian yang lolos bisa digabung ke branch fitur atau dibuatkan pull request. Branch utama tetap kamu yang menggabungkan.`);
}
periksaTugaskan(String(masukan.command ?? ""));
// Membuka sesi pewawancara juga hanya dari koordinator. Di sesi pewawancara sendiri skripnya dipakai dengan --baca dan --lapor.
if (/wawancara\.mjs["']?\s+(?!--(baca|lapor)\b)\S/.test(String(masukan.command ?? "")) && /(^|[;&|]\s*)node\s/.test(String(masukan.command)) && !bacaKoordinator(sesi)) {
  tolakHook("Sesi wawancara hanya bisa dibuka dari sesi koordinator. Minta pengguna mengetik /ena-lab-dev-kit:koordinasi di sesi ini, atau mengetik /ena-lab-dev-kit:kebutuhan <nama-fitur> untuk mengerjakannya di sini.");
}
const hasil = periksaTeks(String(masukan.command ?? ""), cwd);
if (hasil === "SETUJUI" || hasil === "PERSETUJUAN") {
  tolakHook("Persetujuan gerbang dan penyambungan dokumen hanya boleh dijalankan manusia lewat /ena-lab-dev-kit:setujui <gerbang> <fitur> atau /ena-lab-dev-kit:sambungkan <fitur>. Begitu juga koordinasi dan jawab. Minta pengguna mengetiknya sendiri, dan jangan cari jalan lain.");
}
if (hasil) {
  tolakHook(`${hasil} diblokir. Tag, merge, dan perubahan langsung di branch utama dikerjakan manusia. Commit dan push boleh kamu jalankan di branch kerja, ditulis langsung sebagai git commit atau git push. Untuk yang lain, siapkan perintahnya sebagai teks dan minta pengguna menjalankannya. Jangan cari jalan lain.`);
}
for (const k of kirim) {
  const alasan = alasanTolakCommit(k, { pindah: pindahBranch });
  if (alasan) tolakHook(`${alasan}. Perintah ini diblokir. Jangan cari jalan lain.`);
}

const hapus = cariHapusDokumen(String(masukan.command ?? ""), gitAtauNull(["rev-parse", "--show-toplevel"], cwd), cwd);
if (hapus) tanyaAtauTolak(`Claude ingin menghapus atau memindahkan ${hapus}, yang memuat dokumen fitur. Izinkan hanya bila kamu memang memintanya.`, { cwd, sesi });

const buang = cariBuang(buangHeredoc(String(masukan.command ?? "")), pecah, cwd);
if (buang) tanyaAtauTolak(`Claude ingin membuang perubahan yang belum di-commit di: ${buang.slice(0, 5).join(", ")}${buang.length > 5 ? `, dan ${buang.length - 5} lainnya` : ""}. Isinya tidak bisa dikembalikan.`, { cwd, sesi });

// Branch yang dibuat agent mengikuti aturan nama yang sama dengan yang dibuat dev-kit.
function branchSalahAwalan(teks) {
  const akar = gitAtauNull(["rev-parse", "--show-toplevel"], cwd);
  const profil = akar && bacaProfil(akar);
  if (!profil) return null;
  for (const seg of pecah(buangHeredoc(teks)).segmen) {
    if (nama(seg[0]) !== "git") continue;
    let i = 1;
    while (seg[i]?.startsWith("-")) i += GIT_OPSI_BERNILAI.has(seg[i]) ? 2 : 1;
    const sub = seg[i];
    const sisa = seg.slice(i + 1);
    const setelah = (...opsi) => {
      const letak = sisa.findIndex((t) => opsi.includes(t));
      return letak === -1 ? null : sisa.slice(letak + 1).filter((t) => !t.startsWith("-"));
    };
    const baru = sub === "switch" ? setelah("-c", "-C", "--create")?.[0]
      : sub === "checkout" ? setelah("-b", "-B")?.[0]
        : sub === "branch" ? (setelah("-m", "-M")?.at(-1) ?? (sisa[0]?.startsWith("-") ? null : sisa[0])) : null;
    if (baru && !/^\d*[<>]/.test(baru) && !baru.startsWith("-")) {
      const salah = salahNamaBranch(akar, profil, baru);
      if (salah) return salah;
    }
  }
  return null;
}
const seharusnya = branchSalahAwalan(String(masukan.command ?? ""));
if (seharusnya) tolakHook(seharusnya);

// Claude Code meminta izin untuk perintah yang tidak bisa dibacanya dengan pasti. Koordinator sering menyusunnya sendiri untuk memeriksa worker,
// padahal keadaannya sudah disediakan skrip. Ditolak dengan menyebut penggantinya, supaya pengguna tidak ditanya.
function memeriksaWorkerSendiri(teks) {
  const { segmen, dalam } = pecah(buangHeredoc(teks));
  const bukaSesi = [...segmen, ...dalam.flatMap((d) => pecah(d).segmen)].some((seg) => {
    const i = seg.findIndex((t) => !/^\w+=/.test(t));
    return nama(seg[i] ?? "") === "claude" && ["logs", "agents"].includes(seg[i + 1]);
  });
  return bukaSesi || (/[\\/]tasks[\\/]\w+\.output/.test(teks) && segmen.length > 1);
}
if (bacaKoordinator(sesi) && memeriksaWorkerSendiri(String(masukan.command ?? ""))) {
  const skrip = path.join(path.dirname(fileURLToPath(import.meta.url)), "kabar.mjs");
  tolakHook(`Jangan menyusun perintah sendiri untuk memeriksa worker, karena pengguna akan dimintai izin. Keadaan, commit, dan layar terakhir satu worker: node "${skrip}" <project> <PR, temuan, atau fitur yang diwawancarai>. Hasil pemantau dibaca dengan alat Read, tanpa perintah terminal.`);
}

// Koordinator boleh membaca semua project yang dikenal, sama seperti di jaga-baca.mjs.
const periksa = buatPemeriksa(cwd, [...folderSementara(sesi), ...(bacaKoordinator(sesi) ? folderSemuaProyek() : [])]);
const luar = periksa(cwd) ?? cariLuar(String(masukan.command ?? ""), periksa, cwd);
if (luar) tanyaAtauTolak(pesanIzin(luar), { cwd, sesi });

// PR boleh dibuat Claude bila diminta. Merge di perintah yang sama sudah ditolak di atas.
for (const args of buatPr) {
  const lewatPr = args.includes("pr");
  const bidang = (n) => args.map((s) => s.match(new RegExp(`^${n}=(.*)$`))?.[1]).find(Boolean) ?? null;
  periksaPembuatanPr(cwd, sesi, {
    dasar: lewatPr ? nilaiOpsi(args, "--base", "-B") : bidang("base"),
    branch: lewatPr ? nilaiOpsi(args, "--head", "-H") : bidang("head"),
  });
}
