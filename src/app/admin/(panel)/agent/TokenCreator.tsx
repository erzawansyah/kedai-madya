"use client";
import { useActionState, useEffect } from "react";
import { KeyRound } from "lucide-react";
import { createToken, type CreateTokenState } from "./actions";
import { CopyButton } from "./CopyButton";
import { useFreshToken } from "./TokenContext";

const SUGGEST = ["Gemini CLI", "Antigravity", "Claude Code", "Claude (API key)"];

export function TokenCreator() {
  const [state, action, pending] = useActionState<CreateTokenState, FormData>(createToken, {});
  const { setToken } = useFreshToken();
  useEffect(() => {
    if (state.token) setToken(state.token);
  }, [state.token, setToken]);

  return (
    <div className="form">
      <form action={action} className="form">
        <div className="field">
          <label htmlFor="token-name">Nama token</label>
          <input id="token-name" name="name" required minLength={2} maxLength={60} list="token-names" placeholder="mis. Gemini CLI di laptop Fajar" autoComplete="off" />
          <datalist id="token-names">{SUGGEST.map((n) => <option key={n} value={n} />)}</datalist>
          <span className="hint">Nama ini muncul di halaman Perlu disetujui, jadi kamu tahu draf datang dari mana.</span>
        </div>
        {state.error ? <div className="notice bad" role="alert">{state.error}</div> : null}
        <div><button className="btn" type="submit" disabled={pending}><KeyRound size={16} aria-hidden />{pending ? "Membuat…" : "Buat token"}</button></div>
      </form>
      {state.token ? (
        <div className="notice ok" role="status">
          <p style={{ margin: "0 0 8px" }}><b>Token &ldquo;{state.name}&rdquo; sudah jadi.</b> Salin sekarang, karena token ini hanya ditampilkan sekali. Contoh konfigurasi di panduan atas sudah otomatis memakai token ini.</p>
          <div className="agt-url">
            <code className="mono agt-secret">{state.token}</code>
            <CopyButton text={state.token} label="Salin token" className="btn sm" />
          </div>
          <p className="muted" style={{ margin: "8px 0 0", fontSize: 13 }}>Simpan seperti password. Jangan ditempel di chat, grup, atau dokumen bersama.</p>
        </div>
      ) : null}
    </div>
  );
}
