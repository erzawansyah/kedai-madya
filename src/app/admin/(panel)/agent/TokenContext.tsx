"use client";
import { createContext, useContext, useState } from "react";

/** Shares the freshly created token (if any) between the token form and the guide snippets. */
type Ctx = { token: string | null; setToken: (t: string | null) => void };
const TokenCtx = createContext<Ctx>({ token: null, setToken: () => {} });

export function TokenProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  return <TokenCtx.Provider value={{ token, setToken }}>{children}</TokenCtx.Provider>;
}
export const useFreshToken = () => useContext(TokenCtx);
