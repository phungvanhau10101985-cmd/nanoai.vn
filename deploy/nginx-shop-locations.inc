# Include trong server {} shop / nanoai.vn / catch-all.
# Copy → /etc/nginx/snippets/nanoai-shop-locations.inc
# Cần /etc/nginx/conf.d/nanoai.conf (upstream nanoai_next + cache_path + map $pw_partner_site_slug).

server_tokens off;
proxy_hide_header X-Powered-By;

gzip on;
gzip_comp_level 5;
gzip_min_length 256;
gzip_proxied any;
gzip_vary on;
gzip_types text/plain text/css text/xml application/json application/javascript application/xml image/svg+xml;

location /_next/static/ {
    include /etc/nginx/snippets/nanoai-abuse-guard.inc;
    proxy_pass http://nanoai_next;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header Connection "";
    proxy_set_header X-Real-IP $nanoai_client_ip;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    expires 1y;
    add_header Cache-Control "public, immutable";
}

location /pw-shop-runtime/ {
    include /etc/nginx/snippets/nanoai-abuse-guard.inc;
    proxy_pass http://nanoai_next;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header Connection "";
    proxy_set_header X-Real-IP $nanoai_client_ip;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-NanoAI-Edge 1;
    expires 1y;
    add_header Cache-Control "public, immutable";
}

location /api/fetch-image {
    include /etc/nginx/snippets/nanoai-abuse-guard.inc;
    proxy_pass http://nanoai_next;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header Connection "";
    proxy_set_header X-Real-IP $nanoai_client_ip;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_cache nanoai_fetch_image;
    proxy_cache_valid 200 1d;
    proxy_cache_key $scheme$host$request_uri;
    add_header X-Cache-Status $upstream_cache_status;
}

# Hỗ trợ làm bài: đọc ảnh rồi DeepSeek, Gemini Pro, có khi thêm GPT. Phải đứng trước location /.
location /ho-tro-lam-bai {
    include /etc/nginx/snippets/nanoai-abuse-guard.inc;
    proxy_pass http://nanoai_next;
    proxy_http_version 1.1;
    # Không chuyển Upgrade/WebSocket vào Next (CVE-2026-44578, SSRF qua upgrade handler; app không dùng WS).
    proxy_set_header Connection "";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $nanoai_client_ip;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-NanoAI-Edge 1;
    proxy_set_header X-Partner-Site-Slug $pw_partner_site_slug;

    proxy_connect_timeout 60;
    proxy_send_timeout 500;
    proxy_read_timeout 500;
    client_body_timeout 120;
    client_max_body_size 50M;
    proxy_buffer_size 128k;
    proxy_buffers 4 256k;
    proxy_busy_buffers_size 256k;
    proxy_temp_file_write_size 256k;
}

# Excel kho: file lớn + upsert/SEO lâu hơn request thường. Phải đứng trước location /.
location ~ ^/api/messaging/partners/[0-9a-fA-F-]+/inventory/import$ {
    include /etc/nginx/snippets/nanoai-abuse-guard.inc;
    proxy_pass http://nanoai_next;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $nanoai_client_ip;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-NanoAI-Edge 1;
    proxy_set_header X-Partner-Site-Slug $pw_partner_site_slug;
    proxy_request_buffering off;
    proxy_connect_timeout 60;
    proxy_send_timeout 600;
    proxy_read_timeout 600;
    client_body_timeout 300;
    client_max_body_size 100M;
    proxy_buffer_size 128k;
    proxy_buffers 4 256k;
    proxy_busy_buffers_size 256k;
    proxy_temp_file_write_size 256k;
}

location / {
    include /etc/nginx/snippets/nanoai-abuse-guard.inc;
    proxy_pass http://nanoai_next;
    proxy_http_version 1.1;
    # Không chuyển Upgrade/WebSocket vào Next (CVE-2026-44578, SSRF qua upgrade handler; app không dùng WS).
    proxy_set_header Connection "";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $nanoai_client_ip;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-NanoAI-Edge 1;
    proxy_set_header X-Partner-Site-Slug $pw_partner_site_slug;

    proxy_connect_timeout 300;
    proxy_send_timeout 300;
    proxy_read_timeout 300;
    client_max_body_size 50M;
    proxy_buffer_size 128k;
    proxy_buffers 4 256k;
    proxy_busy_buffers_size 256k;
    proxy_temp_file_write_size 256k;
}
