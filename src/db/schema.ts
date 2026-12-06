import { sqliteTable, text, integer, index, uniqueIndex } from "drizzle-orm/sqlite-core";

/* Conventions
 * - ids are text (crypto.randomUUID()) unless a natural key is better.
 * - JSON columns use text({ mode: "json" }) with an explicit $type.
 * - timestamps are integer({ mode: "timestamp_ms" }).
 * - `sort` orders lists ascending.
 * Live content lives in the content tables. Agent / MCP edits never touch them directly:
 * they create rows in `changes` inside a `changeset`, which an admin previews and approves.
 */

const ts = (name: string) => integer(name, { mode: "timestamp_ms" });
const now = () => new Date();

// ---------- people & access ----------
export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  username: text("username").notNull(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["owner", "editor"] }).notNull().default("editor"),
  disabled: integer("disabled", { mode: "boolean" }).notNull().default(false),
  createdAt: ts("created_at").notNull().$defaultFn(now),
}, (t) => [uniqueIndex("users_username").on(t.username)]);

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: ts("expires_at").notNull(),
  createdAt: ts("created_at").notNull().$defaultFn(now),
});

export const loginAttempts = sqliteTable("login_attempts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  key: text("key").notNull(), // username or ip
  at: ts("at").notNull().$defaultFn(now),
  ok: integer("ok", { mode: "boolean" }).notNull(),
}, (t) => [index("login_attempts_key").on(t.key, t.at)]);

/** Personal access tokens and OAuth access tokens for the MCP endpoint. Only a hash is stored. */
export const apiTokens = sqliteTable("api_tokens", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  kind: text("kind", { enum: ["personal", "oauth"] }).notNull().default("personal"),
  clientId: text("client_id"), // oauth client that received it
  prefix: text("prefix").notNull(), // first chars, shown in UI
  tokenHash: text("token_hash").notNull(),
  refreshHash: text("refresh_hash"),
  expiresAt: ts("expires_at"),
  lastUsedAt: ts("last_used_at"),
  revokedAt: ts("revoked_at"),
  createdAt: ts("created_at").notNull().$defaultFn(now),
}, (t) => [uniqueIndex("api_tokens_hash").on(t.tokenHash), index("api_tokens_refresh").on(t.refreshHash)]);

export const oauthClients = sqliteTable("oauth_clients", {
  id: text("id").primaryKey(), // client_id
  name: text("name").notNull(),
  redirectUris: text("redirect_uris", { mode: "json" }).$type<string[]>().notNull(),
  createdAt: ts("created_at").notNull().$defaultFn(now),
});

export const oauthCodes = sqliteTable("oauth_codes", {
  codeHash: text("code_hash").primaryKey(),
  clientId: text("client_id").notNull(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  redirectUri: text("redirect_uri").notNull(),
  codeChallenge: text("code_challenge").notNull(),
  scope: text("scope"),
  resource: text("resource"),
  expiresAt: ts("expires_at").notNull(),
});

// ---------- site settings ----------
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value", { mode: "json" }).$type<unknown>().notNull(),
  updatedAt: ts("updated_at").notNull().$defaultFn(now),
});

// ---------- media ----------
export const media = sqliteTable("media", {
  id: text("id").primaryKey(),
  path: text("path").notNull(), // relative to UPLOAD_DIR, served at /media/<path>
  mime: text("mime").notNull(),
  width: integer("width"),
  height: integer("height"),
  alt: text("alt").notNull().default(""),
  aiGenerated: integer("ai_generated", { mode: "boolean" }).notNull().default(false),
  credit: text("credit"),
  createdAt: ts("created_at").notNull().$defaultFn(now),
});

// ---------- content ----------
export const menuCategories = sqliteTable("menu_categories", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  sort: integer("sort").notNull().default(0),
});

export const menuItems = sqliteTable("menu_items", {
  id: text("id").primaryKey(),
  categoryId: text("category_id").notNull().references(() => menuCategories.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  price: integer("price").notNull(), // rupiah
  tag: text("tag"),
  description: text("description"),
  available: integer("available", { mode: "boolean" }).notNull().default(true),
  sort: integer("sort").notNull().default(0),
});

export type Spec = { label: string; value: string };
export const products = sqliteTable("products", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  short: text("short").notNull(),
  weight: text("weight").notNull(),
  roast: text("roast").notNull(),
  badge: text("badge").notNull(),
  price: integer("price").notNull(),
  shopeeUrl: text("shopee_url"),
  lead: text("lead").notNull(),
  notes: text("notes", { mode: "json" }).$type<string[]>().notNull().default([]),
  fit: text("fit", { mode: "json" }).$type<string[]>().notNull().default([]),
  specs: text("specs", { mode: "json" }).$type<Spec[]>().notNull().default([]),
  imageIds: text("image_ids", { mode: "json" }).$type<string[]>().notNull().default([]), // media ids, first = main
  published: integer("published", { mode: "boolean" }).notNull().default(true),
  sort: integer("sort").notNull().default(0),
}, (t) => [uniqueIndex("products_slug").on(t.slug)]);

