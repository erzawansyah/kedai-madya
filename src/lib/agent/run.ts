import "server-only";
import os from "node:os";
import path from "node:path";
import { mkdirSync } from "node:fs";
import { and, eq } from "drizzle-orm";
import { query, tool, createSdkMcpServer, type SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";
import { db, schema as s } from "@/db";
import type { SessionUser } from "@/lib/auth";
import { CONTENT_TOOLS, runContentTool, type ToolContext } from "@/lib/tools/content-tools";
import { openChangeset } from "@/lib/content/changesets";
import { getSettings } from "@/lib/content/read";
import type { Settings } from "@/lib/content/registry";
import { readMedia } from "@/lib/media";
import { agentConfigured, agentMaxBudgetUsd, agentModel } from "./config";
import { changesetStatus, addMessage, updateThread, type ThreadRow } from "./threads";
import { applyEvent, changesetUrl, type AgentEvent, type ChangesetRef, type ChatMessage, type MsgPart } from "./types";

/*
 * Dashboard assistant: runs Claude (Agent SDK) with ONLY the shared content tools, exposed as an
 * in-process MCP server. No built-in tools (no shell, no files, no web). Every write lands in the
 * thread's own changeset, which an admin approves in /admin/perubahan/<id>.
 */

const SERVER = "madya";
const CLIENT = "Asisten dashboard";
const PREFIX = `mcp__${SERVER}__`;
const TOOL_BY_NAME = new Map(CONTENT_TOOLS.map((t) => [t.name, t]));
/** Tools that stage changes and therefore need the thread's changeset. */
const NEEDS_CHANGESET = new Set(["create_content", "update_content", "delete_content", "submit_for_review"]);
/** Vision input is limited to these types and ~5 MB per image by the Messages API. */
const VISION_MIME = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);
const VISION_MAX = 5 * 1024 * 1024;

export { agentConfigured, agentModel };

/**
 * Agent home: AGENT_HOME, or <tmp>/madya-agent. Holds an empty working directory (session
 * transcripts are keyed by cwd, so it must stay stable between turns) and an isolated Claude Code
 * config dir, so the server never picks up a developer's ~/.claude logins, connectors or plugins.
 */
function agentDirs() {
  const base = path.resolve(process.env.AGENT_HOME?.trim() || path.join(os.tmpdir(), "madya-agent"));
  const cwd = path.join(base, "work");
  const config = path.join(base, "claude");
  mkdirSync(cwd, { recursive: true });
  mkdirSync(config, { recursive: true });
  return { cwd, config };
}

/** Environment for the Claude Code subprocess: only what it needs, never app secrets (AUTH_SECRET, admin password, DB url). */
function childEnv(configDir: string): Record<string, string | undefined> {
  const keep = /^(PATH|PATHEXT|HOME|USERPROFILE|APPDATA|LOCALAPPDATA|TEMP|TMP|TMPDIR|SYSTEMROOT|SYSTEMDRIVE|WINDIR|COMSPEC|PROGRAMDATA|PROGRAMFILES|LANG|LC_ALL|TZ|HTTPS?_PROXY|NO_PROXY|NODE_EXTRA_CA_CERTS|SSL_CERT_FILE|XDG_CONFIG_HOME|XDG_DATA_HOME|XDG_CACHE_HOME|ANTHROPIC_[A-Z0-9_]+|CLAUDE_[A-Z0-9_]+)$/i;
  const env: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(process.env)) if (keep.test(k)) env[k] = v;
  env.CLAUDE_CONFIG_DIR = configDir;
  env.CLAUDE_AGENT_SDK_CLIENT_APP = "kedai-madya-dashboard/1.0";
  return env;
}

