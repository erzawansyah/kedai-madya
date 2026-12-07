import Link from "next/link";
import { count, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { SideNav } from "@/components/admin/SideNav";
import { logout } from "../actions";
import { PageTransition } from "@/components/PageTransition";
import "../admin.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard", robots: { index: false, follow: false } };

export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireUser();
  const [{ n }] = await db.select({ n: count() }).from(s.changesets).where(eq(s.changesets.status, "open"));
  return (
    <div className="adm">
      <aside className="adm-side" style={{ viewTransitionName: "adm-side" }}>
        <Link href="/admin" className="adm-brand"><img src="/brand/logo-mark-ink.png" alt="" width={743} height={743} />Madya</Link>
        <SideNav role={user.role} pending={n} />
        <div className="adm-me">
          <span>{user.name} · {user.role === "owner" ? "Pemilik" : "Editor"}</span>
          <a href="/" target="_blank" rel="noopener">Lihat situs ↗</a>
          <form action={logout}><button type="submit">Keluar</button></form>
        </div>
      </aside>
      <main className="adm-main" id="isi"><PageTransition kind="admin">{children}</PageTransition></main>
    </div>
  );
}
