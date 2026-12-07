#!/usr/bin/env bash
# Auto-deploy KEDAI MADYA: dijalankan cron user budi tiap 5 menit (TANPA sudo).
#   */5 * * * * /opt/stacks/kedai-madya/auto-update.sh >> $HOME/log/kedai-madya-auto.log 2>&1
#
# Sumber: repo erzawansyah/kedai-madya, deploy/rip/auto-update.sh (salinan di stack dipakai).
# Pola sama dengan /opt/stacks/sekukis/auto-update.sh:
#   1. bandingkan main di GitHub dengan versi tayang (state di ~/.local/state/kedai-madya-auto/)
#   2. commit baru -> tunggu satu siklus tenang (main tidak berubah lagi), baru deploy
#   3. perubahan hanya dokumen (docs/, *.md) -> tidak build
#   4. backup database + foto dulu (~/backups/kedai-madya-auto, simpan 5 terakhir)
#   5. simpan image lama (:sebelumnya), git merge, build. Build gagal -> versi lama tetap tayang
#   6. ganti container, cek sehat. Tidak sehat -> kembali ke image :sebelumnya (DB TIDAK dipulihkan otomatis)
# Commit yang gagal tidak dicoba ulang; push berikutnya dicoba lagi.
set -uo pipefail
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
cd "$(dirname "$(readlink -f "$0")")" || exit 1

STATE="$HOME/.local/state/kedai-madya-auto"
BK="$HOME/backups/kedai-madya-auto"
LOGDIR="$HOME/log"
URL=http://100.72.145.107:8110/
IMG=kedai-madya-web
DOCS_RE='^(docs/.*|.*\.md)$'
SIMPAN=5
T=situs

mkdir -p "$STATE" "$BK" "$LOGDIR"
chmod 700 "$BK"

[ "$(id -un)" = "budi" ] || { echo "harus dijalankan sebagai budi"; exit 1; }

# Satu proses saja (update.sh memakai kunci yang sama).
exec 9>"$STATE/lock"
flock -n 9 || exit 0

L="$LOGDIR/kedai-madya-auto.log"
[ -f "$L" ] && [ "$(stat -c %s "$L")" -gt 2097152 ] && mv -f "$L" "$L.1"

log() { echo "$(date '+%F %T') [$T] $1"; }

docker info >/dev/null 2>&1 || { log "docker tidak bisa diakses, lewati"; exit 0; }

cid() { docker compose ps -q web 2>/dev/null; }

backup() {
  local ts f c
  c=$(cid); [ -n "$c" ] || return 1
  ts=$(date +%Y%m%d-%H%M%S); f="$BK/kedai-madya-$ts"
  # backup.mjs memakai VACUUM INTO: salinan konsisten tanpa menghentikan situs.
  docker exec "$c" node /app/docker/backup.mjs /tmp/backup-auto.db >/dev/null || return 1
  docker cp "$c:/tmp/backup-auto.db" "$f.db" >/dev/null 2>&1 || return 1
  docker exec "$c" rm -f /tmp/backup-auto.db
  gzip -f "$f.db" || return 1
  docker exec "$c" tar czf - -C /app/data uploads > "$f-uploads.tgz" || return 1
  ls -1t "$BK"/kedai-madya-*.db.gz 2>/dev/null | tail -n +$((SIMPAN+1)) | xargs -r rm -f
  ls -1t "$BK"/kedai-madya-*-uploads.tgz 2>/dev/null | tail -n +$((SIMPAN+1)) | xargs -r rm -f
  echo "$f"
}

sehat() {
  local i
  for i in $(seq 1 36); do
    [ "$(docker inspect -f '{{.State.Health.Status}}' "$(cid)" 2>/dev/null)" = healthy ] \
      && [ "$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$URL")" = 200 ] && return 0
    sleep 5
  done
  return 1
}

remote=$(timeout 60 git -C src ls-remote origin refs/heads/main 2>/dev/null | cut -f1)
[ -n "$remote" ] || { log "GAGAL cek GitHub (ls-remote), coba lagi siklus berikutnya"; exit 0; }

[ -s "$STATE/$T.deployed" ] || git -C src rev-parse HEAD > "$STATE/$T.deployed"
deployed=$(cat "$STATE/$T.deployed")

