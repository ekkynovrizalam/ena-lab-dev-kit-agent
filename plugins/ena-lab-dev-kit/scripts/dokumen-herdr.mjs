// Menyusun dokumen sebuah fitur untuk panel Herdr: Markdown apa adanya, dengan setiap diagram diganti gambarnya.
import fs from "node:fs";
import path from "node:path";
import { folderHerdr } from "./herdr.mjs";
import { tulisUtuh } from "./kemajuan.mjs";
import { potretHalaman } from "./potret.mjs";

const samakan = (t) => t.replace(/\r\n/g, "\n").trim();

function pecahDokumen({ isi, judul }, gambar) {
  const bagian = [];
  let md = [];
  const tutup = () => {
    if (md.join("").trim()) bagian.push({ md: md.join("\n") });
    md = [];
  };
  const baris = isi.replace(/\r\n/g, "\n").replace(/<!--[\s\S]*?-->/g, "").split("\n");
  for (let i = 0; i < baris.length; i++) {
    const pagar = baris[i].match(/^\s*(`{3,}|~{3,})\s*mermaid\b/);
    if (!pagar) {
      md.push(baris[i]);
      continue;
    }
    const mulai = i + 1;
    while (++i < baris.length && !baris[i].trim().startsWith(pagar[1]));
    const kode = samakan(baris.slice(mulai, i).join("\n"));
    const g = gambar.find((x) => x.jenis === "diagram" && samakan(x.kode) === kode);
    if (g) {
      tutup();
      bagian.push({ gambar: g.file, lebar: g.lebar, tinggi: g.tinggi });
    } else md.push("*Diagram ini hanya bisa dilihat di browser.*");
  }
  tutup();
  return { judul, bagian };
}

// Gambar yang tidak dipakai dokumen mana pun dihapus, supaya foldernya tidak terus membesar.
function rapikan(folder) {
  const letak = path.join(folder, "dokumen");
  const isi = fs.readdirSync(letak).filter((f) => f.endsWith(".json")).map((f) => ({ file: f, teks: fs.readFileSync(path.join(letak, f), "utf8") }));
  tulisUtuh(path.join(folder, "daftar.json"), JSON.stringify(isi.map(({ file, teks }) => {
    const { fitur, repo } = JSON.parse(teks);
    return { fitur, repo, file };
  })));
  const gambar = path.join(folder, "gambar");
  if (!fs.existsSync(gambar)) return;
  for (const f of fs.readdirSync(gambar)) if (!isi.some(({ teks }) => teks.includes(f))) fs.rmSync(path.join(gambar, f), { force: true });
}

// Mengembalikan nama file dokumennya, atau null bila panelnya tidak dipasang.
export async function tulisDokumenHerdr(pusat, { fitur, repo, akar, halaman, dokumen, gerbang }) {
  const tujuan = folderHerdr(pusat);
  if (!tujuan) return null;
  let gambar = [];
  let salah = null;
  try {
    gambar = await potretHalaman(halaman, path.join(tujuan.folder, "gambar"));
    if (!gambar) salah = "Chrome atau Edge tidak ditemukan, jadi gambarnya hanya bisa dilihat di browser.";
  } catch (e) {
    salah = `Gambarnya belum bisa dibuat (${e.message}), jadi lihat di browser.`;
  }
  gambar ??= [];
  const file = `${fitur}@${repo.replace(/[^\w.-]+/g, "-")}.json`;
  tulisUtuh(path.join(tujuan.folder, "dokumen", file), JSON.stringify({
    fitur, repo, akar, pada: new Date().toISOString(), gerbang, salah,
    gambar: gambar.filter((g) => g.jenis !== "diagram").map((g) => ({ gambar: g.file, judul: g.judul, penjelasan: g.penjelasan, lebar: g.lebar, tinggi: g.tinggi })),
    dokumen: dokumen.map((d) => pecahDokumen(d, gambar)),
  }));
  rapikan(tujuan.folder);
  return file;
}
