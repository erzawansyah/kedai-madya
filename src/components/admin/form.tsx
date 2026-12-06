"use client";
import { createContext, startTransition, useActionState, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { FormState, MediaItem, PlainAction, ServerAction } from "./types";

/* Client building blocks for dashboard forms. Forms stay progressive: they post to a Server
 * Action without JS; with JS, ActionForm submits in a transition so typed input is kept when
 * the server returns a validation error. */

const FormCtx = createContext<{ pending: boolean }>({ pending: false });

export function ActionForm({ action, children, className = "form", id, compact, resetOnOk, "aria-label": ariaLabel }: {
  action: ServerAction; children: ReactNode; className?: string; id?: string; compact?: boolean; resetOnOk?: boolean; "aria-label"?: string;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok && resetOnOk) ref.current?.reset(); }, [state, resetOnOk]);
  return (
    <form
      ref={ref} id={id} className={className} action={formAction} aria-label={ariaLabel} aria-busy={pending || undefined}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => formAction(fd));
      }}
    >
      <FormCtx.Provider value={{ pending }}>{children}</FormCtx.Provider>
      <div className={compact ? "form-msg compact" : "form-msg"} aria-live="polite">
        {state.error ? <div className="notice bad" role="alert" key={state.at}>{state.error}</div> : state.ok ? <div className="notice ok" key={state.at}>{state.ok}</div> : null}
      </div>
    </form>
  );
}

export function SubmitButton({ children, className = "btn", pendingText = "Menyimpan…", name, value, title }: {
  children: ReactNode; className?: string; pendingText?: string; name?: string; value?: string; title?: string;
}) {
  const ctx = useContext(FormCtx);
  const st = useFormStatus();
  const pending = ctx.pending || st.pending;
  return <button type="submit" className={className} disabled={pending} name={name} value={value} title={title}>{pending ? pendingText : children}</button>;
}

/** A button that asks for confirmation in a <dialog> before posting `action`. */
export function ConfirmForm({ action, hidden, label, title, message, confirmLabel = "Ya, hapus", className = "btn danger sm", danger = true, disabled }: {
  action: PlainAction; hidden?: Record<string, string>; label: ReactNode; title: string; message?: ReactNode; confirmLabel?: string; className?: string; danger?: boolean; disabled?: boolean;
}) {
  const dlg = useRef<HTMLDialogElement>(null);
  const tid = useId();
  return (
    <form action={action} className="confirm-form">
      {Object.entries(hidden ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <button type="submit" className={className} disabled={disabled} onClick={(e) => { e.preventDefault(); dlg.current?.showModal(); }}>{label}</button>
      <dialog ref={dlg} className="dlg" aria-labelledby={tid}>
        <h2 id={tid}>{title}</h2>
        {message ? <div className="dlg-body">{message}</div> : null}
        <div className="dlg-actions">
          <button type="button" className="btn ghost" onClick={() => dlg.current?.close()} autoFocus>Batal</button>
          <SubmitButton className={danger ? "btn danger" : "btn"} pendingText="Memproses…">{confirmLabel}</SubmitButton>
        </div>
      </dialog>
    </form>
  );
}

export const slugify = (s: string) =>
  s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70);

/** Title + slug inputs; the slug follows the title until edited by hand. */
export function TitleSlug({ titleName = "title", slugName = "slug", titleLabel = "Judul", defaultTitle = "", defaultSlug = "", maxTitle = 140, slugPrefix = "/" }: {
  titleName?: string; slugName?: string; titleLabel?: string; defaultTitle?: string; defaultSlug?: string; maxTitle?: number; slugPrefix?: string;
}) {
  const [title, setTitle] = useState(defaultTitle);
  const [slug, setSlug] = useState(defaultSlug);
  const [manual, setManual] = useState(!!defaultSlug && defaultSlug !== slugify(defaultTitle));
  const id = useId();
  return (
    <>
      <div className="field">
        <label htmlFor={`${id}-t`}>{titleLabel}</label>
        <input id={`${id}-t`} name={titleName} value={title} maxLength={maxTitle} required
          onChange={(e) => { setTitle(e.target.value); if (!manual) setSlug(slugify(e.target.value)); }} />
      </div>
      <div className="field">
        <label htmlFor={`${id}-s`}>Slug (alamat halaman)</label>
        <input id={`${id}-s`} name={slugName} value={slug} required pattern="[a-z0-9\-]+" maxLength={80} className="mono" spellCheck={false}
          onChange={(e) => { setManual(true); setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-")); }} aria-describedby={`${id}-sh`} />
        <span className="hint" id={`${id}-sh`}>Alamatnya jadi <span className="mono">{slugPrefix}{slug || "…"}</span>. Huruf kecil, angka, dan tanda minus.</span>
      </div>
    </>
  );
}

/** Markdown textarea with a live, server-sanitised preview. */
export function MarkdownField({ name, label, defaultValue = "", hint, required }: { name: string; label: string; defaultValue?: string; hint?: ReactNode; required?: boolean }) {
  const [value, setValue] = useState(defaultValue);
  const [html, setHtml] = useState("");
  const [err, setErr] = useState(false);
  const id = useId();
  useEffect(() => {
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch("/api/admin/markdown", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ markdown: value }), signal: ctl.signal });
        if (!r.ok) throw new Error(String(r.status));
        setHtml(((await r.json()) as { html: string }).html); setErr(false);
      } catch (e) { if ((e as Error).name !== "AbortError") setErr(true); }
    }, 350);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [value]);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint ? <span className="hint">{hint}</span> : null}
      <div className="md-split">
        <textarea id={id} name={name} value={value} onChange={(e) => setValue(e.target.value)} required={required} rows={22} className="md-input" spellCheck />
        <section className="md-preview" aria-label="Pratinjau isi">
          <span className="md-tag">Pratinjau</span>
          {err ? <p className="muted">Pratinjau belum bisa dimuat.</p> : <div dangerouslySetInnerHTML={{ __html: html || "<p class=\"muted\">Mulai menulis untuk melihat pratinjau.</p>" }} />}
        </section>
      </div>
    </div>
  );
}

