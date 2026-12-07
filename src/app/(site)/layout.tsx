import { getSettings } from "@/lib/content/read";
import { getPreviewChangeset } from "@/lib/preview";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { WaFloat } from "@/components/site/WaFloat";
import { PreviewBar } from "@/components/site/PreviewBar";
import { WA_HELLO, waLink } from "@/components/site/format";
import { PageTransition } from "@/components/PageTransition";
import "./site.css";

export const dynamic = "force-dynamic";

/** Public site shell. Everything is wrapped in .madya so site.css never styles /admin. */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [settings, cs] = await Promise.all([getSettings(), getPreviewChangeset()]);
  const { site, hours } = settings;
  return (
    <div className="madya">
      <a className="skip" href="#isi">Langsung ke isi</a>
      <SiteHeader hours={{ open: hours.open, close: hours.close, timezone: hours.timezone, closedDays: hours.closedDays ?? [] }} name={site.name} />
      <main id="isi"><PageTransition kind="site">{children}</PageTransition></main>
      <SiteFooter settings={settings} />
      <WaFloat defaultHref={waLink(site.whatsapp, WA_HELLO)} />
      {cs && <PreviewBar changesetId={cs} />}
    </div>
  );
}
