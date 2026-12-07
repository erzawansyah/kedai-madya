# Deploy Kedai Madya ke server sendiri

Panduan ini untuk menjalankan situs Kedai Madya di server milik sendiri (VPS atau mini PC) memakai Docker.
Untuk server `rip` (homeserver pemilik, di belakang Cloudflare Tunnel), pakai panduan khusus [DEPLOY-RIP.md](DEPLOY-RIP.md) dan file di `deploy/rip/`.
Semua data (database SQLite dan gambar upload) tersimpan di satu Docker volume, `madya-data`.

Ringkasnya:

```bash
git clone <repo> /srv/madya && cd /srv/madya/web
cp .env.example .env && nano .env      # isi SITE_URL, ADMIN_*, AUTH_SECRET, dst.
docker compose up -d --build
```

Lalu pasang reverse proxy HTTPS (Caddy atau Nginx) di depannya.

---

## 1. Prasyarat

- Server Linux 64-bit (x86_64 atau arm64), minimal 1 GB RAM. Build pertama butuh RAM lebih
  (sekitar 2 GB); kalau RAM kecil, tambahkan swap atau build di mesin lain lalu push image-nya.
- Docker Engine 24+ dengan plugin `docker compose` (cek: `docker version` dan `docker compose version`).
- Domain publik yang A/AAAA record-nya sudah mengarah ke IP server, misalnya `kedaimadya.example.com`.
  Domain dan HTTPS **wajib** kalau mau menyambungkan agent lewat MCP (Gemini, ChatGPT, Claude),
  karena OAuth hanya mau jalan di `https://` dengan alamat yang bisa dijangkau dari internet.
- Port 80 dan 443 terbuka di firewall. Port 3000 cukup lokal saja (compose sudah mengikatnya ke `127.0.0.1`).

## 2. Deploy pertama, langkah demi langkah

1. **Ambil kodenya.**
   ```bash
   sudo mkdir -p /srv/madya && sudo chown $USER /srv/madya
   git clone <repo> /srv/madya
   cd /srv/madya/web
   ```

2. **Buat `.env`.**
   ```bash
   cp .env.example .env
   openssl rand -base64 32      # salin hasilnya ke AUTH_SECRET
   nano .env
   ```
   Yang wajib diisi:
   - `SITE_URL`: alamat publik lengkap, misalnya `https://kedaimadya.example.com` (tanpa `/` di akhir).
   - `ADMIN_USERNAME`, `ADMIN_PASSWORD` (minimal 10 karakter), `ADMIN_NAME`: akun owner pertama.
   - `AUTH_SECRET`: string acak dari perintah `openssl` di atas.

   Opsional: `ANTHROPIC_API_KEY` untuk Asisten di dashboard, `SUPABASE_*` untuk impor katalog buku lama.
   `DATABASE_URL` dan `UPLOAD_DIR` tidak perlu diubah: `docker-compose.yml` sudah mengarahkannya ke volume.

   Batasi akses file ini: `chmod 600 .env`.

3. **Build dan jalankan.**
   ```bash
   docker compose up -d --build
   docker compose logs -f web
   ```
   Saat start, container menjalankan tiga hal berurutan (lihat `docker/entrypoint.sh`):
   1. migrasi database (`drizzle/`),
   2. seed konten awal dari `seed/` (aman diulang: data yang sudah ada tidak ditimpa),
      sekaligus membuat akun owner dari `ADMIN_*` kalau belum ada user sama sekali,
   3. server Next.js di port 3000.

   Log yang sehat kira-kira berisi `migrations applied`, `owner account created: ...` (hanya sekali),
   `seed done: {...}`, lalu `Ready`.

4. **Cek dari server itu sendiri.**
   ```bash
   curl -I http://127.0.0.1:3000/
   docker compose ps          # kolom STATUS harus "healthy" setelah ±40 detik
   ```

5. **Pasang HTTPS** (bagian 3), lalu buka `https://domain-anda/admin` dan masuk dengan akun owner.

6. **Setelah login pertama**, ganti password kalau perlu di menu Pengguna, lalu kosongkan
   `ADMIN_PASSWORD` di `.env`. Nilai itu hanya dipakai saat database belum punya user.

## 3. Reverse proxy dan HTTPS

