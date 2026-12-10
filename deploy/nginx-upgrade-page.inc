# Trang nâng cấp khi upstream (PM2/Node :3000) tạm dừng lúc deploy — thay 502 mặc định của nginx.
# Include một lần trong server { } đang proxy về Node :3000.
error_page 502 503 504 =503 /__nanoai_upgrade.html;

location = /__nanoai_upgrade.html {
    internal;
    if ($request_uri ~* "^/api/") {
        rewrite ^ /__nanoai_upgrade_api last;
    }
    alias /var/www/html/nanoai-upgrade.html;
    default_type text/html;
    charset utf-8;
    add_header Retry-After 30 always;
    add_header Cache-Control "no-store, no-cache, must-revalidate" always;
}

location = /__nanoai_upgrade_api {
    internal;
    default_type application/json;
    charset utf-8;
    add_header Retry-After 30 always;
    add_header Cache-Control "no-store, no-cache, must-revalidate" always;
    return 503 '{"error":"Hệ thống đang nâng cấp tối ưu trải nghiệm. Vui lòng quay lại sau ít phút.","upgrading":true}';
}
