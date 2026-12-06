import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import type { AssistantContent, ChatMessage, ThreadSummary, UserContent } from "./types";

/* Persistence for the dashboard assistant: one thread per conversation, owned by one user. */

export type ThreadRow = typeof s.agentThreads.$inferSelect;

export async function listThreads(userId: string, limit = 50): Promise<ThreadSummary[]> {
  const rows = await db.select().from(s.agentThreads).where(eq(s.agentThreads.userId, userId)).orderBy(desc(s.agentThreads.updatedAt)).limit(limit);
  return rows.map((t) => ({ id: t.id, title: t.title, updatedAt: +t.updatedAt, changesetId: t.changesetId }));
}

/** A thread only if it belongs to the user. */
export async function getThread(id: string, userId: string): Promise<ThreadRow | null> {
  const r = await db.select().from(s.agentThreads).where(and(eq(s.agentThreads.id, id), eq(s.agentThreads.userId, userId))).limit(1);
  return r[0] ?? null;
}

export async function createThread(userId: string, title: string): Promise<ThreadRow> {
  const row = { id: crypto.randomUUID(), userId, title: title.slice(0, 80) || "Percakapan baru", createdAt: new Date(), updatedAt: new Date(), sdkSessionId: null, changesetId: null };
  await db.insert(s.agentThreads).values(row);
  return row;
}

export async function updateThread(id: string, patch: Partial<Pick<ThreadRow, "title" | "sdkSessionId" | "changesetId">>) {
  await db.update(s.agentThreads).set({ ...patch, updatedAt: new Date() }).where(eq(s.agentThreads.id, id));
}

export async function deleteThread(id: string, userId: string) {
  await db.delete(s.agentThreads).where(and(eq(s.agentThreads.id, id), eq(s.agentThreads.userId, userId)));
}

export async function addMessage(threadId: string, msg: { role: "user"; content: UserContent } | { role: "assistant"; content: AssistantContent; costUsd?: number | null }) {
  const id = crypto.randomUUID();
  const costUsd = msg.role === "assistant" && msg.costUsd != null ? String(msg.costUsd) : null;
  await db.insert(s.agentMessages).values({ id, threadId, role: msg.role, content: msg.content, costUsd, createdAt: new Date() });
  return id;
}

export async function listMessages(threadId: string): Promise<ChatMessage[]> {
  const rows = await db.select().from(s.agentMessages).where(eq(s.agentMessages.threadId, threadId)).orderBy(asc(s.agentMessages.createdAt));
  const out: ChatMessage[] = [];
  for (const r of rows) {
    if (r.role === "user") out.push({ id: r.id, role: "user", content: r.content as UserContent, createdAt: +r.createdAt });
    else if (r.role === "assistant") out.push({ id: r.id, role: "assistant", content: r.content as AssistantContent, costUsd: r.costUsd ? Number(r.costUsd) : null, createdAt: +r.createdAt });
  }
  return out;
}

/** Status of a changeset (to show whether a thread's draft is still waiting). */
export async function changesetStatus(id: string) {
  const r = await db.select({ status: s.changesets.status }).from(s.changesets).where(eq(s.changesets.id, id)).limit(1);
  return r[0]?.status ?? null;
}
