// Memasang hook Git commit-msg di clone ini, supaya pesan commit yang salah tempel ditolak: node pasang-hook.mjs
// Hook milik project tidak pernah ditimpa. Matikan dengan "formatCommit": false di profil.
import fs from "node:fs";
import path from "node:path";
import { akarRepo, git, gitAtauNull, jalankan, wajibProfil } from "./lib.mjs";

const TANDA = "ena-lab-dev-kit: format pesan commit";
const ISI = `#!/bin/sh
# ${TANDA} v1
judul=$(grep -v '^#' "$1" | sed '/^[[:space:]]*$/d' | head -n 1)
case "$judul" in
  "Merge "*|"Revert "*|"fixup! "*|"squash! "*|"amend! "*) exit 0 ;;
esac
if ! printf '%s\\n' "$judul" | grep -Eq '^(feat|fix|docs|refactor|test|chore|perf|build|ci|style|revert)\\([a-z0-9][a-z0-9._/-]*\\)!?: [^[:space:]].*$'; then
  echo "Commit ditolak: baris pertama harus berbentuk tipe(scope): ringkasan" >&2
  echo "Contoh: feat(pengingat-tugas): kirim pengingat harian" >&2
  echo "Tipe: feat, fix, docs, refactor, test, chore, perf, build, ci, style, revert" >&2
  exit 1
fi
if [ "\${#judul}" -gt 120 ]; then
  echo "Commit ditolak: baris pertama terlalu panjang. Paling banyak 120 huruf, penjelasannya di baris ketiga." >&2
  exit 1
fi
`;

jalankan(() => {
  const akar = akarRepo();
  const profil = wajibProfil(akar);
  if (profil.formatCommit === false) return;
  // Folder hook bersama, misalnya milik Husky atau pengaturan global, tidak disentuh.
  if (gitAtauNull(["config", "--get", "core.hooksPath"], akar)) {
    if (!profil.formatCommit) console.log("PERHATIKAN: format pesan commit tidak dijaga, karena project ini memakai folder hook sendiri (core.hooksPath). Usulkan ke pengguna menambah pemeriksa format di sana.");
    return;
  }
  const file = path.resolve(akar, git(["rev-parse", "--git-path", "hooks/commit-msg"], akar).trim());
  const lama = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
  if (lama === ISI) return;
  if (lama !== null && !lama.includes(TANDA)) {
    console.log("PERHATIKAN: hook commit-msg milik project ini sudah ada, jadi tidak diganti dan format pesan commit tidak dijaga dev-kit.");
    return;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, ISI, { mode: 0o755 });
  fs.chmodSync(file, 0o755);
  console.log("Hook Git commit-msg dipasang di clone ini. Commit yang baris pertamanya bukan tipe(scope): ringkasan akan ditolak. Sampaikan ini ke pengguna sekali.");
});
