// Menyiapkan judul, deskripsi, dan tautan pull request setelah gerbang 3. PR dibuat manusia, atau Claude bila diminta.
import { FOLDER_FITUR, git, gitAtauNull } from "./lib.mjs";

// Tipe diambil dari commit kodenya: feat bila ada, kalau tidak tipe pertama yang bukan docs.
function tipeCommit(akar, dasar) {
  const tipe = git(["log", "--reverse", "--no-merges", "--format=%s", `${dasar}..HEAD`], akar).split("\n")
    .map((s) => s.match(/^([a-z]+)(\([^)]*\))?!?: /)?.[1]).filter((t) => t && t !== "docs");
  return tipe.includes("feat") ? "feat" : tipe[0] ?? "feat";
}

export function siapkanPr({ akar, dasar, utama, branch, fitur, pr, menunggu, oleh, lain, terakhir, hasil }) {
  const isi = pr?.isi ?? "";
  const judul = `${tipeCommit(akar, dasar)}(${fitur}): ${pr?.akhir ? `gabungkan ${fitur.replaceAll("-", " ")}` : isi ? `${isi[0].toLowerCase()}${isi.slice(1)}` : fitur.replaceAll("-", " ")}${pr ? ` (${pr.id})` : ""}`;
  const deskripsi = [
    "## Isi", `${pr ? `${pr.id}: ${isi}. ` : ""}Rencananya di \`${FOLDER_FITUR}/${fitur}/rencana.md\`.`,
    ...(pr?.kriteria ? ["", "## Kriteria penerimaan", pr.kriteria] : []),
    "", "## Pemeriksaan",
    `- Hasil uji: \`${FOLDER_FITUR}/${fitur}/${hasil}hasil-uji.md\``,
    `- Hasil review: \`${FOLDER_FITUR}/${fitur}/${hasil}hasil-review.md\``,
    `- Gerbang 3 disetujui oleh ${oleh}`,
    ...(lain.length ? [`- Ikut membawa dokumen fitur lain dengan sengaja: ${lain.join(", ")}`] : []),
    ...(menunggu.length ? ["", "## Setelah digabung", `Yang bisa dilanjutkan: ${menunggu.join(", ")}`] : []),
  ].join("\n");
  const repo = gitAtauNull(["remote", "get-url", "origin"], akar)?.match(/github\.com[^:/]*[:/]([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/)?.[1];
  const tautan = repo && `https://github.com/${repo}/compare/${encodeURI(utama)}...${encodeURI(branch)}?expand=1&title=${encodeURIComponent(judul).replace(/[()]/g, (c) => (c === "(" ? "%28" : "%29"))}`;
  const belumAda = repo && gitAtauNull(["rev-parse", "--verify", `refs/remotes/origin/${utama}`], akar) === null;
  return [
    "LANGKAH BERIKUTNYA",
    `1. Kirim kodenya: ${belumAda ? `git push -u origin ${utama} ${branch}` : `git push -u origin ${branch}`}`,
    `2. Buat pull request ke ${utama}, atau minta Claude membuatkannya${tautan ? `: ${tautan}` : ""}`,
    `Judul PR:\n${judul}`,
    `Deskripsi PR:\n${deskripsi}`,
    terakhir
      ? "3. Setelah merge, semua PR fitur ini di repo ini selesai."
      : `3. Setelah merge, tetap di branch ini dan ketik /ena-lab-dev-kit:bangun ${fitur}`,
  ].join("\n\n");
}
