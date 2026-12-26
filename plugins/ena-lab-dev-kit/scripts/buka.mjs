import { spawn } from "node:child_process";

export function bukaDiBrowser(file) {
  if (process.env.DEV_KIT_TANPA_BROWSER) return;
  const alat = { darwin: "open", win32: "explorer.exe" }[process.platform] ?? "xdg-open";
  // Bila browser tidak bisa dibuka, pengguna masih bisa memakai alamat yang ditampilkan.
  spawn(alat, [file], { detached: true, stdio: "ignore" }).on("error", () => {}).unref();
}