function systemPrompt(st: Settings, user: SessionUser) {
  const today = new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeZone: st.hours.timezone || "Asia/Jakarta" }).format(new Date());
  return `Kamu asisten dashboard ${st.site.name}, kedai kopi komunitas di ${st.site.district}. Kamu membantu pengelola kedai mengurus konten situs: menu, produk kopi, rak buku, artikel blog, agenda, galeri, dan ulasan.

Tentang kedai (data resmi, jangan diubah atau ditambah-tambah):
- Nama: ${st.site.name}. Tagline: ${st.site.tagline}
- Alamat: ${st.site.address}
- Jam buka: ${st.hours.days}, ${st.hours.open}–${st.hours.close}${st.hours.note ? ` (${st.hours.note})` : ""}
- Instagram: @${st.site.instagram}. WhatsApp: ${st.site.whatsapp}
Hari ini: ${today}. Kamu sedang membantu ${user.name} (${user.role === "owner" ? "pemilik" : "editor"}).

Aturan kerja:
1. Semua perubahan lewat tool tersimpan sebagai DRAF di satu changeset untuk percakapan ini. Tidak ada yang tayang sebelum admin meninjau dan menyetujuinya. Jangan pernah bilang perubahan sudah tayang atau sudah live.
2. Sebelum membuat atau mengubah konten, panggil describe_content untuk jenis konten itu supaya kolom dan aturannya benar.
3. Untuk mengubah atau menghapus data yang sudah ada, cari dulu id-nya (list_content, search_books, get_content). Jangan menebak id.
4. Kalau permintaannya ambigu (misalnya ada dua menu yang mirip, atau angkanya tidak jelas), tanya dulu dengan singkat sebelum membuat draf.
5. Jangan mengarang fakta. Harga, jam, ulasan, testimoni, penulis, penerbit, tahun terbit, jumlah halaman, sinopsis: pakai hanya yang disebut pengguna atau yang sudah ada di data. Kolom opsional yang datanya tidak kamu ketahui dikosongkan; kolom wajib yang tidak kamu ketahui ditanyakan.
6. Harga dalam rupiah, bilangan bulat: "14 ribu" = 14000, "Rp7.500" = 7500.
7. Ulasan adalah ulasan Google asli. Jangan membuat ulasan baru kecuali pengguna menyalin ulasan asli lengkap dengan nama penulisnya.
8. Foto yang dilampirkan pengguna sudah tersimpan di pustaka media; pakai media id-nya untuk kolom gambar (coverId, imageIds, mediaId, posterId, headerPhotoId). Tulis caption/alt dalam bahasa Indonesia yang menggambarkan isi foto apa adanya.
9. Gambar buatan AI harus ditandai aiGenerated dan alt-nya diawali "Ilustrasi: ".
10. Artikel blog: body dalam markdown, gaya santai dan sopan seperti obrolan di kedai, kalimat pendek, tanpa klise atau kata-kata promosi berlebihan. Kalau diminta menulis dari caption Instagram, pertahankan faktanya dan jangan menambah kejadian yang tidak ada. Slug huruf kecil dengan tanda hubung.
11. Info kedai (alamat, jam buka, kontak) dan akun pengguna tidak bisa kamu ubah; arahkan pengguna ke menu "Info kedai" di dashboard.
12. Setelah semua draf selesai, panggil submit_for_review dengan judul yang jelas (contoh: "Harga Es Kopi Susu jadi Rp14.000") dan ringkasan singkat.

Gaya jawaban: bahasa Indonesia, singkat, ramah, tidak bertele-tele. Jangan tampilkan JSON atau id panjang kecuali diminta. Setelah membuat draf, sebutkan apa saja yang berubah lalu minta pengguna meninjau lewat tombol "Tinjau & setujui".`;
}

type ImageBlock = { type: "image"; source: { type: "base64"; media_type: "image/jpeg" | "image/png" | "image/gif" | "image/webp"; data: string } };
export type RunImage = { id: string; path: string; mime: string; alt: string };

async function loadImages(images: RunImage[]): Promise<ImageBlock[]> {
  const out: ImageBlock[] = [];
  for (const img of images) {
    if (!VISION_MIME.has(img.mime)) continue;
    try {
      const buf = await readMedia(img.path);
      if (buf.byteLength > VISION_MAX) continue;
      out.push({ type: "image", source: { type: "base64", media_type: img.mime as ImageBlock["source"]["media_type"], data: buf.toString("base64") } });
    } catch {
      // the media id is still in the text; the model just won't see the picture
    }
  }
  return out;
}

async function* singleMessage(text: string, images: ImageBlock[]): AsyncIterable<SDKUserMessage> {
  yield { type: "user", parent_tool_use_id: null, message: { role: "user", content: [...images, { type: "text", text }] } } as SDKUserMessage;
}

/** Used when the stored SDK session can't be resumed (e.g. the container was recreated). */
function withHistory(text: string, history: ChatMessage[]) {
  const lines = history.slice(-12).map((m) => {
    if (m.role === "user") return `Pengguna: ${m.content.text}`;
    const t = m.content.parts.filter((p) => p.type === "text").map((p) => (p as { text: string }).text).join("\n");
    return `Asisten: ${t || "(menjalankan tool)"}`;
  });
  if (!lines.length) return text;
  return `Catatan: ini lanjutan percakapan sebelumnya. Ringkasannya:\n${lines.join("\n").slice(-6000)}\n\nPesan baru dari pengguna:\n${text}`;
}

function friendlyError(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  if (/api[_ ]?key|401|authentication|unauthori[sz]ed/i.test(msg)) return "API key Anthropic ditolak. Cek nilai ANTHROPIC_API_KEY di server.";
  if (/ENOENT|spawn|executable/i.test(msg)) return "Program Claude Code untuk asisten tidak ditemukan di server. Pastikan paket @anthropic-ai/claude-agent-sdk terpasang lengkap (termasuk binary untuk platform server).";
  return `Asisten gagal jalan: ${msg.slice(0, 240)}`;
}

