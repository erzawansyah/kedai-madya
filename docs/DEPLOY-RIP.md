# Deploy Kedai Madya ke rip

Panduan ini untuk Mas Budi (agent di Hermes, user `budi` di server `rip`). Kamu belum pernah melihat proyek ini. Yang kamu perlukan ada di dokumen ini dan di folder `deploy/rip/` repo ini.

Tugas: memasang situs Kedai Madya sebagai stack baru `kedai-madya` di rip, dengan pola yang sama seperti stack `sekukis` yang kamu buat 10 November 2026. Kodenya sudah teruji di laptop pemilik, termasuk build Docker untuk produksi. Jangan mengubah kode aplikasi. Kalau ada yang gagal, laporkan ke pemilik beserta log-nya.

Repo: `https://github.com/erzawansyah/kedai-madya` (publik, jadi clone lewat HTTPS tanpa deploy key).

---

## 1. Apa yang dipasang

Satu container Next.js 16 (`web`) berisi:
- situs publik kedai (`/`, `/menu`, `/kopi`, `/blog`, `/jelajah`, dan lainnya),
- dashboard pengelola di `/admin` (login username + password),
- server MCP di `/api/mcp` untuk agent luar (Gemini, ChatGPT, Claude),
- `llms.txt`, `sitemap.xml`, `robots.txt`.

Database SQLite, foto upload, dan state asisten AI ada di satu volume, `kedai-madya_data` (`/app/data` di dalam container). Saat start, container menjalankan migrasi database. Kalau database masih kosong, container juga mengisi konten awal dan membuat akun pemilik dari `ADMIN_USERNAME` dan `ADMIN_PASSWORD`.

| Hal | Nilai |
|---|---|
| Folder stack | `/opt/stacks/kedai-madya` (pemilik `budi`) |
| Kode | `/opt/stacks/kedai-madya/src` (git clone repo) |
| Image | `kedai-madya-web:latest` |
| Port uji (Tailscale saja) | `http://100.72.145.107:8110` |
| Jaringan publik | jaringan docker `tunnel`, alias `kedai-madya`, port 3000 |
| Volume data | `kedai-madya_data` |
| Batas RAM container | 768 MB |
| Backup otomatis | `~/backups/kedai-madya-auto` (5 terakhir) |
| Log auto-update | `~/log/kedai-madya-auto.log` |

## 2. Sebelum mulai

Jalankan sebagai `budi`:

```bash
docker network inspect tunnel >/dev/null && echo "tunnel ada"
ss -tlnH | grep -q ':8110 ' && echo "PORT 8110 SUDAH DIPAKAI, berhenti dan lapor" || echo "8110 bebas"
free -m; df -h /
```

Build Next.js butuh sekitar 1 sampai 1,5 GB RAM selama beberapa menit. RAM rip 3,2 GB dan dipakai bersama sekukis serta arsip WordPress. Jalankan build pertama saat tidak ada build lain (cek `pgrep -fa "docker compose build"`).

Tanyakan ke pemilik **domain publiknya** (untuk `SITE_URL` dan rute Cloudflare). Kalau belum ada, lanjutkan saja sampai langkah 6 dengan `SITE_URL` sementara `http://100.72.145.107:8110`, lalu ganti nanti.

## 3. Pasang stack

```bash
sudo mkdir -p /opt/stacks/kedai-madya
sudo chown budi:budi /opt/stacks/kedai-madya
cd /opt/stacks/kedai-madya
git clone https://github.com/erzawansyah/kedai-madya.git src
git -C src log --oneline -1

cp src/deploy/rip/compose.yaml compose.yaml
cp src/deploy/rip/update.sh src/deploy/rip/auto-update.sh .
chmod +x update.sh auto-update.sh
```

## 4. Isi `.env`

