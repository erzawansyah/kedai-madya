"use server";
import { requireUser } from "@/lib/auth";
import { reader, saveEntity, toState, goWith, fail } from "@/components/admin/kit";
import type { FormState } from "@/components/admin/types";

/** "Rp130.000", "130.000", "130000", "Rp 130.000,00", "130rb" -> 130000. Null when empty or unreadable. */
function parseRupiah(input: string): number | null {
  let s = input.trim().toLowerCase().replace(/^rp\.?/, "").replace(/\s+/g, "");
  if (!s) return null;
  let mult = 1;
  const k = s.match(/^(.*?)(rb|ribu|k)$/);
  if (k) { s = k[1]; mult = 1000; }
  if (mult > 1 && /^\d+[.,]\d{1,2}$/.test(s)) return Math.round(parseFloat(s.replace(",", ".")) * mult); // "12,5rb"
  s = s.replace(/,\d{1,2}$/, ""); // drop ",00" style cents
  if (!/^\d{1,3}([.,]\d{3})*$|^\d+$/.test(s)) return null;
  return parseInt(s.replace(/[.,]/g, ""), 10) * mult;
}

export async function saveProduct(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const f = reader(fd);
  const id = f.str("id");
  let newId = id;
  try {
    const price = parseRupiah(f.str("price"));
    if (price === null) fail(f.str("price") ? "Harga: tulis angka rupiah, mis. 130000 atau Rp130.000." : "Harga: wajib diisi.");
    const data = {
      slug: f.str("slug"), name: f.str("name"), short: f.str("short"), weight: f.str("weight"), roast: f.str("roast"), badge: f.str("badge"),
      price, shopeeUrl: f.opt("shopeeUrl"), lead: f.str("lead"),
      notes: f.lines("notes"), fit: f.lines("fit"), specs: f.pairs("specs"),
      imageIds: f.all("imageIds").filter(Boolean), published: f.bool("published"), sort: f.int("sort"),
    };
    newId = await saveEntity("product", id ? "update" : "create", user.id, data, id || undefined);
  } catch (e) { return toState(e); }
  goWith(`/admin/produk/${newId}`, id ? "Produk disimpan." : "Produk ditambahkan.");
}

export async function deleteProduct(fd: FormData) {
  const user = await requireUser();
  const id = reader(fd).str("id");
  if (id) await saveEntity("product", "delete", user.id, {}, id);
  goWith("/admin/produk", "Produk dihapus.");
}
