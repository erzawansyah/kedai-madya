// Consistent online backup of the SQLite database, safe while the app is running (WAL mode).
// Usage inside the container: node /app/docker/backup.mjs [output-file]
// Default output: /app/data/backups/madya-YYYYMMDD-HHMMSS.db
import { mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";

const url = process.env.DATABASE_URL ?? "file:/app/data/madya.db";
if (!url.startsWith("file:")) {
  console.error("backup.mjs only supports a local file: database");
  process.exit(1);
}
const stamp = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
const out = path.resolve(process.argv[2] ?? path.join(path.dirname(path.resolve(url.slice(5))), "backups", `madya-${stamp}.db`));
if (existsSync(out)) {
  console.error(`refusing to overwrite ${out}`);
  process.exit(1);
}
mkdirSync(path.dirname(out), { recursive: true });

const client = createClient({ url });
try {
  // VACUUM INTO writes a transactionally consistent, compacted copy without stopping writers.
  await client.execute({ sql: "VACUUM INTO ?", args: [out] });
  console.log(out);
} finally {
  client.close();
}
