/** Dashboard navigation. Every admin page lives under src/app/admin/(panel)/<path>. */
export const ADMIN_NAV: { group: string; items: { href: string; label: string; icon: string; ownerOnly?: boolean }[] }[] = [
  { group: "Ringkasan", items: [
    { href: "/admin", label: "Beranda", icon: "LayoutDashboard" },
    { href: "/admin/perubahan", label: "Perlu disetujui", icon: "GitPullRequestArrow" },
    { href: "/admin/asisten", label: "Asisten", icon: "Sparkles" },
  ] },
  { group: "Konten", items: [
    { href: "/admin/menu", label: "Menu", icon: "Coffee" },
    { href: "/admin/produk", label: "Produk kopi", icon: "Package" },
    { href: "/admin/buku", label: "Rak buku", icon: "BookOpen" },
    { href: "/admin/blog", label: "Blog", icon: "Newspaper" },
    { href: "/admin/agenda", label: "Agenda", icon: "CalendarDays" },
    { href: "/admin/galeri", label: "Galeri", icon: "Images" },
    { href: "/admin/ulasan", label: "Ulasan", icon: "Star" },
    { href: "/admin/media", label: "Media", icon: "ImageUp" },
  ] },
  { group: "Pengaturan", items: [
    { href: "/admin/agent", label: "Hubungkan ke agent", icon: "Plug" },
    { href: "/admin/pengaturan", label: "Info kedai", icon: "Store", ownerOnly: true },
    { href: "/admin/pengguna", label: "Pengguna", icon: "Users", ownerOnly: true },
    { href: "/admin/riwayat", label: "Riwayat", icon: "History" },
  ] },
];
