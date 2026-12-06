# Kedai Madya web: architecture contract

Read this before changing anything. It is the contract between workstreams.

## Stack
- Next.js **16.5** App Router, React 19, TypeScript. This Next.js differs from older versions:
  read `node_modules/next/dist/docs/` (e.g. `app/getting-started/*`, `app/api-reference/file-conventions/*`)
  before using an API. Notable: `params`/`searchParams`/`cookies()`/`headers()` are async;
  Middleware is now `src/proxy.ts`; global helper types `PageProps<"/route">`, `LayoutProps<"/route">`,
  `RouteContext<"/route">` exist (run `npx next typegen` after adding routes).
- **Cache Components is OFF** (`next.config.ts`). Pages that read the DB must export
  `export const dynamic = "force-dynamic"` (public pages show drafts in preview).
- SQLite via **libSQL + Drizzle** (`src/db/schema.ts`). DB file `DATABASE_URL=file:./data/madya.db`.
  Migrations in `./drizzle` (generate with `npm run db:generate`, applied automatically at server start by
  `src/instrumentation.ts`). Seed: `npm run db:seed` (loads `seed/content.json` + `seed/media/`).
- Media files: `UPLOAD_DIR` (default `./data/uploads`), served by `src/app/media/[...path]/route.ts` at `/media/<path>`.
  Seeded media keep stable ids `seed-<name>` and live at `/media/seed/<file>` (e.g. `/media/seed/logo.png`).
- No Tailwind. Plain CSS. Fonts from `next/font` as CSS vars: `--font-display` (Big Shoulders), `--font-body` (Jost), `--font-hand` (Kalam).
- Language of all UI copy: **Indonesian** (casual-polite, like the current site). Code/comments in English.

## Core modules (owned by core, import them, do not fork them)
| Module | Purpose |
|---|---|
| `@/db` (server-only) / `src/db/client.ts` (scripts) | Drizzle `db`, `schema` |
| `@/lib/content/registry` | `CONTENT` entity registry with zod `input` schemas; `SETTINGS` schemas |
| `@/lib/content/read` | Read API: `getSettings, getMenu, listProducts, getProduct, listPosts, getPost, listEvents, listGallery, listReviews, listBooks, getMediaMap, mediaUrl`. Every list fn takes optional `cs` (changeset id) for preview overlay |
| `@/lib/content/changesets` | Drafts: `ensureOpenChangeset, stageChange, getChangeset, listChangesets, approveChangeset, discardChangeset, removeChange`; direct admin writes: `writeLive(entity, op, userId, data, id)`; `ContentError` |
| `@/lib/auth` | `getUser, requireUser(role?), checkLogin, createSession, destroySession, hashPassword, createApiToken, userFromBearer, sha256, randomToken` |
| `@/lib/preview` | `getPreviewChangeset()` → changeset id to overlay on public pages (only for signed-in admins; cookie `madya_preview`) |
| `@/lib/media` | `saveMedia(buf, {alt, aiGenerated, credit})`, `saveMediaFromUrl`, `readMedia`, `UPLOAD_DIR` |
| `@/lib/tools/content-tools` | `CONTENT_TOOLS` + `runContentTool(name, args, ctx)`: the ONE set of content tools shared by the dashboard assistant and the MCP endpoint. All writes are staged as drafts |
| `@/lib/import-supabase` | `importBooksFromSupabase({ saveCover })` for the old catalogue (table `daftar_buku_madya`) |

## Content rules (product decisions)
- Facts only from real data. Reviews are real Google reviews, labelled "Ulasan Google".
- AI images (`media.aiGenerated = true`) must always show the label **"Ilustrasi AI"** wherever displayed publicly,
  and alt text starts with "Ilustrasi: ".
- Agent and MCP edits are **drafts** (changesets) that an admin previews and approves at `/admin/perubahan/<id>`.
  Direct form edits in the dashboard write live via `writeLive` (with a revision snapshot).
- Settings (`settings` table: site, hours, rating, links) and users are editable only in the dashboard (owner).
- WhatsApp orders: `https://wa.me/<settings.site.whatsapp>?text=...`.

## Routes and ownership (each workstream edits only its own paths)
**Public site** (workstream SITE): `src/app/(site)/**` with its own `layout.tsx` + `site.css`, `src/components/site/**`,
`src/app/llms.txt/route.ts`, `src/app/llms-full.txt/route.ts`, `src/app/sitemap.ts`, `src/app/robots.ts`,
`src/lib/markdown.ts`, `public/**`.
Pages: `/` beranda, `/menu`, `/kopi`, `/kopi/[slug]`, `/rak-buku`, `/rak-buku/[id]`, `/galeri`, `/blog`, `/blog/[slug]`, `/kunjungi`, `/jelajah` (3D diorama).

**Dashboard** (workstream ADMIN): everything under `src/app/admin/(panel)/**` except `asisten/` and `agent/`;
`src/components/admin/**` (may extend the UI kit, must keep existing exports), `src/app/api/admin/**`, `src/app/api/preview/**`.
Login (`src/app/admin/(auth)/masuk`), `admin.css`, `(panel)/layout.tsx`, `SideNav`, `nav.ts` are core: extend, don't rewrite.

**Assistant** (workstream AGENT): `src/app/admin/(panel)/asisten/**`, `src/app/api/agent/**`, `src/lib/agent/**`.

**MCP** (workstream MCP): `src/app/api/mcp/**`, `src/app/.well-known/**`, `src/app/oauth/**`,
`src/app/admin/(panel)/agent/**` ("Hubungkan ke agent"), `src/lib/mcp/**`.

**Deploy** (workstream DEPLOY): `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `docker/**`, `README.md`, `.env.example`, `docs/DEPLOY.md`.

Shared files (`package.json`, `next.config.ts`, `src/db/schema.ts`, core libs): do not edit; if you need a
dependency or schema change, write it in your final report and the integrator applies it.

## Dashboard UI kit
Wrap pages with the `(panel)` layout (automatic). Use `PageHeader`, `Notice`, `rupiah`, `fmtDate` from
`@/components/admin/ui` and the classes in `admin.css`: `card, grid2, stats/stat, btn(.ghost/.accent/.danger/.sm),
form, field(label/.hint/input/select/textarea), row, check, tbl(.num), thumb, pill(.ok/.warn/.bad/.ai), empty,
notice(.ok/.bad), muted, mono, pre.code, diff(del/ins)`. Icons: `lucide-react`. Server Actions for mutations,
`revalidatePath` is unnecessary (dynamic), redirect after save. Every action must call `requireUser()` itself.

## Local dev
`cd web && npm run dev` (port 3000). Test admin credentials are in `web/.env.local` (local only).
