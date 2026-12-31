// Menyiapkan judul, deskripsi, dan tautan pull request setelah gerbang 3. PR dibuat worker, manusia, atau Claude bila diminta.
import { prTerbuka, repoGithub, tautanBanding } from "./buat-pr.mjs";
import { FOLDER_FITUR, git, gitAtauNull } from "./lib.mjs";

// Tipe diambil dari commit kodenya: feat bila ada, kalau tidak tipe pertama yang bukan docs.
function tipeCommit(akar, dasar) {
  const tipe = git(["log", "--reverse", "--no-merges", "--format=%s", `${dasar}..HEAD`], akar).split("\n")
    .map((s) => s.match(/^([a-z]+)(\([^)]*\))?!?: /)?.[1]).filter((t) => t && t !== "docs");
  return tipe.includes("feat") ? "feat" : tipe[0] ?? "feat";
}

const awalKecil = (t) => `${t[0].toLowerCase()}${t.slice(1)}`;

// Tanpa oleh, gerbang 3 belum disetujui: PR dibuat worker lebih dulu supaya perubahannya bisa dibaca.
export function isiPr({ akar, dasar, fitur, pr, menunggu = [], oleh = null, lain = [], hasil }) {
  const isi = pr?.isi ?? "";
  const judul = `${tipeCommit(akar, dasar)}(${fitur}): ${pr?.akhir ? `gabungkan ${fitur.replaceAll("-", " ")}` : isi ? awalKecil(isi) : fitur.replaceAll("-", " ")}${pr ? ` (${pr.id})` : ""}`;
  const deskripsi = [
    "## Isi", `${pr ? `${pr.id}: ${isi}. ` : ""}Rencananya di \`${FOLDER_FITUR}/${fitur}/rencana.md\`.`,
    ...(pr?.kriteria ? ["", "## Kriteria penerimaan", pr.kriteria] : []),
    "", "## Pemeriksaan",
    `- Hasil uji: \`${FOLDER_FITUR}/${fitur}/${hasil}hasil-uji.md\``,
    `- Hasil review: \`${FOLDER_FITUR}/${fitur}/${hasil}hasil-review.md\``,
    oleh ? `- Gerbang 3 disetujui oleh ${oleh}` : `- Jangan digabung sebelum gerbang 3 disetujui. Hasil uji, hasil review, dan catatan persetujuannya ikut terkirim ke branch ini setelah itu`,
    ...(lain.length ? [`- Ikut membawa dokumen fitur lain dengan sengaja: ${lain.join(", ")}`] : []),
    ...(menunggu.length ? ["", "## Setelah digabung", `Yang bisa dilanjutkan: ${menunggu.join(", ")}`] : []),
  ].join("\n");
  return { judul, deskripsi };
}

export function isiPrTemuan({ fitur, t, hasil }) {
  return {
    judul: `fix(${fitur}): ${awalKecil(t.judul)} (${t.id})`,
    deskripsi: ["## Isi", `Perbaikan temuan ${t.id}: ${t.judul}. Catatannya di \`docs/temuan/${t.id}.md\`.`, "", "## Pemeriksaan", `- Hasil uji: \`${hasil}/hasil-uji.md\``, `- Hasil review: \`${hasil}/hasil-review.md\``].join("\n"),
  };
}

export function siapkanPr({ akar, dasar, utama, branch, fitur, pr, menunggu, oleh, lain, terakhir, hasil }) {
  const { judul, deskripsi } = isiPr({ akar, dasar, fitur, pr, menunggu, oleh, lain, hasil });
  const repo = repoGithub(akar);
  const tautan = tautanBanding(akar, utama, branch, judul);
  const ada = prTerbuka(akar, branch, utama);
  const belumAda = repo && gitAtauNull(["rev-parse", "--verify", `refs/remotes/origin/${utama}`], akar) === null;
  return [
    "LANGKAH BERIKUTNYA",
    `1. Kirim kodenya: ${belumAda ? `git push -u origin ${utama} ${branch}` : `git push -u origin ${branch}`}`,
    ...(ada ? [`2. PR-nya sudah ada: ${ada.url}${ada.draf ? `\nPR ini masih draf. Setelah kodenya terkirim, jalankan: gh pr ready ${ada.url}` : ""}`] : [
      `2. Buat pull request ke ${utama}, atau minta Claude membuatkannya${tautan ? `: ${tautan}` : ""}`,
      `Judul PR:\n${judul}`,
      `Deskripsi PR:\n${deskripsi}`,
    ]),
    terakhir
      ? "3. Setelah merge, semua PR fitur ini di repo ini selesai."
      : `3. Setelah merge, tetap di branch ini dan ketik /ena-lab-dev-kit:bangun ${fitur}`,
  ].join("\n\n");
}
