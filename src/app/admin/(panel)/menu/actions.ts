"use server";
import { refresh } from "next/cache";
import { asc, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { reader, saveEntity, toState, okState, goWith, fail } from "@/components/admin/kit";
import type { FormState } from "@/components/admin/types";

export async function saveCategory(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const f = reader(fd);
  const id = f.str("id");
  try {
    const data = { name: f.str("name"), description: f.str("description"), sort: f.int("sort") };
    await saveEntity("menuCategory", id ? "update" : "create", user.id, data, id || undefined);
  } catch (e) { return toState(e); }
  goWith("/admin/menu", id ? "Kategori disimpan." : "Kategori ditambahkan.");
}

export async function deleteCategory(fd: FormData) {
  const user = await requireUser();
  const id = reader(fd).str("id");
  if (!id) return;
  const items = await db.select({ id: s.menuItems.id }).from(s.menuItems).where(eq(s.menuItems.categoryId, id));
  for (const it of items) await saveEntity("menuItem", "delete", user.id, {}, it.id);
  await saveEntity("menuCategory", "delete", user.id, {}, id);
  goWith("/admin/menu", "Kategori dan isinya dihapus.");
}

export async function saveItem(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const f = reader(fd);
  const id = f.str("id");
  try {
    if (!id) fail("Item tidak dikenal.");
    const price = f.optInt("price");
    if (price == null) fail("Harga: wajib diisi (angka, tanpa titik).");
    await saveEntity("menuItem", "update", user.id, {
      name: f.str("name"), price, tag: f.opt("tag"), description: f.opt("description"), available: f.bool("available"), sort: f.int("sort"),
    }, id);
  } catch (e) { return toState(e); }
  refresh();
  return okState("Tersimpan.");
}

export async function addItem(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const f = reader(fd);
  try {
    const categoryId = f.str("categoryId");
    const price = f.optInt("price");
    if (price == null) fail("Harga: wajib diisi (angka, tanpa titik).");
    let sort = f.optInt("sort");
    if (sort == null) {
      const last = await db.select({ sort: s.menuItems.sort }).from(s.menuItems).where(eq(s.menuItems.categoryId, categoryId)).orderBy(asc(s.menuItems.sort));
      sort = last.length ? last[last.length - 1].sort + 1 : 0;
    }
    await saveEntity("menuItem", "create", user.id, { categoryId, name: f.str("name"), price, tag: f.opt("tag"), description: f.opt("description"), available: true, sort });
  } catch (e) { return toState(e); }
  refresh();
  return okState("Item ditambahkan.");
}

export async function deleteItem(fd: FormData) {
  const user = await requireUser();
  const id = reader(fd).str("id");
  if (id) await saveEntity("menuItem", "delete", user.id, {}, id);
  goWith("/admin/menu", "Item dihapus.");
}
