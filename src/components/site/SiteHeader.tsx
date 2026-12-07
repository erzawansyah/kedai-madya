"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { NAV, isCurrent } from "./nav";
import { StatusChip } from "./StatusChip";
import type { Hours } from "./hours";

/** Fixed top bar + mobile menu. /jelajah uses plain <a> so the 3D page always boots on a fresh document. */
export function SiteHeader({ hours, name }: { hours: Hours; name: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const [lastPath, setLastPath] = useState(pathname);

  // Close the mobile menu after navigating (adjust state during render, no effect needed).
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open]);

  const item = (n: (typeof NAV)[number]) => {
    const cur = isCurrent(pathname, n.href) ? ("page" as const) : undefined;
    return n.href === "/jelajah" ? (
      <a href={n.href} aria-current={cur}>{n.label}</a>
    ) : (
      <Link href={n.href} aria-current={cur}>{n.label}</Link>
    );
  };

  return (
    <>
      <header className="nav solid" id="nav" style={{ viewTransitionName: "site-header" }}>
        <Link href="/" aria-label={`${name}, beranda`}>
          <span className="logo" aria-hidden="true" />
        </Link>
        <ul>
          {NAV.filter((n) => n.top).map((n) => (
            <li key={n.href}>{item(n)}</li>
          ))}
        </ul>
        <StatusChip hours={hours} />
        <button
          ref={btn}
          type="button"
          className="menu-btn"
          aria-expanded={open}
          aria-controls="mnav"
          aria-label={open ? "Tutup menu" : "Buka menu"}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </header>
      <nav className="mnav" id="mnav" aria-label="Menu utama" hidden={!open}>
        {NAV.map((n) => (
          <Fragment key={n.href}>{item(n)}</Fragment>
        ))}
      </nav>
    </>
  );
}
