import { Fragment, type ReactNode } from "react";

/* Markdown-lite for assistant replies: paragraphs, line breaks, lists, headings, **bold**, *italic*,
 * `code` and links. Builds React elements (no HTML injection). */

const INLINE = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\)|https?:\/\/[^\s)]+|\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g;

function safeHref(href: string) {
  if (/^https?:\/\//i.test(href)) return href;
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  return null;
}

function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(INLINE)) {
    const tok = m[0];
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const k = `${key}-${i++}`;
    if (tok.startsWith("**")) out.push(<strong key={k}>{tok.slice(2, -2)}</strong>);
    else if (tok.startsWith("`")) out.push(<code key={k}>{tok.slice(1, -1)}</code>);
    else if (tok.startsWith("[")) {
      const mm = tok.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      const href = mm ? safeHref(mm[2]) : null;
      if (mm && href) out.push(<a key={k} href={href} target={href.startsWith("/") ? undefined : "_blank"} rel="noopener noreferrer">{mm[1]}</a>);
      else out.push(tok);
    } else if (/^https?:\/\//.test(tok)) {
      const clean = tok.replace(/[.,;:!?]+$/, "");
      out.push(<a key={k} href={clean} target="_blank" rel="noopener noreferrer">{clean}</a>);
      if (clean.length < tok.length) out.push(tok.slice(clean.length));
    } else out.push(<em key={k}>{tok.slice(1, -1)}</em>);
    last = at + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function lines(text: string, key: string) {
  return text.split("\n").map((l, i, arr) => (
    <Fragment key={`${key}-l${i}`}>
      {inline(l, `${key}-l${i}`)}
      {i < arr.length - 1 ? <br /> : null}
    </Fragment>
  ));
}

export function Markdown({ text }: { text: string }) {
  const blocks = text.replace(/\r\n/g, "\n").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <>
      {blocks.map((b, bi) => {
        const key = `b${bi}`;
        const rows = b.split("\n");
        if (rows.every((r) => /^\s*[-*•]\s+/.test(r))) {
          return <ul key={key}>{rows.map((r, i) => <li key={i}>{inline(r.replace(/^\s*[-*•]\s+/, ""), `${key}-${i}`)}</li>)}</ul>;
        }
        if (rows.every((r) => /^\s*\d+[.)]\s+/.test(r))) {
          return <ol key={key}>{rows.map((r, i) => <li key={i}>{inline(r.replace(/^\s*\d+[.)]\s+/, ""), `${key}-${i}`)}</li>)}</ol>;
        }
        const h = b.match(/^#{1,4}\s+(.+)$/);
        if (h && rows.length === 1) return <p key={key}><strong>{inline(h[1], key)}</strong></p>;
        return <p key={key}>{lines(b, key)}</p>;
      })}
    </>
  );
}