const RESULT_ERRORS: Record<string, string> = {
  error_max_turns: "Langkahnya kebanyakan, asisten berhenti di tengah jalan. Coba pecah permintaannya jadi lebih kecil.",
  error_max_budget_usd: "Batas biaya untuk satu permintaan sudah tercapai (AGENT_MAX_BUDGET_USD). Coba permintaan yang lebih ringkas.",
  error_during_execution: "Ada kendala saat asisten bekerja.",
};

const ASSISTANT_ERRORS: Partial<Record<string, string>> = {
  authentication_failed: "API key Anthropic ditolak. Cek nilai ANTHROPIC_API_KEY di server.",
  billing_error: "Saldo atau tagihan akun Anthropic bermasalah. Cek di console.anthropic.com.",
  rate_limit: "Terlalu banyak permintaan ke Claude. Tunggu sebentar lalu coba lagi.",
  overloaded: "Server Claude sedang sibuk. Coba lagi sebentar lagi.",
  model_not_found: "Model di AGENT_MODEL tidak dikenal. Kosongkan atau isi dengan model yang tersedia.",
};

export type RunParams = {
  user: SessionUser;
  thread: ThreadRow;
  text: string;
  images: RunImage[];
  /** Earlier messages of the thread (without the current one), for the no-resume fallback. */
  history: ChatMessage[];
  baseUrl: string;
  signal: AbortSignal;
};

/**
 * Run one assistant turn. Yields stream events; persists the assistant message (also when stopped
 * or failed) and the SDK session id / changeset id on the thread.
 */
