"use client";

import { ViewTransition } from "react";
import { usePathname } from "next/navigation";

/**
 * Animates page content on client navigations (Link, router.push/replace).
 * Keyed by pathname, so any path change, including nested ones such as /blog -> /blog/x and
 * /blog/a -> /blog/b, is an exit + enter pair. (A template.tsx only remounts when its own child
 * segment changes, which misses nested navigations.) Search-param and hash changes keep the key
 * and do not animate. `update`/`default` are "none" so form submits, router.refresh() and
 * transitions inside a page never animate the whole page. Browser Back/Forward does not animate:
 * React skips view transitions on popstate. Animations: src/app/transitions.css.
 */
export function PageTransition({ kind, children }: { kind: "site" | "admin"; children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <ViewTransition key={pathname} enter={`${kind}-page-in`} exit={`${kind}-page-out`} update="none" default="none">
      <div className="vt-page">{children}</div>
    </ViewTransition>
  );
}
