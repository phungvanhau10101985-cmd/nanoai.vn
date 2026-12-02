# Include một lần trong server {} đang proxy về Node :3000.
error_page 429 @nanoai_rate_limited;

location @nanoai_rate_limited {
    internal;
    default_type application/json;
    charset utf-8;
    add_header Retry-After 60 always;
    add_header Cache-Control "no-store" always;
    return 429 $nanoai_rate_body;
}
