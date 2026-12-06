"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, ClipboardCheck, ImagePlus, Loader2, MessageSquarePlus, PanelLeft, Send, Square, Trash2, X } from "lucide-react";
import { applyEvent, type AgentEvent, type AssistantContent, type Attachment, type ChangesetRef, type ChatMessage, type MsgPart, type ThreadSummary } from "@/lib/agent/types";
import { Markdown } from "./Markdown";
import { deleteThreadAction } from "./actions";
import css from "./asisten.module.css";

const EXAMPLES = [
  { label: "Ubah harga menu", text: "Naikkan harga es kopi susu jadi 14 ribu" },
  { label: "Tambah buku", text: "Tambah buku Laut Bercerita karya Leila S. Chudori ke rak" },
  { label: "Artikel dari caption IG", text: "Tulis artikel blog dari caption IG ini:\n\n" },
  { label: "Cek menu", text: "Menu apa saja yang harganya di bawah 10 ribu?" },
];
const ACCEPT = "image/jpeg,image/png,image/webp,image/gif,image/avif";
const MAX_FILES = 6;

type Pending = { file: File; url: string };

export function AssistantChat(props: {
  configured: boolean;
  initialThreads: ThreadSummary[];
  initialThreadId: string | null;
  initialMessages: ChatMessage[];
  initialPending: ChangesetRef | null;
}) {
  const router = useRouter();
  const [threads, setThreads] = useState(props.initialThreads);
  const [threadId, setThreadId] = useState(props.initialThreadId);
  const [messages, setMessages] = useState(props.initialMessages);
  const [pendingCs, setPendingCs] = useState(props.initialPending);
  const [input, setInput] = useState("");
  const [files, setFiles] = useState<Pending[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [status, setStatus] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const filesRef = useRef(files);
  filesRef.current = files;

  // free preview URLs when leaving the page
  useEffect(() => () => filesRef.current.forEach((f) => URL.revokeObjectURL(f.url)), []);

  // keep the newest message in view while the reply streams, unless the user scrolled up
  useEffect(() => {
    const el = endRef.current;
    if (!el) return;
    const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 240;
    if (nearBottom || !busy) el.scrollIntoView({ block: "end" });
  }, [messages, busy]);

  // grow the textarea with its content
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 240) + "px";
  }, [input]);

  const disabled = !props.configured;

  function addFiles(list: FileList | null) {
    if (!list) return;
    const picked = Array.from(list).filter((f) => ACCEPT.split(",").includes(f.type));
    if (picked.length < list.length) setNotice("Sebagian file dilewati: hanya foto JPG, PNG, WebP, GIF, atau AVIF.");
    setFiles((cur) => [...cur, ...picked.map((file) => ({ file, url: URL.createObjectURL(file) }))].slice(0, MAX_FILES));
  }

  function removeFile(i: number) {
    setFiles((cur) => {
      URL.revokeObjectURL(cur[i].url);
      return cur.filter((_, j) => j !== i);
    });
  }

  function newThread() {
    if (busy) return;
    setThreadId(null);
    setMessages([]);
    setPendingCs(null);
    setNotice(null);
    setListOpen(false);
    router.push("/admin/asisten");
    inputRef.current?.focus();
  }

  async function removeThread(t: ThreadSummary) {
    if (busy) return;
    if (!window.confirm(`Hapus percakapan "${t.title}"? Draf yang sudah dibuat tetap ada di halaman Perlu disetujui.`)) return;
    const r = await deleteThreadAction(t.id);
    if (!r.ok) return setNotice("Percakapan gagal dihapus.");
    setThreads((cur) => cur.filter((x) => x.id !== t.id));
    if (t.id === threadId) newThread();
  }

  async function upload(list: Pending[]): Promise<Attachment[]> {
    const fd = new FormData();
    for (const p of list) fd.append("file", p.file);
    const res = await fetch("/api/agent/upload", { method: "POST", body: fd });
    const j = (await res.json().catch(() => null)) as { media?: Attachment[]; error?: string } | null;
    if (!res.ok || !j?.media) throw new Error(j?.error ?? "Foto gagal diunggah.");
    return j.media;
  }

  async function send(e?: FormEvent) {
    e?.preventDefault();
    const text = input.trim();
    if (!text || busy || disabled) return;
    setBusy(true);
    setNotice(null);
    setStatus("Asisten sedang bekerja…");

    let attachments: Attachment[] = [];
    if (files.length) {
      try {
        attachments = await upload(files);
      } catch (err) {
        setNotice((err as Error).message);
        setBusy(false);
        setStatus("");
        return;
      }
      files.forEach((f) => URL.revokeObjectURL(f.url));
      setFiles([]);
    }

    const now = Date.now();
    const liveId = `live-${now}`;
    setMessages((m) => [
      ...m,
      { id: `local-${now}`, role: "user", content: { text, attachments }, createdAt: now },
      { id: liveId, role: "assistant", content: { parts: [] }, costUsd: null, createdAt: now },
    ]);
    setInput("");

    const patch = (fn: (c: AssistantContent) => AssistantContent, cost?: number | null) =>
      setMessages((ms) => ms.map((m) => (m.id === liveId && m.role === "assistant" ? { ...m, content: fn(m.content), costUsd: cost !== undefined ? cost : m.costUsd } : m)));

    const handle = (ev: AgentEvent) => {
      switch (ev.type) {
        case "thread":
          setThreadId(ev.id);
          setThreads((cur) => [{ id: ev.id, title: ev.title, updatedAt: Date.now(), changesetId: null }, ...cur.filter((t) => t.id !== ev.id)]);
          window.history.replaceState(null, "", `/admin/asisten?t=${ev.id}`);
          break;
        case "text":
        case "tool":
          patch((c) => ({ ...c, parts: applyEvent(c.parts, ev) }));
          break;
        case "changeset":
          patch((c) => ({ ...c, changeset: { id: ev.id, url: ev.url } }));
          setPendingCs({ id: ev.id, url: ev.url });
          break;
        case "error":
          patch((c) => ({ ...c, error: ev.message }));
          break;
        case "done":
          patch((c) => ({ ...c, stopped: ev.stopped }), ev.costUsd);
          break;
      }
    };

    const ac = new AbortController();
    abortRef.current = ac;
    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ threadId, message: text, mediaIds: attachments.map((a) => a.id) }),
        signal: ac.signal,
      });
      if (!res.ok || !res.body) {
        const j = (await res.json().catch(() => null)) as { error?: string } | null;
        patch((c) => ({ ...c, error: j?.error ?? `Asisten tidak bisa dihubungi (HTTP ${res.status}).` }));
        return;
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line) continue;
          try {
            handle(JSON.parse(line) as AgentEvent);
          } catch {
            // ignore a malformed line
          }
        }
      }
    } catch {
      if (ac.signal.aborted) patch((c) => ({ ...c, stopped: true, parts: c.parts.map(endRunning) }));
      else patch((c) => ({ ...c, error: "Koneksi ke server terputus. Coba kirim lagi.", parts: c.parts.map(endRunning) }));
    } finally {
      abortRef.current = null;
      setBusy(false);
      setStatus("Asisten selesai.");
      inputRef.current?.focus();
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send();
    }
  }

  function pickExample(text: string) {
    setInput(text);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(text.length, text.length);
    });
  }

  return (
    <div className={css.wrap}>
      <aside className={css.side} aria-label="Daftar percakapan">
        <div className={css.sideHead}>
          <button type="button" className={`btn ghost sm ${css.toggle}`} aria-expanded={listOpen} aria-controls="asisten-threads" onClick={() => setListOpen((v) => !v)}>
            <PanelLeft size={16} aria-hidden /> Percakapan ({threads.length})
          </button>
          <button type="button" className="btn accent sm" onClick={newThread} disabled={busy}>
            <MessageSquarePlus size={16} aria-hidden /> Percakapan baru
          </button>
        </div>
        <ul id="asisten-threads" className={`${css.threads} ${listOpen ? css.open : ""}`}>
          {threads.length === 0 ? <li className={`muted ${css.noThreads}`}>Belum ada percakapan.</li> : null}
          {threads.map((t) => (
            <li key={t.id} className={css.thread}>
              <Link href={`/admin/asisten?t=${t.id}`} aria-current={t.id === threadId ? "page" : undefined} onClick={() => setListOpen(false)}>
                {t.title}
              </Link>
              <button type="button" className={css.iconBtn} onClick={() => removeThread(t)} disabled={busy} aria-label={`Hapus percakapan ${t.title}`}>
                <Trash2 size={15} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className={css.chat} aria-label="Obrolan dengan asisten">
        {pendingCs ? (
          <div className={css.pendingBar}>
            <ClipboardCheck size={18} aria-hidden />
            <span>Percakapan ini punya draf yang belum disetujui.</span>
            <Link className="btn" href={pendingCs.url}>Tinjau & setujui</Link>
          </div>
        ) : null}

        <div className={css.log}>
          {messages.length === 0 ? (
            <div className={css.empty}>
              <h2>Mau ubah apa hari ini?</h2>
              <p className="muted">Tulis pakai bahasa sehari-hari. Asisten akan cek data yang ada, bikin draf, lalu kamu tinggal tinjau dan setujui.</p>
              <div className={css.examples}>
                {EXAMPLES.map((x) => (
                  <button key={x.label} type="button" className={css.example} onClick={() => pickExample(x.text)} disabled={disabled}>
                    <b>{x.label}</b>
                    <span>{x.text.trim()}</span>
                  </button>
                ))}
              </div>
              <p className={`muted ${css.small}`}>
                Lebih suka Gemini, ChatGPT, atau Claude milikmu sendiri? Sambungkan lewat <Link href="/admin/agent">Hubungkan ke agent</Link>.
              </p>
            </div>
          ) : null}

          {messages.map((m) => (m.role === "user" ? <UserBubble key={m.id} text={m.content.text} attachments={m.content.attachments ?? []} /> : <AssistantBubble key={m.id} content={m.content} costUsd={m.costUsd} live={busy && m.id.startsWith("live-")} />))}
          <div ref={endRef} />
        </div>

        <p className={css.srOnly} role="status" aria-live="polite">{status}</p>
        {notice ? <div className="notice bad" role="alert">{notice}</div> : null}

        <form className={css.composer} onSubmit={send}>
          {files.length ? (
            <ul className={css.previews} aria-label="Foto yang akan dikirim">
              {files.map((f, i) => (
                <li key={f.url}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={f.url} alt={`Foto ${i + 1}: ${f.file.name}`} />
                  <button type="button" className={css.removeFile} onClick={() => removeFile(i)} aria-label={`Batal lampirkan ${f.file.name}`}>
                    <X size={14} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <div className={css.inputRow}>
            <label className={`${css.iconBtn} ${css.attach} ${disabled || busy || files.length >= MAX_FILES ? css.off : ""}`} title="Lampirkan foto">
              <ImagePlus size={20} aria-hidden />
              <span className={css.srOnly}>Lampirkan foto</span>
              <input
                type="file"
                accept={ACCEPT}
                multiple
                className={css.srOnly}
                disabled={disabled || busy || files.length >= MAX_FILES}
                onChange={(e) => {
                  addFiles(e.currentTarget.files);
                  e.currentTarget.value = "";
                }}
              />
            </label>
            <label htmlFor="asisten-input" className={css.srOnly}>Pesan untuk asisten</label>
            <textarea
              id="asisten-input"
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={disabled ? "Asisten belum aktif" : "Tulis permintaan… (Enter kirim, Shift+Enter baris baru)"}
              disabled={disabled}
              maxLength={8000}
            />
            {busy ? (
              <button type="button" className="btn danger" onClick={() => abortRef.current?.abort()}>
                <Square size={14} aria-hidden /> Hentikan
              </button>
            ) : (
              <button type="submit" className="btn" disabled={disabled || !input.trim()}>
                <Send size={16} aria-hidden /> Kirim
              </button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}

const endRunning = (p: MsgPart): MsgPart => (p.type === "tool" && p.status === "running" ? { ...p, status: "error" } : p);

function UserBubble({ text, attachments }: { text: string; attachments: Attachment[] }) {
  return (
    <div className={`${css.msg} ${css.user}`}>
      <div className={css.bubble}>
        {attachments.length ? (
          <div className={css.photos}>
            {attachments.map((a) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={a.id} src={a.url} alt={a.alt || "Foto terlampir"} />
            ))}
          </div>
        ) : null}
        <p className={css.userText}>{text}</p>
      </div>
    </div>
  );
}

function AssistantBubble({ content, costUsd, live }: { content: AssistantContent; costUsd: number | null; live: boolean }) {
  const empty = content.parts.length === 0;
  return (
    <div className={`${css.msg} ${css.bot}`}>
      <div className={css.bubble}>
        {empty && live ? (
          <p className={`muted ${css.thinking}`}>
            <Loader2 size={16} className={css.spin} aria-hidden /> Sebentar, lagi dicek…
          </p>
        ) : null}
        {content.parts.map((p, i) =>
          p.type === "text" ? (
            <div key={i} className={css.md}><Markdown text={p.text} /></div>
          ) : (
            <span key={p.id} className={`${css.chip} ${css[p.status]}`}>
              {p.status === "running" ? <Loader2 size={14} className={css.spin} aria-hidden /> : p.status === "done" ? <Check size={14} aria-hidden /> : <AlertCircle size={14} aria-hidden />}
              {p.title}
              <span className={css.srOnly}>{p.status === "running" ? " (berjalan)" : p.status === "done" ? " (selesai)" : " (gagal)"}</span>
            </span>
          ),
        )}
        {content.stopped ? <p className={`muted ${css.small}`}>Dihentikan.</p> : null}
        {content.error ? <div className="notice bad" role="alert">{content.error}</div> : null}
        {content.changeset ? (
          <div className={css.csCard}>
            <div>
              <b>Draf siap ditinjau</b>
              <span className="muted">Belum tayang. Cek pratinjaunya dulu, lalu setujui kalau sudah pas.</span>
            </div>
            <Link className="btn accent" href={content.changeset.url}>Tinjau & setujui</Link>
          </div>
        ) : null}
        {costUsd != null && !live ? <p className={css.cost}>biaya ≈ US${costUsd.toFixed(costUsd < 0.1 ? 3 : 2)}</p> : null}
      </div>
    </div>
  );
}
