#!/usr/bin/env bash
# Cài đặt và kích hoạt trang thông báo "Đang nâng cấp hệ thống" cho mọi vhost Nginx của NanoAI
# (nanoai.vn, catch-all và các domain shop partner proxy về Node :3000) thay vì lỗi 502 mặc định.
# Chạy trên VPS: sudo bash deploy/apply-nginx-upgrade-page.sh
set -euo pipefail

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Chạy với sudo: sudo bash $0" >&2
  exit 1
fi

SRC="$(cd "$(dirname "$0")" && pwd)"
HTML_SRC="${SRC}/nginx-upgrade-page.html"
INC_SRC="${SRC}/nginx-upgrade-page.inc"
HTML_DST="/var/www/html/nanoai-upgrade.html"
INC_DST="/etc/nginx/snippets/nanoai-upgrade-page.inc"

if [[ ! -f "${HTML_SRC}" || ! -f "${INC_SRC}" ]]; then
  echo "Thiếu ${HTML_SRC} hoặc ${INC_SRC}" >&2
  exit 1
fi

STAMP="$(date +%Y%m%d_%H%M%S)"
BACKUP="/root/nginx-backup-upgrade-${STAMP}"
mkdir -p "${BACKUP}/sites-enabled" "${BACKUP}/sites-available" /var/www/html /etc/nginx/snippets

cp -a /etc/nginx/sites-enabled/. "${BACKUP}/sites-enabled/" 2>/dev/null || true
cp -a /etc/nginx/sites-available/. "${BACKUP}/sites-available/" 2>/dev/null || true
[[ -f "${HTML_DST}" ]] && cp -a "${HTML_DST}" "${BACKUP}/" || true
[[ -f "${INC_DST}" ]] && cp -a "${INC_DST}" "${BACKUP}/" || true

install -m 0644 "${HTML_SRC}" "${HTML_DST}"
install -m 0644 "${INC_SRC}" "${INC_DST}"

# Gỡ file backup rác (ví dụ nanoai.bak-import-upload) trong sites-enabled gây trùng server_name.
for junk in /etc/nginx/sites-enabled/*.bak* /etc/nginx/sites-enabled/*.save /etc/nginx/sites-enabled/*.tmp; do
  [[ -e "${junk}" ]] || continue
  base="$(basename "${junk}")"
  echo "  Di chuyển file backup khỏi sites-enabled: ${base} -> ${BACKUP}/"
  mv "${junk}" "${BACKUP}/${base}"
done

# Gắn include /etc/nginx/snippets/nanoai-upgrade-page.inc; vào các vhost NanoAI đang proxy :3000.
python3 - <<'PYEOF'
import os
import re

sites_dir = "/etc/nginx/sites-enabled"
inc_line = "    include /etc/nginx/snippets/nanoai-upgrade-page.inc;\n"
status_marker = "include /etc/nginx/snippets/nanoai-abuse-status.inc;"
old_188_re = re.compile(r"^[ \t]*include\s+/etc/nginx/snippets/188-upgrade-page\.conf;\s*\n?", re.MULTILINE)

updated = []
for name in sorted(os.listdir(sites_dir)):
    path = os.path.join(sites_dir, name)
    real = os.path.realpath(path)
    if not os.path.isfile(real):
        continue
    # Không chạm vào site 188.com.vn
    if name.startswith("188.") or name.startswith("admin.188."):
        continue
    with open(real, "r", encoding="utf-8") as f:
        text = f.read()
    # Chỉ xử lý các vhost proxy về NanoAI (:3000 hoặc nanoai-shop-locations / nanoai-abuse-status)
    if (
        "127.0.0.1:3000" not in text
        and "nanoai_next" not in text
        and "nanoai-shop-locations.inc" not in text
        and status_marker not in text
    ):
        continue
    orig = text
    # Nếu partner shop của NanoAI đang mượn 188-upgrade-page.conf thì thay bằng snippet riêng của NanoAI.
    text = old_188_re.sub("", text)
    if "nanoai-upgrade-page.inc" not in text:
        if status_marker in text:
            text = re.sub(
                r"([ \t]*" + re.escape(status_marker) + r"[ \t]*\r?\n)",
                r"\1" + inc_line,
                text,
            )
        else:
            # Chèn ngay sau dòng "server {" đầu tiên có proxy_pass :3000
            text = re.sub(r"(server\s*\{\s*\r?\n)", r"\1" + inc_line, text, count=1)
    if text != orig:
        with open(real, "w", encoding="utf-8") as f:
            f.write(text)
        updated.append(real)

if updated:
    print("  Đã cập nhật vhost:", ", ".join(updated))
else:
    print("  Các vhost NanoAI đã có sẵn nanoai-upgrade-page.inc.")
PYEOF

if ! nginx -t; then
  echo "nginx -t thất bại — hoàn nguyên cấu hình từ ${BACKUP}" >&2
  cp -a "${BACKUP}/sites-available/." /etc/nginx/sites-available/
  cp -a "${BACKUP}/sites-enabled/." /etc/nginx/sites-enabled/
  if [[ -f "${BACKUP}/nanoai-upgrade-page.inc" ]]; then
    cp -a "${BACKUP}/nanoai-upgrade-page.inc" "${INC_DST}"
  else
    rm -f "${INC_DST}"
  fi
  nginx -t || true
  exit 1
fi

systemctl reload nginx
echo "OK: Trang nâng cấp NanoAI đã kích hoạt (${HTML_DST} + ${INC_DST}). Backup: ${BACKUP}"
