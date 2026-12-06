# Kedai Madya web

Situs dan dashboard untuk **Kedai Madya**, kedai kopi komunitas di Tegalgondo, Kota Batu.
Isinya situs publik (menu, kopi, rak buku, galeri, blog, info kunjungan, diorama 3D) plus dashboard admin
untuk mengelola semua konten itu, Asisten AI di dalam dashboard, dan endpoint MCP supaya pengelola bisa
mengedit konten dari agent favoritnya (Gemini, ChatGPT, Claude).

Proyek ini menggantikan situs statis lama di `../site`.

## Stack

- **Next.js 16.5** (App Router, React 19, TypeScript), `output: "standalone"`. Versi ini punya banyak
  perubahan dibanding versi lama (misalnya `src/proxy.ts` menggantikan middleware, `params` dan `cookies()`
  bersifat async). Baca `node_modules/next/dist/docs/` sebelum memakai API Next.
- **SQLite** lewat libSQL (`@libsql/client`) + **Drizzle ORM**. Satu file database, tanpa server DB terpisah.
- CSS biasa (tanpa Tailwind), font lewat `next/font`.
- `zod` untuk validasi, `bcryptjs` + session cookie untuk login, `jose` untuk token.
- **Claude Agent SDK** untuk Asisten di dashboard, **MCP SDK** untuk endpoint agent.
- `three`, `gsap`, `lenis`, `swiper`, `motion` untuk bagian interaktif situs publik.
- Deploy: Docker (`node:22-bookworm-slim`) di server sendiri.

## Struktur folder

```
web/
├─ src/
│  ├─ app/
│  │  ├─ (site)/          situs publik: /, /menu, /kopi, /rak-buku, /galeri, /blog, /kunjungi, /jelajah
│  │  ├─ admin/           dashboard (/admin), login di admin/(auth)/masuk
│  │  ├─ api/             route handler: agent, mcp, admin, preview
│  │  ├─ media/[...path]/ menyajikan file upload di /media/<path>
│  │  ├─ oauth/, .well-known/   OAuth untuk koneksi MCP
│  │  └─ llms.txt/        ringkasan situs untuk LLM
│  ├─ components/         site/ dan admin/ (UI kit dashboard)
│  ├─ db/                 schema.ts (Drizzle), client.ts, migrate.ts
│  ├─ lib/
│  │  ├─ content/         registry entitas, read API, changeset (draf)
│  │  ├─ tools/           content-tools: satu set tool untuk Asisten dan MCP
│  │  ├─ agent/, mcp/     Asisten dashboard dan server MCP
│  │  └─ auth.ts, media.ts, preview.ts, import-supabase.ts
│  └─ instrumentation.ts  menjalankan migrasi saat server start
├─ drizzle/               file migrasi SQL (hasil drizzle-kit)
├─ seed/                  content.json + media/ untuk isi awal
├─ scripts/               seed.ts, migrate.ts, create-user.ts
├─ docker/                entrypoint, healthcheck, backup, contoh Caddy/Nginx
├─ docs/                  ARCHITECTURE.md, DEPLOY.md
├─ Dockerfile, docker-compose.yml, .env.example
└─ data/                  (lokal, tidak di-commit) madya.db + uploads/
```

## Menjalankan secara lokal

Butuh Node.js 22+ dan npm.

```bash
cd web
npm install
cp .env.example .env.local
```

Isi `.env.local` untuk development:

```
SITE_URL=http://localhost:3000
DATABASE_URL=file:./data/madya.db
UPLOAD_DIR=./data/uploads
ADMIN_USERNAME=admin
ADMIN_PASSWORD=minimal-sepuluh-karakter
ADMIN_NAME=Admin Lokal
AUTH_SECRET=<hasil openssl rand -base64 32>
```

Lalu:

```bash
npm run db:seed     # buat database, isi konten awal, buat akun owner dari ADMIN_*
npm run dev         # http://localhost:3000, dashboard di http://localhost:3000/admin
```

Saat `next dev`, cookie login tidak memakai flag `Secure`, jadi login lewat `http://localhost` tetap jalan.
`ANTHROPIC_API_KEY` hanya perlu kalau mau mencoba Asisten.

## npm scripts

| Script | Fungsi |
|---|---|
| `npm run dev` | Server development dengan hot reload |
| `npm run build` | Build produksi (standalone) |
| `npm run start` | Menjalankan hasil build (`next start`) |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:generate` | Membuat file migrasi baru di `drizzle/` setelah `src/db/schema.ts` diubah |
| `npm run db:migrate` | Menerapkan migrasi (juga otomatis saat server start) |
| `npm run db:seed` | Mengisi konten awal dari `seed/`; aman diulang, data yang ada tidak ditimpa |
| `npm run user:create -- <username> <password> [owner\|editor] [Nama]` | Membuat atau mereset akun |

## Cara kerja konten, draf, dan persetujuan

- Semua konten (menu, produk kopi, buku, blog, agenda, galeri, ulasan, media) ada di database.
  Entitasnya didefinisikan sekali di `src/lib/content/registry.ts` lengkap dengan schema zod.
- **Edit lewat form dashboard** langsung tayang (`writeLive`), dan setiap perubahan menyimpan snapshot
  revisi di Riwayat.
- **Edit dari Asisten atau agent lewat MCP** tidak langsung tayang. Perubahan dikumpulkan dalam satu
  *changeset* (draf). Admin membuka **Perlu disetujui** (`/admin/perubahan/<id>`), melihat diff dan
  pratinjau situs dengan draf itu, lalu menyetujui atau membuangnya.
- Pratinjau: admin yang login bisa melihat situs publik dengan draf ditumpangkan (cookie `madya_preview`).
  Pengunjung biasa selalu melihat versi yang sudah disetujui.
- Asisten dan MCP memakai satu set tool yang sama (`src/lib/tools/content-tools.ts`), jadi aturannya sama.
- Pengaturan kedai (jam buka, alamat, rating, tautan) dan pengguna hanya bisa diubah owner di dashboard.
- Aturan isi: fakta hanya dari data asli. Ulasan adalah ulasan Google asli. Gambar buatan AI selalu
  diberi label **"Ilustrasi AI"** di situs publik.

## Dokumentasi lain

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): kontrak arsitektur, modul inti, kepemilikan route.
- [`docs/DEPLOY.md`](docs/DEPLOY.md): deploy dengan Docker, HTTPS, backup, update, troubleshooting.
- [`.env.example`](.env.example): semua environment variable beserta penjelasannya.

## Deploy singkat

```bash
cp .env.example .env    # isi SITE_URL, ADMIN_*, AUTH_SECRET
docker compose up -d --build
```

Detailnya, termasuk reverse proxy HTTPS dan backup, ada di [`docs/DEPLOY.md`](docs/DEPLOY.md).
