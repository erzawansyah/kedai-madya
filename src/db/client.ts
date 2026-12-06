import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";

/** Shared DB handle. Import from "@/db" in app code (server-only); scripts import this file. */
const url = process.env.DATABASE_URL ?? "file:./data/madya.db";

declare global {
  // eslint-disable-next-line no-var
  var __madyaDb: { client: Client; db: LibSQLDatabase<typeof schema> } | undefined;
}

function open() {
  const client = createClient({ url });
  if (url.startsWith("file:")) {
    for (const p of ["PRAGMA journal_mode = WAL", "PRAGMA foreign_keys = ON", "PRAGMA busy_timeout = 5000"]) client.execute(p).catch(() => {});
  }
  return { client, db: drizzle(client, { schema }) };
}

const g = globalThis.__madyaDb ?? (globalThis.__madyaDb = open());
export const db = g.db;
export const sqlite = g.client;
export { schema };
export type DB = typeof db;
