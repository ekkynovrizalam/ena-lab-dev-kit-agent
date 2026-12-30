// Memperbarui halaman papan, dan menulis status semua PR ke status.md di setiap repo yang memuat fitur ini, dengan isi yang sama.
// Filenya tidak ikut di-commit: isinya selalu dihitung ulang, dan bila di-commit akan bentrok di setiap merge.
// Pemakaian: node perbarui-status.mjs <fitur>
import fs from "node:fs";
import path from "node:path";
import { FILE_STATUS, FOLDER_FITUR, abaikanDiGit, akarRepo, jalankan, periksaNamaFitur, wajibProfil } from "./lib.mjs";
import { daftarFolder } from "./folder.mjs";
import { sel } from "./dokumen.mjs";
import { tulisLangkah } from "./kemajuan.mjs";
import { KOLOM, susunPapan } from "./papan.mjs";
import { prBranchIni } from "./pr-aktif.mjs";
import { perbaruiDaftar } from "./temuan.mjs";
import { tulisPapan } from "./tulis-papan.mjs";
import { bacaUrutan, statusUrutan, tulisStatus } from "./urutan.mjs";

const TANDA = "<!-- Dibuat otomatis oleh ena-lab-dev-kit. Perubahan manual akan tertimpa. -->";

function isiStatus(fitur, kartu, pr, dari) {
  const kelompok = Object.entries(KOLOM).map(([kunci, judul]) => {
    const isi = kartu.filter((k) => k.kolom === kunci && k.id !== "Rencana");
    return `- **${judul} (${isi.length}):** ${isi.map((k) => `${k.id} ${k.isi}`).join("; ") || "tidak ada"}`;
  });
  const putus = kartu.filter((k) => k.terputus).map((k) => `- **Terputus:** ${k.id} ${k.isi}. ${k.kabar}.`);
  const berjalan = kartu.filter((k) => k.kolom === "proses" && k.langkah.length).flatMap((k) => ["", `## Langkah ${k.id}`, "", ...tulisLangkah(k.langkah).split("\n").map((l) => `- ${l}`)]);
  const baris = pr.map((p) => {
    const gabung = p.status === "digabung" ? [] : p.tungguGabung;
    return `| ${p.id} | ${sel(p.repo)} | ${sel(p.isi)} | ${tulisStatus(p)} | ${gabung.join(", ") || "-"} |`;
  });
  const waktu = new Date().toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" });
  return [
    TANDA, `# Status ${fitur}`, "", `Diperbarui ${waktu} dari repo ${dari}. Selesai ${pr.filter((p) => p.status === "digabung").length} dari ${pr.length} PR.`, "",
    ...putus, ...kelompok, "", "| PR | Repo | Isi | Status | Belum boleh digabung sebelum |", "| --- | --- | --- | --- | --- |", ...baris, ...berjalan, "",
  ].join("\n");
}

jalankan(() => {
  const fitur = periksaNamaFitur(process.argv[2]);
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  const papan = susunPapan(akar, profil);
  tulisPapan(papan);
  perbaruiDaftar(akar, profil);
  const urutan = bacaUrutan(akar, fitur);
  if (!urutan?.length) return;
  const { sendiri, jalur, pr, milikSendiri } = statusUrutan(akar, profil, fitur, urutan);
  const isi = isiStatus(fitur, papan.kartu.filter((k) => k.fitur === fitur), pr, sendiri);
  const ditulis = [];
  for (const [nama, letak] of [...jalur].flatMap(([n, l]) => daftarFolder(l).map((f) => [n, f.jalur]))) {
    const folder = path.join(letak, FOLDER_FITUR, fitur);
    const file = path.join(folder, FILE_STATUS);
    if (!fs.existsSync(folder) || fs.lstatSync(folder).isSymbolicLink()) continue;
    // File dengan nama sama yang dibuat orang tidak ditimpa.
    if (fs.existsSync(file) && !fs.readFileSync(file, "utf8").startsWith(TANDA)) continue;
    abaikanDiGit(letak, `/${FOLDER_FITUR}/*/${FILE_STATUS}`);
    fs.writeFileSync(file, isi);
    if (!ditulis.includes(nama)) ditulis.push(nama);
  }
  const aktif = prBranchIni(akar, fitur, milikSendiri);
  if (aktif) console.log(`PR di branch ini: ${aktif.id} ${aktif.isi} (${tulisStatus(aktif)})`);
  if (ditulis.length) console.log(`${FILE_STATUS} diperbarui di: ${ditulis.join(", ")}`);
});
