"use client";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const framed = () => window.top !== window.self;

/** Hides the consent buttons when the page is embedded in a frame (clickjacking guard). */
export function FrameGuard({ children }: { children: React.ReactNode }) {
  const isFramed = useSyncExternalStore(subscribe, framed, () => false);
  if (isFramed) return <p className="notice bad" role="alert">Halaman izin ini tidak bisa dibuka di dalam bingkai. Buka langsung di tab baru.</p>;
  return <>{children}</>;
}
