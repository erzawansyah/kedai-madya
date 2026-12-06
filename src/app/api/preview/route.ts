import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { getUser } from "@/lib/auth";
import { PREVIEW_COOKIE } from "@/lib/preview";

export const dynamic = "force-dynamic";

// Relative Location so redirects stay on the public host behind a reverse proxy.
const go = (path: string) => new NextResponse(null, { status: 303, headers: { Location: path, "Cache-Control": "no-store" } });

/** Only same-site relative paths ("/x", not "//x" or "/\x"). */
const safePath = (p: string | null) => (p && p.startsWith("/") && !p.startsWith("//") && !p.startsWith("/\\") && !/[\r\n]/.test(p) ? p : "/");

/**
 * GET ?cs=<changeset id>&to=<path>: turn on draft preview for that changeset and open the page.
 * GET ?exit=1: turn preview off and go back to the review list.
 */
export async function GET(req: NextRequest) {
  const user = await getUser();
  if (!user) return new Response("Silakan masuk ke dashboard dulu.", { status: 401, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const sp = req.nextUrl.searchParams;
  if (sp.get("exit")) {
    const res = go("/admin/perubahan");
    res.cookies.delete(PREVIEW_COOKIE);
    return res;
  }
  const cs = sp.get("cs") ?? "";
  const exists = cs && (await db.select({ id: s.changesets.id }).from(s.changesets).where(eq(s.changesets.id, cs)).limit(1))[0];
  if (!exists) return new Response("Perubahan tidak ditemukan.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const res = go(safePath(sp.get("to")));
  res.cookies.set(PREVIEW_COOKIE, cs, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 2 * 60 * 60, secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1" });
  return res;
}
