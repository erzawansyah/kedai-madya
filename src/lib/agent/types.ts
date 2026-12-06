/* Types shared by the assistant API (server) and the chat UI (client). No server imports here. */

export type ToolStatus = "running" | "done" | "error";

export type MsgPart =
  | { type: "text"; text: string }
  | { type: "tool"; id: string; name: string; title: string; status: ToolStatus };

export type Attachment = { id: string; url: string; alt: string };

export type UserContent = { text: string; attachments?: Attachment[] };

export type ChangesetRef = { id: string; url: string };

export type AssistantContent = {
  parts: MsgPart[];
  changeset?: ChangesetRef | null;
  error?: string | null;
  stopped?: boolean;
};

export type ChatMessage =
  | { id: string; role: "user"; content: UserContent; createdAt: number }
  | { id: string; role: "assistant"; content: AssistantContent; costUsd: number | null; createdAt: number };

export type ThreadSummary = { id: string; title: string; updatedAt: number; changesetId: string | null };

/** One line of the NDJSON stream returned by POST /api/agent. */
export type AgentEvent =
  | { type: "thread"; id: string; title: string }
  | { type: "text"; delta: string }
  | { type: "tool"; id: string; name: string; title: string; status: ToolStatus }
  | { type: "changeset"; id: string; url: string }
  | { type: "done"; costUsd: number | null; messageId: string | null; stopped?: boolean }
  | { type: "error"; message: string };

/** Apply one stream event to a list of message parts (same logic on server and client). */
export function applyEvent(parts: MsgPart[], ev: AgentEvent): MsgPart[] {
  if (ev.type === "text") {
    const last = parts[parts.length - 1];
    if (last?.type === "text") return [...parts.slice(0, -1), { type: "text", text: last.text + ev.delta }];
    return [...parts, { type: "text", text: ev.delta.replace(/^\n+/, "") }];
  }
  if (ev.type === "tool") {
    const i = parts.findIndex((p) => p.type === "tool" && p.id === ev.id);
    const part: MsgPart = { type: "tool", id: ev.id, name: ev.name, title: ev.title, status: ev.status };
    if (i === -1) return [...parts, part];
    const prev = parts[i] as Extract<MsgPart, { type: "tool" }>;
    return parts.map((p, j) => (j === i ? { ...part, title: ev.title || prev.title, name: ev.name || prev.name } : p));
  }
  return parts;
}

export const changesetUrl = (id: string) => `/admin/perubahan/${id}`;
