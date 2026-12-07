"use client";

import { MessageCircle } from "lucide-react";
import { useWa } from "./wa-store";

/** Floating WhatsApp button. On /menu it carries the order message and item count.
 *  While hidden (the tray is on screen) it fades out and is also removed from the tab order and the accessibility tree. */
export function WaFloat({ defaultHref }: { defaultHref: string }) {
  const { href, count, hidden } = useWa();
  const cls = ["wa", count > 0 ? "has" : "", hidden ? "hide" : ""].filter(Boolean).join(" ");
  return (
    <a
      className={cls}
      id="wa"
      style={{ viewTransitionName: "site-wa" }}
      href={href ?? defaultHref}
      target="_blank"
      rel="noopener"
      aria-label={count ? `Kirim ${count} pesanan ke WhatsApp Kedai Madya` : "Chat Kedai Madya di WhatsApp"}
      aria-hidden={hidden || undefined}
      tabIndex={hidden ? -1 : undefined}
      inert={hidden}
    >
      <MessageCircle aria-hidden="true" />
      <span className="lbl">Pesan via WA</span>
      <span className="n" aria-hidden="true">{count}</span>
    </a>
  );
}
