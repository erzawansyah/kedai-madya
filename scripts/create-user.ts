/* Create or reset an admin account.
 * Usage: npx tsx scripts/create-user.ts <username> <password> [owner|editor] [Nama Tampilan] */
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, schema as s } from "../src/db/client";
import { runMigrations } from "../src/db/migrate";

async function main() {
  const [username, password, role = "editor", ...nameParts] = process.argv.slice(2);
  if (!username || !password) throw new Error("usage: create-user.ts <username> <password> [owner|editor] [name]");
  if (password.length < 10) throw new Error("password minimal 10 karakter");
  if (role !== "owner" && role !== "editor") throw new Error("role harus owner atau editor");
  await runMigrations();
  const uname = username.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(password, 12);
  const name = nameParts.join(" ") || uname;
  const ex = (await db.select().from(s.users).where(eq(s.users.username, uname)).limit(1))[0];
  if (ex) {
    await db.update(s.users).set({ passwordHash, role, name, disabled: false }).where(eq(s.users.id, ex.id));
    console.log(`updated ${uname} (${role})`);
  } else {
    await db.insert(s.users).values({ id: crypto.randomUUID(), username: uname, name, passwordHash, role });
    console.log(`created ${uname} (${role})`);
  }
}
main().then(() => process.exit(0)).catch((e) => { console.error(e.message); process.exit(1); });
