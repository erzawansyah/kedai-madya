import path from "node:path";
import { mkdirSync } from "node:fs";
import { migrate } from "drizzle-orm/libsql/migrator";
import { db } from "./client";

/** Apply pending SQL migrations from ./drizzle (copied into the Docker image). Idempotent. */
export async function runMigrations() {
  const url = process.env.DATABASE_URL ?? "file:./data/madya.db";
  if (url.startsWith("file:")) mkdirSync(path.dirname(path.resolve(url.slice(5))), { recursive: true });
  await migrate(db, { migrationsFolder: path.resolve(process.env.MIGRATIONS_DIR ?? "./drizzle") });
}