/** Hex colour input (text + swatch). Empty = no colour. */
export function ColorField({ name, label, defaultValue, hint }: { name: string; label: string; defaultValue?: string | null; hint?: string }) {
  const [v, setV] = useState(defaultValue ?? "");
  const id = useId();
  const valid = /^#[0-9a-fA-F]{6}$/.test(v);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="color-row">
        <input type="color" aria-label={`${label} (pilih warna)`} value={valid ? v : "#8a7a5c"} onChange={(e) => setV(e.target.value)} />
        <input id={id} name={name} value={v} onChange={(e) => setV(e.target.value)} placeholder="#8a7a5c" pattern="#[0-9a-fA-F]{6}" className="mono" maxLength={7} />
        {v ? <button type="button" className="btn ghost sm" onClick={() => setV("")}>Kosongkan</button> : null}
      </div>
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

/** Editable key / label / value rows (books' extra info). Posts meta_key, meta_label, meta_value (repeated). */
export function MetaRows({ initial, prefix = "meta" }: { initial: { key: string; label: string; value: string }[]; prefix?: string }) {
  const [rows, setRows] = useState(initial);
  const set = (i: number, k: "key" | "label" | "value", v: string) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <fieldset className="field meta-rows">
      <legend>Info tambahan</legend>
      <span className="hint">Mis. kunci <span className="mono">edisi</span>, label &quot;Edisi&quot;, isi &quot;Cetakan ke-3&quot;.</span>
      {rows.map((r, i) => (
        <div className="meta-row" key={i}>
          <input aria-label={`Kunci baris ${i + 1}`} name={`${prefix}_key`} value={r.key} onChange={(e) => set(i, "key", e.target.value)} placeholder="kunci" className="mono" />
          <input aria-label={`Label baris ${i + 1}`} name={`${prefix}_label`} value={r.label} onChange={(e) => set(i, "label", e.target.value)} placeholder="Label" />
          <input aria-label={`Isi baris ${i + 1}`} name={`${prefix}_value`} value={r.value} onChange={(e) => set(i, "value", e.target.value)} placeholder="Isi" />
          <button type="button" className="btn ghost sm" onClick={() => setRows((x) => x.filter((_, j) => j !== i))} aria-label={`Hapus baris ${i + 1}`}>Hapus</button>
        </div>
      ))}
      <div><button type="button" className="btn ghost sm" onClick={() => setRows((x) => [...x, { key: "", label: "", value: "" }])}>+ Tambah baris</button></div>
    </fieldset>
  );
}

/** Pick one or more images from the media library, or upload a new one.
 *  Posts the chosen ids as repeated hidden inputs named `name` (first = main). */
