import { z } from "zod";
import { inArray } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { getUser } from "@/lib/auth";
import { mediaUrl } from "@/lib/content/read";
import { agentConfigured } from "@/lib/agent/config";
import { runAgent, type RunImage } from "@/lib/agent/run";
import { addMessage, createThread, getThread, listMessages } from "@/lib/agent/threads";
import { jsonError, NOT_CONFIGURED, sameOrigin, siteOrigin } from "@/lib/agent/http";
import type { AgentEvent, Attachment } from "@/lib/agent/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

const Body = z.object({
  threadId: z.string().uuid().nullish(),
  message: z.string().trim().min(1, "Pesannya masih kosong").max(8000, "Pesan terlalu panjang (maks 8.000 karakter)"),
  mediaIds: z.array(z.string().min(1).max(80)).max(6, "Maksimal 6 foto sekali kirim").optional(),
});

// One run per thread at a time (survives dev hot reloads).
const g = globalThis as unknown as { __madyaAgentRunning?: Set<string> };
const running = (g.__madyaAgentRunning ??= new Set<string>());

const titleFrom = (text: string) => {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > 60 ? t.slice(0, 57).trimEnd() + "…" : t;
};

/** POST { threadId?, message, mediaIds? } -> NDJSON stream, one AgentEvent per line. */
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return jsonError("Sesi kamu sudah habis. Silakan masuk lagi.", 401);
  if (!sameOrigin(req)) return jsonError("Permintaan ditolak.", 403);
  if (!agentConfigured()) return jsonError(NOT_CONFIGURED, 503);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return jsonError("Format permintaan tidak valid.", 400);
  }
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Permintaan tidak valid.", 400);
  const { threadId, message, mediaIds = [] } = parsed.data;

  const existing = threadId ? await getThread(threadId, user.id) : null;
  if (threadId && !existing) return jsonError("Percakapan tidak ditemukan.", 404);
  if (existing && running.has(existing.id)) return jsonError("Asisten masih mengerjakan pesan sebelumnya di percakapan ini.", 409);

  const media = mediaIds.length ? await db.select().from(s.media).where(inArray(s.media.id, mediaIds)) : [];
  const images: RunImage[] = media.map((m) => ({ id: m.id, path: m.path, mime: m.mime, alt: m.alt }));
  const attachments: Attachment[] = media.map((m) => ({ id: m.id, url: mediaUrl(m.path), alt: m.alt }));

  const thread = existing ?? (await createThread(user.id, titleFrom(message)));
  const history = existing ? await listMessages(thread.id) : [];
  await addMessage(thread.id, { role: "user", content: { text: message, attachments } });

  const note = attachments.map((a) => `(Foto terlampir: media id ${a.id}${a.alt ? `, alt "${a.alt}"` : ""})`).join("\n");
  const text = note ? `${message}\n\n${note}` : message;

  const abort = new AbortController();
  const onClientGone = () => abort.abort();
  req.signal.addEventListener("abort", onClientGone, { once: true });
  const enc = new TextEncoder();
  running.add(thread.id);

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      const send = (ev: AgentEvent) => {
        if (!open) return;
        try {
          controller.enqueue(enc.encode(JSON.stringify(ev) + "\n"));
        } catch {
          open = false;
        }
      };
      try {
        if (!existing) send({ type: "thread", id: thread.id, title: thread.title });
        for await (const ev of runAgent({ user, thread, text, images, history, baseUrl: siteOrigin(req), signal: abort.signal })) send(ev);
      } catch (e) {
        console.error("[agent] stream failed:", e instanceof Error ? e.message : e);
        send({ type: "error", message: "Asisten berhenti karena kesalahan di server." });
        send({ type: "done", costUsd: null, messageId: null });
      } finally {
        running.delete(thread.id);
        req.signal.removeEventListener("abort", onClientGone);
        if (open) {
          try {
            controller.close();
          } catch {
            // already closed by the client
          }
        }
      }
    },
    cancel() {
      abort.abort();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" },
  });
}