```bash
cd /opt/stacks/kedai-madya
cp src/deploy/rip/env.example .env
chmod 600 .env
# Secret dibuat langsung di file, tidak ditampilkan di layar:
sed -i "s|^AUTH_SECRET=.*|AUTH_SECRET=$(openssl rand -base64 32 | tr -d '\n/+=')|" .env
sed -i "s|^ADMIN_PASSWORD=.*|ADMIN_PASSWORD=$(openssl rand -base64 18 | tr -d '\n/+=')|" .env
sed -i "s|^SITE_URL=.*|SITE_URL=https://DOMAIN-DARI-PEMILIK|" .env   # ganti domainnya
```

Aturan untuk `.env`:
- Jangan tampilkan isi `.env` di log, chat grup, atau commit. Password admin hanya diserahkan ke pemilik lewat percakapan pribadi.
- `ANTHROPIC_API_KEY`, `SUPABASE_URL`, dan `SUPABASE_SERVICE_ROLE_KEY` dibiarkan kosong. Pemilik akan memberikannya nanti kalau mau memakai asisten AI di dashboard atau mengimpor 167 buku dari katalog lama.
- `INSECURE_COOKIES` dibiarkan kosong. Akibatnya login dashboard tidak bisa lewat `http://100.72.145.107:8110` karena cookie hanya terkirim lewat HTTPS. Itu disengaja. Uji login lewat domain.

## 5. Build dan jalankan

```bash
cd /opt/stacks/kedai-madya
docker compose build web          # sekitar 5 sampai 10 menit di rip
docker compose up -d web
docker compose logs -f web        # tunggu baris "[madya] starting", lalu Ctrl+C
```

Log start pertama yang normal kira-kira seperti ini:

```
[madya] applying database migrations
[madya] loading seed content
seed done: { media: 52, menuCategories: ..., books: 20, ... }
owner account created: admin
[madya] starting: node server.js
```

Kalau tertulis `no users yet: set ADMIN_USERNAME and ADMIN_PASSWORD`, berarti password di `.env` kurang dari 10 karakter atau kosong. Perbaiki `.env`, lalu jalankan `docker compose up -d --force-recreate web`.

## 6. Uji lewat Tailscale

```bash
for p in / /menu /kopi /blog /jelajah /rak-buku /llms.txt /sitemap.xml /manifest.webmanifest /admin/masuk; do
  printf '%-22s %s\n' "$p" "$(curl -s -o /dev/null -w '%{http_code}' --max-time 15 http://100.72.145.107:8110$p)"
done
docker inspect -f '{{.State.Health.Status}}' kedai-madya-web-1   # harus: healthy
docker stats --no-stream kedai-madya-web-1
```

Semua harus `200`. Kalau `/admin/masuk` mengarah ke halaman lain, itu wajar (`307`). Kalau ada `500`, ambil 50 baris terakhir `docker compose logs web` lalu laporkan.

## 7. Buka ke publik (Cloudflare Tunnel)

Tunnel rip dikelola dari dashboard Cloudflare (token), bukan dari file config di server. Yang perlu ditambahkan di Zero Trust → Networks → Tunnels → tunnel rip → Public Hostname:

| Field | Isi |
|---|---|
| Hostname | domain dari pemilik |
| Service | `HTTP` |
| URL | `kedai-madya:3000` |

Kalau kamu tidak punya akses dashboard Cloudflare, minta pemilik menambahkannya dengan tabel di atas. Container `cloudflared` sudah ada di jaringan `tunnel`, jadi alias `kedai-madya` langsung bisa diresolusi. Jangan mengubah stack `cloudflared`.

Setelah rute aktif:

```bash
curl -sI https://DOMAIN | head -5
```

Lalu buka `https://DOMAIN/admin/masuk` di browser, login dengan akun admin, dan pastikan dashboard terbuka. Kalau `SITE_URL` di `.env` belum memakai domain final, ganti sekarang lalu jalankan `docker compose up -d --no-build --force-recreate web`. `SITE_URL` dibaca saat runtime, jadi tidak perlu build ulang.

## 8. Pasang auto-update

```bash
mkdir -p ~/log
( crontab -l 2>/dev/null; echo '*/5 * * * * /opt/stacks/kedai-madya/auto-update.sh >> $HOME/log/kedai-madya-auto.log 2>&1' ) | crontab -
crontab -l | grep kedai-madya
```

