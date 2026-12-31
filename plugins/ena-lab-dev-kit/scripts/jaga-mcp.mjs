// Hook PreToolUse untuk konektor GitHub yang bisa mengubah isi repo tanpa Git lokal.
import { periksaPembuatanPr } from "./izin-pr.mjs";
import { masukanHook, tolakHook } from "./lib.mjs";

const { tool_name: alat, cwd = process.cwd(), session_id: sesi, tool_input: masukan = {} } = masukanHook();
if (/create_pull_request/.test(alat)) {
  periksaPembuatanPr(cwd, sesi, { dasar: masukan.base, branch: masukan.head });
  process.exit(0);
}
tolakHook(`${alat} diblokir. Merge dikerjakan manusia. Untuk commit dan push, pakai git di folder kerja, supaya branch dan pesannya diperiksa.`);
