"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";

/** Copy text to the clipboard with an announced confirmation. */
export function CopyButton({ text, label = "Salin", className = "btn ghost sm" }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 1800);
  }
  return (
    <button type="button" className={`${className} agt-copy`} onClick={copy}>
      {done ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
      <span>{done ? "Tersalin" : label}</span>
      <span className="agt-sr" aria-live="polite">{done ? "Sudah disalin ke clipboard" : ""}</span>
    </button>
  );
}

/** A code block with its own copy button. */
export function Snippet({ code, label }: { code: string; label?: string }) {
  return (
    <div className="agt-snip">
      <div className="agt-snip-bar">
        <span className="muted">{label ?? ""}</span>
        <CopyButton text={code} />
      </div>
      <pre className="code" tabIndex={0}><code>{code}</code></pre>
    </div>
  );
}