Aplikasi hanya mendengar di `127.0.0.1:3000`. Reverse proxy yang menerima trafik publik, mengurus
sertifikat TLS, lalu meneruskannya ke aplikasi. Pilih salah satu.

Cookie login otomatis diberi flag `Secure` di produksi, jadi **login dashboard tidak akan jalan lewat http biasa**.
Untuk uji coba sementara di jaringan lokal tanpa HTTPS, isi `INSECURE_COOKIES=1`, lalu kosongkan lagi.

### Opsi A: Caddy (paling gampang, sertifikat otomatis)

**Caddy di dalam docker compose:**

1. `cp docker/Caddyfile.example docker/Caddyfile`, ganti `kedaimadya.example.com` dengan domain Anda.
2. Di `docker-compose.yml`, buka komentar service `caddy` dan volume `caddy-data`, `caddy-config`.
3. Hapus blok `ports` milik service `web` (Caddy menjangkaunya lewat jaringan internal sebagai `web:3000`).
4. `docker compose up -d`. Caddy mengambil sertifikat Let's Encrypt sendiri dalam beberapa detik.

**Caddy terpasang langsung di host:** pakai isi `docker/Caddyfile.example`, tapi ganti
`reverse_proxy web:3000` menjadi `reverse_proxy 127.0.0.1:3000`, lalu `sudo systemctl reload caddy`.

### Opsi B: Nginx + certbot

1. Pasang: `sudo apt install nginx certbot python3-certbot-nginx`.
2. Salin `docker/nginx.conf.example` ke `/etc/nginx/sites-available/madya`, ganti domainnya,
   lalu `sudo ln -s /etc/nginx/sites-available/madya /etc/nginx/sites-enabled/`.
3. Ambil sertifikat: `sudo certbot --nginx -d kedaimadya.example.com`.
4. `sudo nginx -t && sudo systemctl reload nginx`.

Hal penting di konfigurasi Nginx: `client_max_body_size 16m` (upload gambar sampai 12 MB),
`proxy_buffering off` (respons Asisten dan MCP dikirim bertahap/streaming), dan header
`X-Forwarded-Proto` supaya aplikasi tahu ia diakses lewat HTTPS.

### MCP dan agent (Gemini, ChatGPT, Claude)

Setelah HTTPS jalan, buka **Dashboard → Hubungkan ke agent** (`/admin/agent`). Halaman itu menampilkan
alamat endpoint MCP dan langkah menyambungkannya ke tiap agent. Syaratnya:

- `SITE_URL` sama persis dengan domain publik (termasuk `https://`), karena dipakai untuk URL OAuth.
- Sertifikat TLS valid (bukan self-signed).
- Semua perubahan dari agent masuk sebagai **draf**. Admin tetap harus meninjau dan menyetujuinya
  di **Perlu disetujui** (`/admin/perubahan`) sebelum tampil di situs.

### Penting: `TRUST_PROXY=1`

Pastikan `.env` berisi `TRUST_PROXY=1` dan reverse proxy mengirim header `X-Forwarded-For` (Caddy melakukannya otomatis; di Nginx pakai `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`). Aplikasi memakai entri paling kanan dari header itu untuk membatasi percobaan login per IP. Tanpa `TRUST_PROXY=1`, batas percobaan login berlaku untuk semua pengunjung sekaligus.

Jangan membuka port 3000 langsung ke internet: `docker-compose.yml` sudah mengikatnya ke `127.0.0.1`, jadi hanya reverse proxy yang bisa mengaksesnya.

## 4. Backup

Data yang perlu dibackup ada di volume `madya-data`:

- `/app/data/madya.db` (database SQLite, mode WAL, jadi ada juga file `-wal` dan `-shm`)
- `/app/data/uploads/` (semua gambar)

Jangan sekadar menyalin `madya.db` saat aplikasi sedang menulis: hasilnya bisa tidak konsisten.

### Cara yang disarankan: `docker/backup.sh` + cron

Script ini membuat salinan database yang konsisten **tanpa mematikan aplikasi** (memakai `VACUUM INTO`
di dalam container), lalu membungkus folder uploads, dan menghapus backup yang lebih tua dari 14 hari.

