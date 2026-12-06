import type { ReactNode } from "react";
import Link from "next/link";
import "./kit.css";

/** Page header used at the top of every dashboard page. */
export function PageHeader({ title, lead, actions, back }: { title: string; lead?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="adm-head">
      <div>
        {back ? <Link className="adm-back" href={back.href}>← {back.label}</Link> : null}
        <h1>{title}</h1>
        {lead ? <p>{lead}</p> : null}
      </div>
      {actions ? <div className="adm-actions">{actions}</div> : null}
    </header>
  );
}

export const rupiah = (n: number) => "Rp" + n.toLocaleString("id-ID");
export const fmtDate = (d: Date | number | null | undefined) =>
  d ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date(d)) : "–";
export const fmtDay = (d: Date | number | string | null | undefined) =>
  d ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(d)) : "–";

export function Notice({ kind, children }: { kind?: "ok" | "bad"; children: ReactNode }) {
  return <div className={`notice${kind ? " " + kind : ""}`} role={kind === "bad" ? "alert" : "status"}>{children}</div>;
}

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
export const spOne = one;

/** Flash message from ?ok= / ?err= (set by goWith() in actions). */
export function Flash({ sp }: { sp: SP }) {
  const ok = one(sp.ok), err = one(sp.err) ?? (one(sp.error) === "khusus-pemilik" ? "Halaman itu khusus untuk pemilik." : undefined);
  if (!ok && !err) return null;
  return <div className="flash">{err ? <Notice kind="bad">{err}</Notice> : <Notice kind="ok">{ok}</Notice>}</div>;
}

/** Small media thumbnail with the "Ilustrasi AI" label when needed. */
export function Thumb({ url, alt, ai, size = 48 }: { url?: string | null; alt?: string; ai?: boolean; size?: number }) {
  if (!url) return <span className="thumb thumb-empty" style={{ width: size, height: size }} aria-hidden />;
  return (
    <span className="thumb-wrap" style={{ width: size, height: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="thumb" src={url} alt={alt ?? ""} width={size} height={size} loading="lazy" style={{ width: size, height: size }} />
      {ai ? <span className="pill ai thumb-ai">AI</span> : null}
    </span>
  );
}

/** Tab links (e.g. changeset status). */
export function Tabs({ items, current }: { items: { href: string; label: string; key: string; count?: number }[]; current: string }) {
  return (
    <nav className="tabs" aria-label="Filter">
      {items.map((t) => (
        <Link key={t.key} href={t.href} aria-current={t.key === current ? "page" : undefined}>
          {t.label}{t.count != null ? <span className="tab-n">{t.count}</span> : null}
        </Link>
      ))}
    </nav>
  );
}

/** Previous/next pagination links. `href(p)` builds the URL for page p. */
export function Pager({ page, pages, href }: { page: number; pages: number; href: (p: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav className="pager" aria-label="Halaman">
      {page > 1 ? <Link className="btn ghost sm" href={href(page - 1)} rel="prev">← Sebelumnya</Link> : <span className="btn ghost sm" aria-disabled="true">← Sebelumnya</span>}
      <span className="muted">Halaman {page} dari {pages}</span>
      {page < pages ? <Link className="btn ghost sm" href={href(page + 1)} rel="next">Berikutnya →</Link> : <span className="btn ghost sm" aria-disabled="true">Berikutnya →</span>}
    </nav>
  );
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="card empty"><p>{children}</p>{action}</div>;
}