export async function* runAgent(p: RunParams): AsyncGenerator<AgentEvent> {
  const abort = new AbortController();
  const onAbort = () => abort.abort();
  if (p.signal.aborted) abort.abort();
  else p.signal.addEventListener("abort", onAbort, { once: true });

  // Pin one changeset per thread; drop the pin once that changeset was approved or discarded.
  let pinned = p.thread.changesetId;
  if (pinned && (await changesetStatus(pinned)) !== "open") {
    pinned = null;
    await updateThread(p.thread.id, { changesetId: null });
  }
  const ctx: ToolContext = { userId: p.user.id, userName: p.user.name, source: "agent", client: CLIENT, baseUrl: p.baseUrl, changesetId: pinned };

  let parts: MsgPart[] = [];
  let changeset: ChangesetRef | null = null;
  let cost: number | null = null;
  let error: string | null = null;
  let stopped = false;
  const emit = (ev: AgentEvent) => {
    parts = applyEvent(parts, ev);
    return ev;
  };

  const server = createSdkMcpServer({
    name: SERVER,
    version: "1.0.0",
    tools: CONTENT_TOOLS.map((t) =>
      tool(t.name, t.description, t.shape, async (args) => {
        const text = (v: string, isError = false) => ({ content: [{ type: "text" as const, text: v }], isError });
        if (t.name === "review_pending_changes" && !ctx.changesetId) return text("Belum ada draf di percakapan ini.");
        if (t.name === "undo_pending_change") {
          // only changes of this thread's own changeset may be undone
          const id = String((args as { changeId?: unknown }).changeId ?? "");
          const own = ctx.changesetId ? await db.select({ id: s.changes.id }).from(s.changes).where(and(eq(s.changes.id, id), eq(s.changes.changesetId, ctx.changesetId))).limit(1) : [];
          if (!own.length) return text("Draf itu bukan bagian dari percakapan ini.", true);
        }
        if (NEEDS_CHANGESET.has(t.name) && !ctx.changesetId) {
          ctx.changesetId = await openChangeset({ title: `Perubahan dari ${CLIENT}`, source: "agent", client: CLIENT, userId: ctx.userId });
          await updateThread(p.thread.id, { changesetId: ctx.changesetId });
        }
        const r = await runContentTool(t.name, args, ctx);
        return text(r.text, !!r.isError);
      }, { annotations: { readOnlyHint: t.readOnly, title: t.title } }),
    ),
  });

  const settings = await getSettings();
  const dirs = agentDirs();
  const images = await loadImages(p.images);
  const toolNames = new Map<string, string>(); // tool_use id -> short name
  let stderrTail = "";

  try {
    const attempts = p.thread.sdkSessionId ? [true, false] : [false];
    for (const resume of attempts) {
      let produced = false;
      try {
        const prompt = resume ? p.text : withHistory(p.text, p.history);
        const q = query({
          prompt: images.length ? singleMessage(prompt, images) : prompt,
          options: {
            model: agentModel(),
            systemPrompt: systemPrompt(settings, p.user),
            tools: [],
            mcpServers: { [SERVER]: server },
            allowedTools: CONTENT_TOOLS.map((t) => PREFIX + t.name),
            permissionMode: "dontAsk",
            settingSources: [],
            cwd: dirs.cwd,
            maxTurns: 30,
            maxBudgetUsd: agentMaxBudgetUsd(),
            includePartialMessages: true,
            resume: resume ? p.thread.sdkSessionId ?? undefined : undefined,
            abortController: abort,
            env: childEnv(dirs.config),
            stderr: (d) => { stderrTail = (stderrTail + d).slice(-2000); },
          },
        });

        for await (const m of q) {
          if (m.type === "system" && m.subtype === "init") {
            if (m.session_id && m.session_id !== p.thread.sdkSessionId) {
              p.thread.sdkSessionId = m.session_id;
              await updateThread(p.thread.id, { sdkSessionId: m.session_id });
            }
          } else if (m.type === "stream_event") {
            if (m.parent_tool_use_id) continue;
            const ev = m.event;
            if (ev.type === "content_block_start" && ev.content_block.type === "text") {
              const last = parts[parts.length - 1];
              if (last?.type === "text" && last.text.trim()) yield emit({ type: "text", delta: "\n\n" });
            } else if (ev.type === "content_block_delta" && ev.delta.type === "text_delta" && ev.delta.text) {
              produced = true;
              yield emit({ type: "text", delta: ev.delta.text });
            }
          } else if (m.type === "assistant") {
            if (m.parent_tool_use_id) continue;
            if (m.error && ASSISTANT_ERRORS[m.error]) error = ASSISTANT_ERRORS[m.error] ?? null;
            for (const b of m.message.content) {
              if (b.type !== "tool_use") continue;
              produced = true;
              const name = b.name.startsWith(PREFIX) ? b.name.slice(PREFIX.length) : b.name;
              toolNames.set(b.id, name);
              yield emit({ type: "tool", id: b.id, name, title: TOOL_BY_NAME.get(name)?.title ?? name, status: "running" });
            }
          } else if (m.type === "user") {
            const content = m.message.content;
            if (!Array.isArray(content)) continue;
            for (const b of content) {
              if (typeof b !== "object" || !b || b.type !== "tool_result") continue;
              const name = toolNames.get(b.tool_use_id) ?? "";
              const failed = !!b.is_error;
              yield emit({ type: "tool", id: b.tool_use_id, name, title: TOOL_BY_NAME.get(name)?.title ?? name, status: failed ? "error" : "done" });
              if (!failed && NEEDS_CHANGESET.has(name) && ctx.changesetId && (changeset as ChangesetRef | null)?.id !== ctx.changesetId) {
                changeset = { id: ctx.changesetId, url: changesetUrl(ctx.changesetId) };
                yield { type: "changeset", ...changeset };
              }
            }
          } else if (m.type === "result") {
            cost = typeof m.total_cost_usd === "number" ? m.total_cost_usd : null;
            if (m.session_id && m.session_id !== p.thread.sdkSessionId) {
              p.thread.sdkSessionId = m.session_id;
              await updateThread(p.thread.id, { sdkSessionId: m.session_id });
            }
            if (m.subtype !== "success") {
              error = RESULT_ERRORS[m.subtype] ?? "Asisten berhenti karena ada kendala.";
              if (m.subtype === "error_during_execution" && m.errors?.length) error += ` (${m.errors[0].slice(0, 200)})`;
            } else if (m.is_error) {
              error = error ?? `Asisten gagal: ${m.result.slice(0, 240)}`;
            }
            break; // an error result would make the iterator throw on the next step
          }
        }
        break;
      } catch (e) {
        if (abort.signal.aborted) {
          stopped = true;
          break;
        }
        if (resume && !produced) {
          // stale or missing session transcript: start a fresh session with a short history
          p.thread.sdkSessionId = null;
          await updateThread(p.thread.id, { sdkSessionId: null });
          continue;
        }
        throw e;
      }
    }
    if (abort.signal.aborted) stopped = true;
  } catch (e) {
    console.error("[agent] run failed:", e instanceof Error ? e.message : e, stderrTail ? `\n[agent] stderr: ${stderrTail}` : "");
    error = friendlyError(e);
  } finally {
    p.signal.removeEventListener("abort", onAbort);
  }

  if (error) yield { type: "error", message: error };
  // tools still marked running when the turn ended (stopped / failed) are shown as not finished
  parts = parts.map((x) => (x.type === "tool" && x.status === "running" ? { ...x, status: "error" } : x));
  let messageId: string | null = null;
  if (parts.length || error || stopped) {
    messageId = await addMessage(p.thread.id, { role: "assistant", content: { parts, changeset, error, stopped }, costUsd: cost });
  }
  await updateThread(p.thread.id, {});
  yield { type: "done", costUsd: cost, messageId, stopped };
}