if [ "$remote" = "$deployed" ]; then rm -f "$STATE/$T.pending"; exit 0; fi
[ "$remote" = "$(cat "$STATE/$T.failed" 2>/dev/null)" ] && exit 0
if [ "$remote" != "$(cat "$STATE/$T.pending" 2>/dev/null)" ]; then
  echo "$remote" > "$STATE/$T.pending"
  log "commit baru ${remote:0:7} terdeteksi, tunggu satu siklus tenang"
  exit 0
fi

timeout 300 git -C src fetch -q origin main || { log "GAGAL git fetch, coba lagi nanti"; exit 0; }

if git -C src cat-file -e "${deployed}^{commit}" 2>/dev/null; then
  changed=$(git -C src diff --name-only "$deployed" "$remote")
  if [ -z "$changed" ] || ! grep -qvE "$DOCS_RE" <<<"$changed"; then
    git -C src merge -q --ff-only "$remote" 2>/dev/null
    echo "$remote" > "$STATE/$T.deployed"; rm -f "$STATE/$T.pending"
    log "${remote:0:7} hanya mengubah dokumen, tidak build"
    exit 0
  fi
else
  changed="(versi tayang tidak dikenal, deploy penuh)"
fi

log "DEPLOY ${deployed:0:7} -> ${remote:0:7} mulai"
docker image inspect "$IMG:latest" >/dev/null 2>&1 && docker tag "$IMG:latest" "$IMG:sebelumnya"

if [ -n "$(cid)" ]; then
  if ! bkf=$(backup); then
    log "GAGAL backup database/foto, deploy DIBATALKAN"
    echo "$remote" > "$STATE/$T.failed"; exit 0
  fi
  log "backup: $bkf.db.gz + $bkf-uploads.tgz"
fi

if ! git -C src merge -q --ff-only "$remote" 2>/dev/null; then
  log "GAGAL git merge --ff-only (riwayat main ditulis ulang?), perlu dicek manual"
  echo "$remote" > "$STATE/$T.failed"; exit 0
fi

grep -qx 'deploy/rip/compose.yaml' <<<"$changed" && \
  log "PERHATIAN: deploy/rip/compose.yaml berubah di repo; salin ke stack dengan tangan bila perlu"
grep -qE '^deploy/rip/(auto-)?update\.sh$' <<<"$changed" && \
  log "PERHATIAN: skrip deploy berubah di repo; salin ke stack dengan tangan bila perlu"

mulai=$(date +%s)
if ! docker compose build web > "$LOGDIR/kedai-madya-build.log" 2>&1; then
  log "BUILD GAGAL ${remote:0:7}, versi lama tetap tayang. Log: $LOGDIR/kedai-madya-build.log"
  echo "$remote" > "$STATE/$T.failed"; exit 0
fi
log "build selesai $(( $(date +%s) - mulai )) dtk"

# `compose up -d` saja TIDAK mengganti container walau image baru: bandingkan ID, paksa bila beda.
jalan=$(docker inspect -f '{{.Image}}' "$(cid)" 2>/dev/null)
baru=$(docker image inspect -f '{{.Id}}' "$IMG:latest" 2>/dev/null)
if [ "$jalan" != "$baru" ]; then
  docker compose up -d --no-build --force-recreate web >/dev/null 2>&1
  log "container web diganti ke image baru ${baru:7:12}"
else
  log "image sama dengan yang jalan, container tidak diganti"
fi

if sehat; then
  echo "$remote" > "$STATE/$T.deployed"; rm -f "$STATE/$T.pending" "$STATE/$T.failed"
  docker image prune -f >/dev/null 2>&1
  log "OK ${remote:0:7} tayang"
else
  log "TIDAK SEHAT setelah deploy ${remote:0:7}, kembali ke image sebelumnya"
  if docker image inspect "$IMG:sebelumnya" >/dev/null 2>&1; then
    docker tag "$IMG:sebelumnya" "$IMG:latest"
    docker compose up -d --no-build --force-recreate web >/dev/null 2>&1
    sehat && log "ROLLBACK OK (kode di src masih versi baru; DB tidak dipulihkan)" \
          || log "ROLLBACK GAGAL, situs perlu dicek manual. Backup: ${bkf:-tidak ada}"
  fi
  echo "$remote" > "$STATE/$T.failed"
fi
