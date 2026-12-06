"use client";

import { useEffect, useState } from "react";
import { type Hours, type OpenState, fromMin, nextOpenLabel, openState, toMin } from "./hours";

export { isOpenNow } from "./hours";

function label(h: Hours, s: OpenState | null) {
  if (!s) return "Cek jam buka";
  if (s.open) return `Buka sekarang · tutup ${fromMin(toMin(h.close))}`;
  const next = nextOpenLabel(h, s);
  const head = s.closedToday ? "Hari ini tutup" : "Lagi tutup";
  return next ? `${head} · buka ${next}` : head;
}

/** Open / closed chip, computed in the browser (shop timezone, regular closing days) so cached HTML never shows a stale state. */
export function StatusChip({ hours }: { hours: Hours }) {
  const [state, setState] = useState<OpenState | null>(null);
  const { open, close, timezone } = hours;
  const closedKey = (hours.closedDays ?? []).join(",");
  useEffect(() => {
    const h: Hours = { open, close, timezone, closedDays: closedKey ? closedKey.split(",").map(Number) : [] };
    const tick = () => setState(openState(h));
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, [open, close, timezone, closedKey]);
  return (
    <span className={state && !state.open ? "status closed" : "status"}>
      <i aria-hidden="true" />
      <span>{label(hours, state)}</span>
    </span>
  );
}
