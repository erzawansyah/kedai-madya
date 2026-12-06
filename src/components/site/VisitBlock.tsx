import { Accessibility, Clock, LocateFixed, MapPin, MessageCircle, Wallet } from "lucide-react";
import type { Settings } from "@/lib/content/registry";
import { StatusChip } from "./StatusChip";
import { WA_HELLO, clock, tzLabel, waLink } from "./format";
import { AiImage } from "./AiBadge";

/** "Mampir ke Madya" block (home and /kunjungi). */
export function VisitBlock({ settings, photo }: { settings: Settings; photo?: { url: string; alt: string; aiGenerated?: boolean | null } }) {
  const { site, hours } = settings;
  return (
    <section id="lokasi" className="band">
      <div className="wrap visit">
        <div>
          <h2>Mampir ke Madya</h2>
          <p className="addr">{site.address}</p>
          <div className="row">
            <a className="btn" href={site.mapsUrl} target="_blank" rel="noopener">
              <MapPin aria-hidden="true" />
              Buka di Google Maps
            </a>
            <a className="btn ghost" href={waLink(site.whatsapp, WA_HELLO)} target="_blank" rel="noopener">
              <MessageCircle aria-hidden="true" />
              Tanya via WA
            </a>
          </div>
          <div className="facts">
            <div>
              <b><Clock className="ic" aria-hidden="true" />Jam buka</b>
              <p>
                {hours.days}, {clock(hours.open)}–{clock(hours.close)} {tzLabel(hours.timezone)}.{" "}
                {hours.note ?? "Sesekali tutup untuk kegiatan, kabarnya di Instagram dan Threads."}
              </p>
            </div>
            <div>
              <b><LocateFixed className="ic" aria-hidden="true" />Patokan</b>
              <p>Plus code 3HVP+44 Pendem. Cari papan bulat “{site.name}” di tiang depan.</p>
            </div>
            <div>
              <b><Wallet className="ic" aria-hidden="true" />Kisaran</b>
              <p>Rp1–25 ribu per orang, menurut pengulas Google.</p>
            </div>
            <div>
              <b><Accessibility className="ic" aria-hidden="true" />Akses</b>
              <p>Pintu masuk dan parkir ramah kursi roda. Belum ada toilet khusus kursi roda.</p>
            </div>
          </div>
        </div>
        <div className="ph">
          {photo && <AiImage src={photo.url} alt={photo.alt} ai={photo.aiGenerated} loading="lazy" />}
          <StatusChip hours={hours} />
        </div>
      </div>
    </section>
  );
}
