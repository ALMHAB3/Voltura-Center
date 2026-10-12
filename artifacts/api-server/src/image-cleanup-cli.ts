import { pool } from "@workspace/db";
import { runImageCleanup } from "./lib/image-cleanup";

const args = process.argv.slice(2);
if (args.some((arg) => !["--delete", "--dry-run"].includes(arg)) || args.length > 1) {
  console.error("Usage: cleanup-images [--dry-run | --delete] (default: dry-run)");
  process.exitCode = 1;
} else {
  try {
    console.log(JSON.stringify(await runImageCleanup({ dryRun: !args.includes("--delete") })));
  } catch {
    console.error("Image cleanup failed; no paths or owner details logged. Check database/storage availability.");
    process.exitCode = 1;
  }
}
await pool.end();
