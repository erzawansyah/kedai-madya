/* Load seed/content.json + seed/media into the CMS database. Idempotent: existing rows are kept.
 * Also creates the first owner account from ADMIN_USERNAME / ADMIN_PASSWORD when no user exists.
 * Usage: npx tsx scripts/seed.ts   (Docker: runs automatically on first start) */
import path from "node:path";
import { mkdir, copyFile, readFile, access } from "node:fs/promises";
import { imageSize } from "image-size";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, schema as s } from "../src/db/client";
import { runMigrations } from "../src/db/migrate";
import { DEFAULT_SETTINGS } from "../src/lib/content/defaults";

const SEED = path.resolve(process.env.SEED_DIR ?? "./seed");
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR ?? "./data/uploads");
const MIME: Record<string, string> = { webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg" };
const date = (v: string | null | undefined) => (v ? new Date(v + "T10:00:00+07:00") : null);

async function main() {
  await runMigrations();
  const c = JSON.parse(await readFile(path.join(SEED, "content.json"), "utf8"));
  // Seed content only once: afterwards admins own the data, and re-seeding would resurrect deleted rows.
  const seeded = await db.select().from(s.settings).where(eq(s.settings.key, "seeded_at")).limit(1);
  if (seeded.length && process.env.FORCE_SEED !== "1") {
    console.log("content already seeded; skipping content (set FORCE_SEED=1 to re-insert missing seed rows)");
    await ensureOwner();
    return;
  }

  await mkdir(path.join(UPLOAD_DIR, "seed"), { recursive: true });
  for (const m of c.media) {
    const src = path.join(SEED, "media", m.file);
    const rel = `seed/${m.file}`;
    const dst = path.join(UPLOAD_DIR, "seed", m.file);
    try { await access(dst); } catch { await copyFile(src, dst); }
    let width: number | null = null, height: number | null = null;
    try { const d = imageSize(await readFile(src)); width = d.width ?? null; height = d.height ?? null; } catch {}
    await db.insert(s.media).values({ id: m.id, path: rel, mime: MIME[m.file.split(".").pop()!.toLowerCase()] ?? "image/webp", width, height, alt: m.alt, aiGenerated: !!m.aiGenerated, credit: m.credit ?? null }).onConflictDoNothing();
  }

  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) await db.insert(s.settings).values({ key, value }).onConflictDoNothing();
  for (const r of c.menuCategories) await db.insert(s.menuCategories).values(r).onConflictDoNothing();
  for (const r of c.menuItems) await db.insert(s.menuItems).values(r).onConflictDoNothing();
  for (const r of c.products) await db.insert(s.products).values(r).onConflictDoNothing();
  for (const r of c.posts) await db.insert(s.posts).values({ ...r, publishedAt: date(r.publishedAt) }).onConflictDoNothing();
  for (const r of c.events) await db.insert(s.events).values({ ...r, startsAt: date(r.startsAt) }).onConflictDoNothing();
  for (const r of c.gallery) await db.insert(s.galleryItems).values(r).onConflictDoNothing();
  for (const r of c.reviews) await db.insert(s.reviews).values(r).onConflictDoNothing();
  for (const r of c.books) await db.insert(s.books).values(r).onConflictDoNothing();

  await db.insert(s.settings).values({ key: "seeded_at", value: new Date().toISOString() }).onConflictDoNothing();
  await ensureOwner();
  console.log("seed done:", Object.fromEntries(Object.entries(c).map(([k, v]) => [k, (v as unknown[]).length])));
}

async function ensureOwner() {
  const users = await db.select({ id: s.users.id }).from(s.users).limit(1);
  if (!users.length) {
    const username = (process.env.ADMIN_USERNAME ?? "").trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD ?? "";
    if (username && password.length >= 10) {
      await db.insert(s.users).values({ id: crypto.randomUUID(), username, name: process.env.ADMIN_NAME ?? username, passwordHash: await bcrypt.hash(password, 12), role: "owner" });
      console.log(`owner account created: ${username}`);
    } else {
      console.log("no users yet: set ADMIN_USERNAME and ADMIN_PASSWORD (min 10 chars) and run seed again, or run scripts/create-user.ts");
    }
  }
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
