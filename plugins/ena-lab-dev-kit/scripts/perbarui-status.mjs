// Menulis status semua PR ke status.md di setiap repo yang memuat fitur ini, dengan isi yang sama.
// Filenya tidak ikut di-commit: isinya selalu dihitung ulang, dan bila di-commit akan bentrok di setiap merge.
// Pemakaian: node perbarui-status.mjs <fitur>
import fs from "node:fs";
import path from "node:path";
import { FILE_STATUS, FOLDER_FITUR, abaikanDiGit, akarRepo, jalankan, periksaNamaFitur, wajibProfil } from "./lib.mjs";
import { sel } from "./dokumen.mjs";
import { prBranchIni } from "./pr-aktif.mjs";
import { bacaUrutan, statusUrutan, tulisStatus } from "./urutan.mjs";

const TANDA = "<!-- Dibuat otomatis oleh ena-lab-dev-kit. Perubahan manual akan tertimpa. -->";

function isiStatus(fitur, pr, dari) {
  const kelompok = [["Sedang dikerjakan", "dikerjakan"], ["Menunggu digabung di GitHub", "disetujui"], ["Bisa dimulai", "siap"]]
    .map(([judul, status]) => `- **${judul}:** ${pr.filter((p) => p.status === status).map((p) => `${p.id} ${p.isi}`).join("; ") || "tidak ada"}`);
  const baris = pr.map((p) => {
    const gabung = p.status === "digabung" ? [] : p.tungguGabung;
    return `| ${p.id} | ${sel(p.repo)} | ${sel(p.isi)} | ${tulisStatus(p)} | ${gabung.join(", ") || "-"} |`;
  });
  const waktu = new Date().toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" });
  return [
    TANDA, `# Status ${fitur}`, "", `Diperbarui ${waktu} dari repo ${dari}. Selesai ${pr.filter((p) => p.status === "digabung").length} dari ${pr.length} PR.`, "",
    ...kelompok, "", "| PR | Repo | Isi | Status | Belum boleh digabung sebelum |", "| --- | --- | --- | --- | --- |", ...baris, "",
  ].join("\n");
}

jalankan(() => {
  const fitur = periksaNamaFitur(process.argv[2]);
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  const urutan = bacaUrutan(akar, fitur);
  if (!urutan?.length) return;
  const { sendiri, jalur, pr, milikSendiri } = statusUrutan(akar, profil, fitur, urutan);
  const isi = isiStatus(fitur, pr, sendiri);
  const ditulis = [];
  for (const [nama, letak] of jalur) {
    const folder = path.join(letak, FOLDER_FITUR, fitur);
    const file = path.join(folder, FILE_STATUS);
    if (!fs.existsSync(folder) || fs.lstatSync(folder).isSymbolicLink()) continue;
    // File dengan nama sama yang dibuat orang tidak ditimpa.
    if (fs.existsSync(file) && !fs.readFileSync(file, "utf8").startsWith(TANDA)) continue;
    abaikanDiGit(letak, `/${FOLDER_FITUR}/*/${FILE_STATUS}`);
    fs.writeFileSync(file, isi);
    ditulis.push(nama);
  }
  const aktif = prBranchIni(akar, fitur, milikSendiri);
  if (aktif) console.log(`PR di branch ini: ${aktif.id} ${aktif.isi} (${tulisStatus(aktif)})`);
  if (ditulis.length) console.log(`${FILE_STATUS} diperbarui di: ${ditulis.join(", ")}`);
});