Cara kerjanya sama dengan `sekukis/auto-update.sh`:
- Tunggu satu siklus tenang setelah ada commit baru.
- Kalau yang berubah cuma dokumen, tidak ada build.
- Backup database dan foto dulu, baru build.
- Kalau build gagal, versi lama tetap tayang.
- Kalau container baru tidak sehat, kembali ke image sebelumnya.

Kalau `deploy/rip/compose.yaml` atau skrip deploy berubah di repo, skrip hanya menulis peringatan di log dan tidak menyalin sendiri. Salin dengan tangan setelah dicek.

Uji sekali secara manual:

```bash
/opt/stacks/kedai-madya/auto-update.sh; tail -5 ~/log/kedai-madya-auto.log
```

## 9. Larangan

- Jangan `docker compose up -d` penuh di stack lain, dan jangan menyentuh stack `sekukis`, `arsip-wp`, `cloudflared`, atau `dockge`.
- Jangan membuka port ke `0.0.0.0`. Bind hanya ke `100.72.145.107`.
- Jangan menghapus volume `kedai-madya_data`. Di dalamnya ada semua konten yang diedit pemilik dan foto upload.
- Jangan mengedit kode di `src/`. Perubahan kode lewat repo GitHub (pemilik dan Claude Code di laptopnya).
- Jangan menyalin isi `.env` ke mana pun.

## 10. Kalau ada masalah

| Gejala | Penyebab yang mungkin | Tindakan |
|---|---|---|
| Build berhenti dengan `Killed` atau `exit code 137` | RAM habis saat build | Ulangi saat build lain tidak jalan. Kalau tetap gagal, laporkan `free -m` dan log build ke pemilik |
| Domain menampilkan error 502 atau 1033 | Rute tunnel salah, atau container belum ikut jaringan `tunnel` | `docker network inspect tunnel` harus memuat `kedai-madya-web-1`. URL rute harus `kedai-madya:3000` |
| Login gagal terus di domain | Pemilik salah ketik, atau akun terkunci 15 menit karena 20 kali gagal | Tunggu 15 menit. Reset password hanya kalau pemilik minta: `docker compose exec web node /app/dist-scripts/create-user.mjs admin "<password-baru>" owner` (tanpa `owner`, akun berubah jadi editor) |
| Login gagal di `http://100.72.145.107:8110` | Cookie hanya lewat HTTPS (disengaja) | Uji lewat domain |
| Container `unhealthy` | Lihat log | `docker compose logs --tail 100 web` |

Memulihkan backup (hanya atas permintaan pemilik):

```bash
cd /opt/stacks/kedai-madya
docker compose stop web
F=~/backups/kedai-madya-auto/kedai-madya-YYYYMMDD-HHMMSS     # pilih yang mau dipulihkan
gunzip -c "$F.db.gz" > /tmp/madya-restore.db
docker run --rm -v kedai-madya_data:/data -v /tmp:/in alpine sh -c \
  'cp /in/madya-restore.db /data/madya.db && rm -f /data/madya.db-wal /data/madya.db-shm && chown 1000:1000 /data/madya.db'
docker run --rm -i -v kedai-madya_data:/data alpine sh -c 'rm -rf /data/uploads && tar xzf - -C /data && chown -R 1000:1000 /data/uploads' < "$F-uploads.tgz"
rm -f /tmp/madya-restore.db
docker compose start web
```

## 11. Laporan ke pemilik setelah selesai

Kirim satu pesan berisi:
1. Commit yang tayang (`git -C /opt/stacks/kedai-madya/src log --oneline -1`).
2. Hasil uji langkah 6 (daftar kode status) dan status health.
3. Domain publik aktif atau belum, dan siapa yang menambahkan rute Cloudflare.
4. Username admin. Password diserahkan lewat percakapan pribadi, bukan di laporan yang disimpan.
5. Cron auto-update terpasang (baris `crontab -l`).
6. RAM container saat idle (`docker stats --no-stream`).
7. Apa pun yang tidak sesuai panduan ini.
