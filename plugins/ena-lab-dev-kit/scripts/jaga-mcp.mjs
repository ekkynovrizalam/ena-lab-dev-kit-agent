// Hook PreToolUse untuk konektor GitHub yang bisa mengubah isi repo tanpa Git lokal.
import { masukanHook, tolakHook } from "./lib.mjs";

const { tool_name: alat } = masukanHook();
tolakHook(`${alat} diblokir. Commit dan merge untuk kode dikerjakan manusia.`);
