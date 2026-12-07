#!/usr/bin/env bash
# Update stack KEDAI MADYA dari GitHub secara MANUAL (biasanya tidak perlu: auto-update.sh jalan tiap 5 menit).
# Jalankan sebagai budi:   /opt/stacks/kedai-madya/update.sh
# Dari akun lain:          sudo -u budi /opt/stacks/kedai-madya/update.sh
#
# Sumber: repo erzawansyah/kedai-madya, deploy/rip/update.sh (salinan di stack dipakai).
# Situs lama tetap tayang selama build; gangguan hanya 10-30 detik saat container diganti.
# Migrasi database jalan otomatis saat container start. Backup dulu bila ragu (lihat DEPLOY-RIP.md).
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"

[ "$(id -un)" = "budi" ] || { echo "Jalankan sebagai budi: sudo -u budi $0 $*"; exit 1; }

STATE="$HOME/.local/state/kedai-madya-auto"
mkdir -p "$STATE"
exec 9>"$STATE/lock"
flock -n 9 || { echo "auto-update sedang berjalan, coba lagi beberapa menit lagi"; exit 1; }

echo "== git pull src"
git -C src pull --ff-only
git -C src log --oneline -1

if ! cmp -s compose.yaml src/deploy/rip/compose.yaml; then
  echo "!! src/deploy/rip/compose.yaml beda dengan compose.yaml di stack. Periksa diff, salin bila perlu:"
  echo "   diff compose.yaml src/deploy/rip/compose.yaml"
fi

mulai=$(date +%s)
echo "== build web"
docker compose build web
echo "== ganti container"
# `compose up -d` saja tidak mengganti container walau image baru: paksa untuk layanan yang dibangun.
docker compose up -d --no-build --force-recreate web
echo "== bersihkan image lama"
docker image prune -f >/dev/null

git -C src rev-parse HEAD > "$STATE/situs.deployed"
rm -f "$STATE/situs.pending" "$STATE/situs.failed"

echo "== selesai dalam $(( $(date +%s) - mulai )) detik"
docker compose ps