```bash
cd /srv/madya/web
sudo mkdir -p /srv/backup/madya && sudo chown $USER /srv/backup/madya
sh docker/backup.sh                  # coba sekali secara manual
crontab -e
# tiap hari jam 03:15
15 3 * * * cd /srv/madya/web && BACKUP_DIR=/srv/backup/madya KEEP_DAYS=14 sh docker/backup.sh >> /srv/backup/madya/backup.log 2>&1
```

Hasilnya: `/srv/backup/madya/<tanggal-jam>/madya.db` dan `uploads.tar.gz`.
Backup di disk yang sama dengan server belum aman dari disk rusak; salin juga ke tempat lain
(misalnya `rclone` ke Google Drive/B2, atau `rsync` ke mesin lain).

Membuat snapshot database secara manual:

```bash
docker compose exec web node /app/docker/backup.mjs        # tersimpan di /app/data/backups/
```

### Alternatif

- **Stop sebentar lalu salin.** Paling sederhana dan pasti konsisten, tapi situs mati beberapa detik:
  ```bash
  docker compose stop web
  docker run --rm -v madya_madya-data:/data -v /srv/backup/madya:/backup debian:bookworm-slim \
    tar -C /data -czf /backup/madya-data-$(date +%F).tar.gz .
  docker compose start web
  ```
  (Nama volume aslinya `madya_madya-data` karena nama project compose `madya`. Cek dengan `docker volume ls`.)
- **sqlite3 di host.** Kalau `sqlite3` terpasang di host dan Anda bisa membaca folder volume
  (`docker volume inspect madya_madya-data`), `sqlite3 madya.db ".backup '/srv/backup/madya.db'"` juga aman dijalankan saat aplikasi hidup.
- **Litestream.** Untuk replikasi terus-menerus ke S3/B2/R2 (kehilangan data maksimal beberapa detik).
  Belum disiapkan di repo ini; jalankan sebagai sidecar yang me-mount volume yang sama.

### Restore

```bash
docker compose stop web
docker run --rm -v madya_madya-data:/data -v /srv/backup/madya/<tanggal-jam>:/backup debian:bookworm-slim sh -c '
  rm -f /data/madya.db /data/madya.db-wal /data/madya.db-shm &&
  cp /backup/madya.db /data/madya.db &&
  rm -rf /data/uploads && tar -C /data -xzf /backup/uploads.tar.gz &&
  chown -R 1000:1000 /data'
docker compose start web
```

## 5. Update aplikasi

```bash
cd /srv/madya/web
sh docker/backup.sh               # backup dulu
git pull
docker compose up -d --build      # build image baru, container lama diganti
docker compose logs -f web        # pastikan "migrations applied" dan "Ready"
docker image prune -f             # buang image lama
```

Migrasi database berjalan otomatis saat container start. Seed juga berjalan, tapi hanya menambah
baris yang belum ada; konten yang sudah diedit di dashboard tidak ditimpa.

## 6. Membuat atau mereset akun

Akun bisa dikelola owner di **Dashboard → Pengguna**. Dari command line (misalnya lupa password owner):

```bash
# docker compose exec web node dist-scripts/create-user.mjs <username> <password> [owner|editor] [Nama Tampilan]
docker compose exec web node dist-scripts/create-user.mjs admin 'password-panjang-sekali' owner "Admin Madya"
```

Kalau username sudah ada, password, role, dan namanya diperbarui dan akunnya diaktifkan lagi.
Password minimal 10 karakter. Perintah ini tercatat di riwayat shell; hapus dengan `history -d` kalau perlu.

- `owner`: semua menu, termasuk Info kedai dan Pengguna.
- `editor`: mengelola konten dan draf, tanpa akses ke Info kedai dan Pengguna.

## 7. Impor katalog buku lama (Supabase)

Katalog buku lama ada di Supabase (tabel `daftar_buku_madya`). Untuk memindahkannya ke Rak buku:

1. Isi di `.env`:
   ```
   SUPABASE_URL=https://xxxx.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=...
   ```
2. `docker compose up -d` (container dibuat ulang supaya membaca `.env` baru).
3. Buka **Dashboard → Rak buku**, klik **Impor dari katalog lama**. Buku yang sudah pernah diimpor
   dilewati, sampul ikut diunduh ke folder uploads.