export const posts = sqliteTable("posts", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull(),
  title: text("title").notNull(),
  excerpt: text("excerpt").notNull(),
  body: text("body").notNull(), // markdown
  dateLabel: text("date_label").notNull(), // shown as-is, e.g. "21 September 2026" or "September 2026"
  publishedAt: ts("published_at"), // for ordering; null = unknown
  coverId: text("cover_id"), // media id (may be an AI illustration -> media.aiGenerated)
  headerPhotoId: text("header_photo_id"), // real photo used in the article header
  source: text("source"),
  published: integer("published", { mode: "boolean" }).notNull().default(true),
  featured: integer("featured", { mode: "boolean" }).notNull().default(false),
}, (t) => [uniqueIndex("posts_slug").on(t.slug)]);

export const events = sqliteTable("events", {
  id: text("id").primaryKey(),
  dateLabel: text("date_label").notNull(),
  startsAt: ts("starts_at"),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  posterId: text("poster_id"),
  published: integer("published", { mode: "boolean" }).notNull().default(true),
});

export const galleryItems = sqliteTable("gallery_items", {
  id: text("id").primaryKey(),
  mediaId: text("media_id").notNull(),
  caption: text("caption").notNull(), // also the alt text
  sort: integer("sort").notNull().default(0),
});

export const reviews = sqliteTable("reviews", {
  id: text("id").primaryKey(),
  author: text("author").notNull(),
  rating: integer("rating").notNull(),
  text: text("text").notNull(),
  dateLabel: text("date_label").notNull().default(""),
  source: text("source").notNull().default("Ulasan Google"),
  sort: integer("sort").notNull().default(0),
});

export type BookMeta = { key: string; label: string; value: string };
export const books = sqliteTable("books", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  authors: text("authors", { mode: "json" }).$type<string[]>().notNull().default([]),
  translators: text("translators", { mode: "json" }).$type<string[]>().notNull().default([]),
  publisher: text("publisher"),
  year: integer("year"),
  language: text("language"),
  pages: integer("pages"),
  genres: text("genres", { mode: "json" }).$type<string[]>().notNull().default([]),
  categories: text("categories", { mode: "json" }).$type<string[]>().notNull().default([]),
  synopsis: text("synopsis"),
  isbn: text("isbn"),
  coverId: text("cover_id"), // media id
  spineColor: text("spine_color"), // hex, used on the 3D shelf and spine view
  meta: text("meta", { mode: "json" }).$type<BookMeta[]>().notNull().default([]),
  onShelf: integer("on_shelf", { mode: "boolean" }).notNull().default(true),
  sourceId: text("source_id"), // id in the old Supabase catalogue (daftar_buku_madya)
  createdAt: ts("created_at").notNull().$defaultFn(now),
}, (t) => [index("books_title").on(t.title), uniqueIndex("books_source").on(t.sourceId)]);

// ---------- drafts: changesets ----------
export const changesets = sqliteTable("changesets", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  summary: text("summary").notNull().default(""),
  source: text("source", { enum: ["agent", "mcp", "admin"] }).notNull(),
  client: text("client"), // e.g. "Gemini CLI", "Claude", "ChatGPT", "Asisten dashboard"
  createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
  status: text("status", { enum: ["open", "approved", "discarded"] }).notNull().default("open"),
  createdAt: ts("created_at").notNull().$defaultFn(now),
  decidedAt: ts("decided_at"),
  decidedBy: text("decided_by").references(() => users.id, { onDelete: "set null" }),
}, (t) => [index("changesets_status").on(t.status)]);

export const changes = sqliteTable("changes", {
  id: text("id").primaryKey(),
  changesetId: text("changeset_id").notNull().references(() => changesets.id, { onDelete: "cascade" }),
  entity: text("entity").notNull(), // key of CONTENT registry
  entityId: text("entity_id").notNull(), // for creates: the id the new row will get
  op: text("op", { enum: ["create", "update", "delete"] }).notNull(),
  data: text("data", { mode: "json" }).$type<Record<string, unknown>>().notNull().default({}),
  createdAt: ts("created_at").notNull().$defaultFn(now),
}, (t) => [index("changes_set").on(t.changesetId)]);

/** Snapshot before every write to live content (direct admin edits and approved changesets). */
export const revisions = sqliteTable("revisions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  entity: text("entity").notNull(),
  entityId: text("entity_id").notNull(),
  op: text("op").notNull(),
  before: text("before", { mode: "json" }).$type<Record<string, unknown> | null>(),
  after: text("after", { mode: "json" }).$type<Record<string, unknown> | null>(),
  userId: text("user_id"),
  changesetId: text("changeset_id"),
  at: ts("at").notNull().$defaultFn(now),
}, (t) => [index("revisions_entity").on(t.entity, t.entityId)]);

// ---------- dashboard assistant ----------
export const agentThreads = sqliteTable("agent_threads", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull().default("Percakapan baru"),
  sdkSessionId: text("sdk_session_id"),
  changesetId: text("changeset_id"),
  createdAt: ts("created_at").notNull().$defaultFn(now),
  updatedAt: ts("updated_at").notNull().$defaultFn(now),
});

export const agentMessages = sqliteTable("agent_messages", {
  id: text("id").primaryKey(),
  threadId: text("thread_id").notNull().references(() => agentThreads.id, { onDelete: "cascade" }),
  role: text("role", { enum: ["user", "assistant", "tool"] }).notNull(),
  content: text("content", { mode: "json" }).$type<unknown>().notNull(),
  costUsd: text("cost_usd"),
  createdAt: ts("created_at").notNull().$defaultFn(now),
}, (t) => [index("agent_messages_thread").on(t.threadId, t.createdAt)]);
