import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { MediaInfo, Product } from "@/lib/content/read";
import { rupiah } from "./format";
import { AiImage } from "./AiBadge";

/** Colectivo-style coffee card: roast sticker, price, notes strip. */
export function ProductCard({ product: p, media }: { product: Product; media: Map<string, MediaInfo> }) {
  const img = p.imageIds[0] ? media.get(p.imageIds[0]) : undefined;
  const href = `/kopi/${p.slug}`;
  return (
    <article className="prod">
      <Link href={href} tabIndex={-1} aria-hidden="true">
        {img ? <AiImage src={img.url} alt="" ai={img.aiGenerated} loading="lazy" width={img.width ?? undefined} height={img.height ?? undefined} /> : <span className="prod-ph" />}
      </Link>
      <div className="pbody">
        <span className="roast">{p.badge}</span>
        <div className="ptag">
          {p.short} · {p.weight} · {p.roast}
        </div>
        <h3>
          <Link href={href} style={{ color: "inherit", textDecoration: "none" }}>
            {p.name}
          </Link>
        </h3>
        {p.lead && <p>{cardLine(p.lead)}</p>}
        <div className="pfoot">
          <span className="pp">{rupiah(p.price)}</span>
          <Link className="btn" href={href} aria-label={`Lihat detail ${p.name}`}>
            <ArrowRight aria-hidden="true" />
            Lihat detail
          </Link>
        </div>
        {p.notes.length > 0 && (
          <div className="notes">
            {p.notes.map((n) => (
              <span key={n}>{n}</span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

/** Cards show only the last sentence of the lead (the tasting line). */
function cardLine(lead: string) {
  const parts = lead.split(/(?<=[.!?])\s+/).filter(Boolean);
  return parts.length > 1 ? parts[parts.length - 1] : lead;
}
