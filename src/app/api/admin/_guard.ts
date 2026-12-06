import "server-only";
import { getUser, type SessionUser } from "@/lib/auth";

/** Auth + same-origin guard for dashboard API routes. Returns the user or an error Response. */
export async function guard(req: Request, opts: { mutate?: boolean } = {}): Promise<SessionUser | Response> {
  if (opts.mutate) {
    const origin = req.headers.get("origin");
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    if (origin && host) {
      let oh = "";
      try { oh = new URL(origin).host; } catch {}
      if (oh !== host) return Response.json({ error: "Asal permintaan tidak dikenal" }, { status: 403 });
    }
  }
  const user = await getUser();
  if (!user) return Response.json({ error: "Silakan masuk dulu" }, { status: 401 });
  return user;
}
