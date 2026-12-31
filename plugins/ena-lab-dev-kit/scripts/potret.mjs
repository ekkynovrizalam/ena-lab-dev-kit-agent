// Memotret diagram dan mockup di halaman tinjau menjadi PNG, karena panel Herdr tidak bisa menampilkan HTML.
// Memakai Chrome atau Edge yang sudah ada di komputer, tanpa jendela dan dengan profil sementara.
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const LEBAR = 1400;
const SISI_MAKS = 12000;
const BATAS = 60000;

function cariBrowser() {
  if (process.env.DEV_KIT_CHROME) return process.env.DEV_KIT_CHROME;
  const gabung = (awal, akhir) => awal.filter(Boolean).flatMap((a) => akhir.map((b) => path.join(a, b)));
  const calon = {
    darwin: gabung(["/Applications", path.join(os.homedir(), "Applications")], ["Google Chrome", "Microsoft Edge", "Brave Browser", "Chromium"].map((n) => `${n}.app/Contents/MacOS/${n}`)),
    win32: gabung([process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA], ["Google/Chrome/Application/chrome.exe", "Microsoft/Edge/Application/msedge.exe"]),
  }[process.platform] ?? gabung((process.env.PATH ?? "").split(path.delimiter), ["google-chrome", "chromium", "chromium-browser", "microsoft-edge"]);
  return calon.find((f) => fs.existsSync(f)) ?? null;
}

// Perintah DevTools lewat pipa, jadi tidak membuka port jaringan.
function sambungkan(anak) {
  const [tulis, baca] = [anak.stdio[3], anak.stdio[4]];
  const tunggu = new Map();
  let sisa = Buffer.alloc(0);
  let nomor = 0;
  let mati = null;
  const gagalkan = (e) => {
    mati ??= e;
    for (const t of tunggu.values()) t.gagal(mati);
    tunggu.clear();
  };
  baca.on("data", (d) => {
    sisa = Buffer.concat([sisa, d]);
    for (let i = sisa.indexOf(0); i >= 0; i = sisa.indexOf(0)) {
      const pesan = JSON.parse(sisa.subarray(0, i).toString());
      sisa = sisa.subarray(i + 1);
      const t = tunggu.get(pesan.id);
      tunggu.delete(pesan.id);
      if (pesan.error) t?.gagal(new Error(pesan.error.message));
      else t?.jadi(pesan.result);
    }
  });
  anak.on("exit", () => gagalkan(new Error("browser berhenti sebelum selesai")));
  for (const x of [anak, tulis, baca]) x.on("error", gagalkan);
  return (method, params = {}, sessionId) => new Promise((jadi, gagal) => {
    if (mati) return gagal(mati);
    const id = ++nomor;
    tunggu.set(id, { jadi, gagal });
    tulis.write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
  });
}

async function ambilGambar(kirim, halaman, folder) {
  const { targetId } = await kirim("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await kirim("Target.attachToTarget", { targetId, flatten: true });
  await kirim("Emulation.setDeviceMetricsOverride", { width: LEBAR, height: 1000, deviceScaleFactor: 1, mobile: false }, sessionId);
  await kirim("Page.navigate", { url: pathToFileURL(halaman).href }, sessionId);
  const nilai = async (expression) => (await kirim("Runtime.evaluate", { expression, returnByValue: true }, sessionId)).result.value;
  while (!(await nilai("document.documentElement.dataset.siap === '1'"))) await new Promise((r) => setTimeout(r, 100));
  const daftar = await nilai("window.daftarGambar.map(({ el, ...isi }) => { const k = el.getBoundingClientRect(); return { ...isi, x: k.x + scrollX, y: k.y + scrollY, lebar: k.width, tinggi: k.height }; })");
  fs.mkdirSync(folder, { recursive: true });
  const hasil = [];
  for (const { x, y, lebar, tinggi, ...isi } of daftar.filter((d) => d.lebar > 0 && d.tinggi > 0)) {
    const scale = Math.min(2, SISI_MAKS / Math.max(lebar, tinggi));
    const { data } = await kirim("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x, y, width: lebar, height: tinggi, scale } }, sessionId);
    const png = Buffer.from(data, "base64");
    const file = `${crypto.createHash("sha256").update(png).digest("hex").slice(0, 16)}.png`;
    fs.writeFileSync(path.join(folder, file), png);
    hasil.push({ ...isi, file, lebar: Math.round(lebar), tinggi: Math.round(tinggi) });
  }
  return hasil;
}

// Mengembalikan [{ jenis, judul, penjelasan, kode, file, lebar, tinggi }], atau null bila tidak ada browser yang cocok.
export async function potretHalaman(halaman, folder) {
  const browser = cariBrowser();
  if (!browser) return null;
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), "dev-kit-potret-"));
  const anak = spawn(browser, [
    "--headless=new", "--remote-debugging-pipe", `--user-data-dir=${profil}`, "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-background-networking", "--disable-sync", "--hide-scrollbars",
    ...(process.getuid?.() === 0 ? ["--no-sandbox"] : []), "about:blank",
  ], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
  const tutup = new Promise((r) => { anak.once("exit", r); anak.once("error", r); });
  const batas = setTimeout(() => anak.kill("SIGKILL"), BATAS);
  try {
    const kirim = sambungkan(anak);
    const hasil = await ambilGambar(kirim, halaman, folder);
    await kirim("Browser.close").catch(() => {});
    return hasil;
  } finally {
    clearTimeout(batas);
    const paksa = setTimeout(() => anak.kill("SIGKILL"), 2000);
    await tutup;
    clearTimeout(paksa);
    fs.rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
