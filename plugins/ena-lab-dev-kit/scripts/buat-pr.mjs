// Membuat pull request di GitHub untuk pekerjaan worker yang harus digabung manusia. Tidak pernah menggabungkan.
// Kegagalannya tidak membatalkan pekerjaan worker: sebabnya disampaikan, dan pengguna mendapat tautan untuk membuatnya sendiri.
import { spawnSync } from "node:child_process";
import { gitAtauNull } from "./lib.mjs";

export const perintahGh = () => process.env.DEV_KIT_GH || "gh";
export const gh = (akar, ...arg) => spawnSync(perintahGh(), arg, { cwd: akar, encoding: "utf8", timeout: 60000, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, GH_PROMPT_DISABLED: "1" } });

// Alamat yang tertulis di config ikut dibaca, karena insteadOf bisa mengganti github.com dengan alamat lain.
export function repoGithub(akar) {
  return [["remote", "get-url", "origin"], ["config", "--get", "remote.origin.url"]]
    .map((a) => gitAtauNull(a, akar)?.trim().match(/github\.com[^:/]*[:/]([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/)?.[1]).find(Boolean) ?? null;
}

export function tautanBanding(akar, tujuan, branch, judul) {
  const repo = repoGithub(akar);
  const isi = judul ? `&title=${encodeURIComponent(judul).replace(/[()]/g, (c) => (c === "(" ? "%28" : "%29"))}` : "";
  return repo && `https://github.com/${repo}/compare/${encodeURI(tujuan)}...${encodeURI(branch)}?expand=1${isi}`;
}

// { url, draf } PR yang masih terbuka dari branch ini, atau null.
export function prTerbuka(akar, branch, tujuan) {
  const repo = repoGithub(akar);
  if (!repo) return null;
  const r = gh(akar, "pr", "list", "--repo", repo, "--head", branch, "--base", tujuan, "--state", "open", "--json", "url,isDraft,isCrossRepository");
  try {
    // PR dari fork bisa memakai nama branch yang sama.
    const p = JSON.parse(r.stdout).find((x) => !x.isCrossRepository);
    return p ? { url: p.url, draf: p.isDraft } : null;
  } catch {
    return null;
  }
}

export function jelaskanGagal(r) {
  if (r.error?.code === "ENOENT") return "perintah gh belum terpasang di komputer ini";
  if (r.error?.code === "ETIMEDOUT") return "GitHub tidak menjawab";
  const teks = `${r.stderr ?? ""}`.trim();
  if (/gh auth login|authentication/i.test(teks)) return "gh belum login. Jalankan sekali: gh auth login";
  return teks.split("\n").slice(-2).join(" ") || "gh berhenti tanpa pesan";
}

// Mengembalikan { url }, { gagal }, atau null bila servernya bukan GitHub. PR yang sudah ada dipakai lagi.
export function buatPr(akar, { branch, tujuan, judul, deskripsi, draf = false }) {
  const repo = repoGithub(akar);
  if (!repo) return null;
  const ada = prTerbuka(akar, branch, tujuan);
  if (ada) return { url: ada.url };
  const buat = (...opsi) => gh(akar, "pr", "create", "--repo", repo, "--base", tujuan, "--head", branch, "--title", judul, "--body", deskripsi, ...opsi);
  let r = buat(...(draf ? ["--draft"] : []));
  // Repo pribadi di paket gratis tidak punya draf. Deskripsinya tetap menyebut gerbang 3.
  if (draf && r.status !== 0 && /draft/i.test(r.stderr ?? "")) r = buat();
  const url = r.status === 0 && r.stdout.match(/https:\/\/\S+\/pull\/\d+/)?.[0];
  return url ? { url } : { gagal: jelaskanGagal(r) };
}
