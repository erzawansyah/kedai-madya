"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Icons from "lucide-react";
import { ADMIN_NAV } from "./nav";

export function SideNav({ role, pending }: { role: "owner" | "editor"; pending: number }) {
  const path = usePathname();
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(href + "/"));
  return (
    <nav className="adm-nav" aria-label="Menu dashboard">
      {ADMIN_NAV.map((g) => (
        <div key={g.group} style={{ display: "contents" }}>
          <span className="grp">{g.group}</span>
          {g.items.filter((i) => !i.ownerOnly || role === "owner").map((i) => {
            const Icon = (Icons as unknown as Record<string, Icons.LucideIcon>)[i.icon] ?? Icons.Circle;
            return (
              <Link key={i.href} href={i.href} aria-current={active(i.href) ? "page" : undefined}>
                <Icon size={18} aria-hidden />
                {i.label}
                {i.href === "/admin/perubahan" && pending > 0 ? <span className="badge" aria-label={`${pending} menunggu`}>{pending}</span> : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
