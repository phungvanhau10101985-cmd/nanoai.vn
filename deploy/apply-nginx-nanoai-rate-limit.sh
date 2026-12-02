#!/usr/bin/env bash
# Bật hạn mức nginx cho mọi vhost đang proxy về Node :3000.
# Chạy trên VPS: sudo bash deploy/apply-nginx-nanoai-rate-limit.sh
set -euo pipefail

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Chạy với sudo: sudo bash $0"
  exit 1
fi

SRC="$(cd "$(dirname "$0")" && pwd)"
STAMP="$(date +%Y%m%d_%H%M%S)"
BACKUP="/root/nginx-backup-abuse-${STAMP}"
mkdir -p "$BACKUP/sites-enabled" /etc/nginx/snippets /etc/nginx/conf.d /usr/local/sbin

cp -a /etc/nginx/sites-enabled/. "$BACKUP/sites-enabled/" 2>/dev/null || true
if [[ -f /etc/nginx/snippets/nanoai-shop-locations.inc ]]; then
  cp -a /etc/nginx/snippets/nanoai-shop-locations.inc "$BACKUP/"
fi
echo "Backup: $BACKUP"

cp "$SRC/nginx-rate-limit.conf" /etc/nginx/conf.d/nanoai-rate-limit.conf
cp "$SRC/nginx-abuse-guard.inc" /etc/nginx/snippets/nanoai-abuse-guard.inc
cp "$SRC/nginx-abuse-status.inc" /etc/nginx/snippets/nanoai-abuse-status.inc
install -m 0755 "$SRC/nanoai-lock-node-port.sh" /usr/local/sbin/nanoai-lock-node-port.sh
cp "$SRC/nanoai-lock-node-port.service" /etc/systemd/system/nanoai-lock-node-port.service

python3 "$SRC/patch-nginx-abuse-limits.py" \
  /etc/nginx/sites-enabled \
  /etc/nginx/snippets/nanoai-shop-locations.inc

if ! nginx -t; then
  echo "nginx -t thất bại, hoàn nguyên sites-enabled và snippet."
  cp -a "$BACKUP/sites-enabled/." /etc/nginx/sites-enabled/
  if [[ -f "$BACKUP/nanoai-shop-locations.inc" ]]; then
    cp -a "$BACKUP/nanoai-shop-locations.inc" /etc/nginx/snippets/nanoai-shop-locations.inc
  fi
  rm -f /etc/nginx/conf.d/nanoai-rate-limit.conf \
    /etc/nginx/snippets/nanoai-abuse-guard.inc \
    /etc/nginx/snippets/nanoai-abuse-status.inc
  nginx -t
  exit 1
fi

systemctl reload nginx
systemctl daemon-reload
systemctl enable --now nanoai-lock-node-port.service
echo "Nginx đã hạn mức. Cổng 3000 chỉ nhận kết nối nội bộ."
