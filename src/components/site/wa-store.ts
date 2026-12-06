"use client";

import { useSyncExternalStore } from "react";

/** Tiny shared store so the menu tray can drive the floating WhatsApp button in the layout. */
export type WaState = { href: string | null; count: number; hidden: boolean };

let state: WaState = { href: null, count: 0, hidden: false };
const listeners = new Set<() => void>();

export function setWa(patch: Partial<WaState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function resetWa() {
  setWa({ href: null, count: 0, hidden: false });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const SERVER: WaState = { href: null, count: 0, hidden: false };

export const useWa = () => useSyncExternalStore(subscribe, () => state, () => SERVER);
