import Link from "next/link";
import { AtSign, Library, MessageCircle, ShoppingBag, Spade } from "lucide-react";
import type { Settings } from "@/lib/content/registry";
import { NAV } from "./nav";
import { InstagramIcon } from "./icons";
import { instagramUrl, threadsUrl, waDisplay, waLink } from "./format";

export function SiteFooter({ settings }: { settings: Settings }) {
  const { site, links } = settings;
  return (
    <footer style={{ viewTransitionName: "site-footer" }}>
      <div className="wrap">
        <div className="foot">
          <div>
            <span className="logo" role="img" aria-label={site.name} />
            <p style={{ marginTop: 16, maxWidth: "44ch", color: "#c9c6bd" }}>
              Tempat ngopi dan madhang santai. Kipasnya ada dua. {site.address}. WA {waDisplay(site.whatsapp)}.
            </p>
          </div>
          <nav aria-label="Halaman">
            {NAV.map((n) =>
              n.href === "/jelajah" ? (
                <a key={n.href} href={n.href}>{n.label}</a>
              ) : (
                <Link key={n.href} href={n.href}>{n.label}</Link>
              ),
            )}
          </nav>
          <nav aria-label="Media sosial dan tautan">
            <a href={instagramUrl(site.instagram)} target="_blank" rel="noopener">
              <InstagramIcon />@{site.instagram}
            </a>
            <a href={threadsUrl(site.instagram)} target="_blank" rel="noopener">
              <AtSign aria-hidden="true" />Threads
            </a>
            <Link href="/rak-buku">
              <Library aria-hidden="true" />Katalog buku
            </Link>
            <a href={waLink(site.whatsapp)} target="_blank" rel="noopener">
              <MessageCircle aria-hidden="true" />WhatsApp
            </a>
            {links.shopee && (
              <a href={links.shopee} target="_blank" rel="noopener">
                <ShoppingBag aria-hidden="true" />Toko Shopee
              </a>
            )}
            {links.remi && (
              <a href={links.remi} target="_blank" rel="noopener">
                <Spade aria-hidden="true" />Remi online
              </a>
            )}
          </nav>
        </div>
        <div className="small">
          <span>Foto: pengunjung di Google Maps dan Instagram @{site.instagram}. Kutipan pemilik dari seri video MekarHub.</span>
          <span>
            Konsep website oleh <b>{site.studioCredit}</b>
          </span>
        </div>
      </div>
    </footer>
  );
}