export function MediaPicker({ name, label, initial, multiple, folder, hint, aiDefault }: {
  name: string; label: string; initial: MediaItem[]; multiple?: boolean; folder?: string; hint?: ReactNode; aiDefault?: boolean;
}) {
  const [chosen, setChosen] = useState<MediaItem[]>(initial);
  const [items, setItems] = useState<MediaItem[]>([]);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const dlg = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const altRef = useRef<HTMLInputElement>(null);
  const aiRef = useRef<HTMLInputElement>(null);
  const id = useId();

  async function load(p: number, query: string) {
    setBusy(true);
    try {
      const r = await fetch(`/api/admin/media?q=${encodeURIComponent(query)}&page=${p}`);
      if (!r.ok) throw new Error();
      const j = (await r.json()) as { items: MediaItem[]; hasMore: boolean };
      setItems((prev) => (p === 1 ? j.items : [...prev, ...j.items])); setMore(j.hasMore); setPage(p); setMsg("");
    } catch { setMsg("Gagal memuat media."); } finally { setBusy(false); }
  }
  function pick(m: MediaItem) {
    setChosen((c) => (multiple ? (c.some((x) => x.id === m.id) ? c : [...c, m]) : [m]));
    if (!multiple) dlg.current?.close();
  }
  async function upload() {
    const f = fileRef.current?.files?.[0];
    if (!f) { setMsg("Pilih file gambar dulu."); return; }
    const fd = new FormData();
    fd.set("file", f);
    fd.set("alt", altRef.current?.value ?? "");
    if (aiRef.current?.checked) fd.set("aiGenerated", "1");
    if (folder) fd.set("folder", folder);
    setBusy(true); setMsg("Mengunggah…");
    try {
      const r = await fetch("/api/admin/media", { method: "POST", body: fd });
      const j = (await r.json()) as { item?: MediaItem; error?: string };
      if (!r.ok || !j.item) throw new Error(j.error ?? "Gagal mengunggah");
      const item = j.item;
      pick(item); setItems((x) => [item, ...x]); setMsg("Terunggah.");
      if (fileRef.current) fileRef.current.value = "";
      if (altRef.current) altRef.current.value = "";
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  }
  const move = (i: number, d: -1 | 1) => setChosen((c) => { const n = [...c]; const j = i + d; if (j < 0 || j >= n.length) return c; [n[i], n[j]] = [n[j], n[i]]; return n; });

  return (
    <fieldset className="field picker">
      <legend>{label}</legend>
      {hint ? <span className="hint">{hint}</span> : null}
      {chosen.map((m) => <input key={m.id} type="hidden" name={name} value={m.id} />)}
      {!chosen.length ? <input type="hidden" name={name} value="" /> : null}
      {chosen.length ? (
        <ul className="picker-chosen">
          {chosen.map((m, i) => (
            <li key={m.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.url} alt="" width={96} height={96} />
              <span className="picker-alt">{m.alt || <em className="muted">tanpa teks alt</em>}</span>
              <span className="picker-tags">
                {m.aiGenerated ? <span className="pill ai">Ilustrasi AI</span> : null}
                {multiple && i === 0 ? <span className="pill ok">Utama</span> : null}
              </span>
              <span className="picker-btns">
                {multiple ? <>
                  <button type="button" className="btn ghost sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Geser ke depan">←</button>
                  <button type="button" className="btn ghost sm" onClick={() => move(i, 1)} disabled={i === chosen.length - 1} aria-label="Geser ke belakang">→</button>
                </> : null}
                <button type="button" className="btn ghost sm" onClick={() => setChosen((c) => c.filter((x) => x.id !== m.id))}>Lepas</button>
              </span>
            </li>
          ))}
        </ul>
      ) : <p className="muted picker-none">Belum ada gambar.</p>}
      <div>
        <button type="button" className="btn ghost sm" onClick={() => { dlg.current?.showModal(); if (!items.length) load(1, q); }}>
          {multiple ? "+ Tambah gambar" : chosen.length ? "Ganti gambar" : "Pilih gambar"}
        </button>
      </div>
      <dialog ref={dlg} className="dlg dlg-wide" aria-labelledby={`${id}-h`}>
        <div className="dlg-top">
          <h2 id={`${id}-h`}>{label}</h2>
          <button type="button" className="btn ghost sm" onClick={() => dlg.current?.close()}>Tutup</button>
        </div>
        <div className="picker-upload">
          <span className="k">Unggah baru</span>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" aria-label="File gambar" />
          <input ref={altRef} placeholder="Teks alt: jelaskan isi gambar" aria-label="Teks alt" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); upload(); } }} />
          <label className="check"><input ref={aiRef} type="checkbox" defaultChecked={aiDefault} /> Ilustrasi AI</label>
          <button type="button" className="btn sm" onClick={upload} disabled={busy}>Unggah</button>
        </div>
        <div className="picker-search">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); load(1, q); } }} placeholder="Cari teks alt…" aria-label="Cari media" />
          <button type="button" className="btn ghost sm" onClick={() => load(1, q)} disabled={busy}>Cari</button>
        </div>
        <p className="muted" aria-live="polite">{msg}</p>
        <ul className="picker-grid">
          {items.map((m) => {
            const sel = chosen.some((c) => c.id === m.id);
            return (
              <li key={m.id}>
                <button type="button" onClick={() => pick(m)} aria-pressed={sel} title={m.alt}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={m.url} alt={m.alt} loading="lazy" />
                  {m.aiGenerated ? <span className="pill ai">AI</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
        {more ? <div className="center"><button type="button" className="btn ghost sm" onClick={() => load(page + 1, q)} disabled={busy}>Muat lagi</button></div> : null}
      </dialog>
    </fieldset>
  );
}
