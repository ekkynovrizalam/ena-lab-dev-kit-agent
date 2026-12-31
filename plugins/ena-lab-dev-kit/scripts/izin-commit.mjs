// Agent boleh commit dan push biasa di branch kerjanya. Branch utama, force push, dan jalan memutar tetap ditolak.
// Mengembalikan alasan penolakan, atau null bila boleh.
import { bacaProfil, gitAtauNull } from "./lib.mjs";
import { branchSekarang } from "./pr-aktif.mjs";
import { workerDi } from "./izin-worker.mjs";

const PUSH_BOLEH = new Set(["-u", "--set-upstream", "-q", "--quiet", "-v", "--verbose", "--progress", "--porcelain", "-n", "--dry-run"]);
const BERNILAI = new Set(["m", "F", "C", "c", "t"]);

function commitTerlarang(args) {
  for (let i = 0; i < args.length && args[i] !== "--"; i++) {
    const a = args[i];
    if (/^--(message|file|reuse-message|reedit-message|template|author|date|trailer|cleanup|fixup|squash|pathspec-from-file)$/.test(a)) i++;
    // Git menerima opsi panjang yang disingkat, misalnya --no-ver.
    else if (/^--no-v/.test(a)) return "git commit yang melewati hook";
    else if (/^--am/.test(a)) return "git commit --amend";
    else if (/^-[A-Za-z]/.test(a)) {
      const huruf = [...a.slice(1)];
      const nilai = huruf.findIndex((h) => BERNILAI.has(h));
      if (huruf.slice(0, nilai === -1 ? undefined : nilai).includes("n")) return "git commit yang melewati hook";
      if (nilai === huruf.length - 1) i++;
    }
  }
  return null;
}

function pushTerlarang(args, akar, branch) {
  const isi = args.filter((a) => !/^\d*>/.test(a));
  const opsi = isi.find((a) => a.startsWith("-") && !PUSH_BOLEH.has(a));
  if (opsi) return `git push ${opsi}`;
  const [remote, ...ref] = isi.filter((a) => !a.startsWith("-"));
  if (remote && !(gitAtauNull(["remote"], akar) ?? "").split("\n").includes(remote)) return "git push ke alamat yang bukan remote repo ini";
  if (ref.length > 1) return "git push beberapa branch sekaligus";
  // Hanya branch yang sedang dibuka, ke nama yang sama di server. Selain itu sama saja dengan menggabungkan.
  if (ref.length) return [branch, "HEAD", `HEAD:${branch}`, `${branch}:${branch}`, `HEAD:refs/heads/${branch}`].includes(ref[0]) ? null : "git push ke branch lain";
  const tujuan = gitAtauNull(["config", `branch.${branch}.merge`], akar);
  return tujuan && tujuan !== `refs/heads/${branch}` ? "git push ke branch lain" : null;
}

// permintaan: { sub, args, cwd }. pindah: perintah yang sama juga mengganti branch atau folder dengan cara yang tidak bisa diikuti.
export function alasanTolakCommit({ sub, args, cwd }, { pindah = false } = {}) {
  if (pindah) return `git ${sub} bersama perintah yang mengganti branch. Jalankan terpisah, satu per satu`;
  const akar = gitAtauNull(["rev-parse", "--show-toplevel"], cwd);
  const branch = akar && branchSekarang(akar);
  if (!branch) return `git ${sub} di folder yang branch-nya tidak dikenali`;
  if (workerDi(cwd) || workerDi(akar)) return `git ${sub} langsung oleh worker. Pakai lapor.mjs, karena skrip itu memeriksa hal krusial lebih dulu`;
  if ((bacaProfil(akar)?.branchUtama ?? ["main", "master"]).includes(branch)) return `git ${sub} langsung di branch utama ${branch}. Buat branch kerja dulu`;
  return sub === "commit" ? commitTerlarang(args) : pushTerlarang(args, akar, branch);
}
