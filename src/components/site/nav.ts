/** Public navigation. `top` items show in the desktop bar; all show in the mobile menu and footer. */
export const NAV = [
  { href: "/", label: "Beranda", top: false },
  { href: "/menu", label: "Menu", top: true },
  { href: "/kopi", label: "Kopi", top: true },
  { href: "/jelajah", label: "Jelajah 3D", top: true },
  { href: "/galeri", label: "Galeri", top: true },
  { href: "/blog", label: "Blog", top: true },
  { href: "/kunjungi", label: "Kunjungi", top: true },
  { href: "/rak-buku", label: "Rak buku", top: false },
] as const;

export const isCurrent = (pathname: string, href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/"));