4. Setelah selesai, **kosongkan lagi** `SUPABASE_SERVICE_ROLE_KEY` dan `docker compose up -d`.
   Key ini punya akses penuh ke project Supabase, jadi jangan dibiarkan tersimpan.

## 8. API key Anthropic dan biaya

Asisten di dashboard (`/admin/asisten`) memakai Claude lewat Claude Agent SDK.

1. Buat API key di <https://console.anthropic.com> → API Keys. Isi saldo (prepaid) di menu Billing.
2. Isi `ANTHROPIC_API_KEY` di `.env`, lalu `docker compose up -d`.
3. Atur model dan batas biaya:
   - `AGENT_MODEL` (bawaan `claude-opus-5-5`, paling pintar tapi paling mahal per token).
   - `AGENT_MAX_BUDGET_USD`: batas biaya satu percakapan, dalam dolar AS.

Catatan biaya:

- Ditagih per token oleh Anthropic, bukan langganan. Percakapan yang membaca banyak konten atau gambar lebih mahal.
- Pasang juga **spend limit** bulanan di console Anthropic (Settings → Limits) sebagai pengaman kedua.
- Situs publik, dashboard biasa, dan MCP **tidak** memakai API key ini. Agent yang tersambung lewat MCP
  (Gemini, ChatGPT, Claude) memakai langganan masing-masing pengguna, bukan saldo Anthropic kedai.
- Tanpa API key, hanya halaman Asisten yang tidak berfungsi; bagian lain tetap normal.

## 9. Troubleshooting

| Gejala | Penyebab dan solusi |
|---|---|
| Login berhasil tapi langsung kembali ke halaman masuk | Diakses lewat `http://`. Pakai HTTPS, atau sementara isi `INSECURE_COOKIES=1`. Pastikan proxy mengirim `X-Forwarded-Proto`. |
| `no users yet: set ADMIN_USERNAME ...` di log | `ADMIN_PASSWORD` kosong atau kurang dari 10 karakter. Perbaiki `.env` lalu `docker compose up -d`, atau buat akun dengan `create-user.mjs` (bagian 6). |
| Container `unhealthy` atau restart terus | Lihat `docker compose logs --tail=100 web`. Biasanya migrasi gagal atau volume tidak bisa ditulis. |
| `SQLITE_CANTOPEN` / `permission denied` di `/app/data` | Volume dibuat dengan pemilik lain (misalnya setelah restore). Jalankan `docker compose run --rm -u root --entrypoint chown web -R node:node /app/data`. |
| `SQLITE_BUSY` / database locked | Ada proses lain yang menulis file database yang sama (misalnya dua container memakai volume yang sama). Jalankan satu instance saja. |
| Gambar tidak muncul setelah pindah server | Folder `uploads` tidak ikut dipulihkan. Restore `uploads.tar.gz` (bagian 4). |
| Upload gambar gagal "413" | Batas body di proxy terlalu kecil. Caddy: `request_body max_size`; Nginx: `client_max_body_size 16m`. |
| Asisten error soal API key atau kredit | `ANTHROPIC_API_KEY` kosong/salah, atau saldo habis. Cek di console Anthropic. |
| Asisten error soal binary Claude Code tidak ditemukan | Image di-build dengan `--omit=optional` atau di platform lain. Build ulang di server tujuan: `docker compose build --no-cache web`. |
| Agent tidak bisa tersambung lewat MCP | Pastikan `SITE_URL` benar dan HTTPS valid. Cek `curl https://domain-anda/.well-known/oauth-authorization-server` dari luar server. |
| Respons Asisten/MCP terpotong atau baru muncul di akhir | Proxy membuffer respons. Nginx: `proxy_buffering off`; Caddy: `flush_interval -1`. |
| Build gagal kehabisan memori (`Killed`) | Tambah swap (`sudo fallocate -l 2G /swapfile ...`) atau build di mesin lain. |
| Port 3000 sudah dipakai | Ganti sisi kiri mapping di `docker-compose.yml`, misalnya `127.0.0.1:3100:3000`, dan sesuaikan proxy. |

Perintah yang sering dipakai:

```bash
docker compose ps                         # status dan health
docker compose logs -f --tail=200 web     # log aplikasi
docker compose restart web                # restart tanpa build
docker compose exec web sh                # masuk ke container
docker compose exec web node dist-scripts/seed.mjs   # jalankan seed manual
```
