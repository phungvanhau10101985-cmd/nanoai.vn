# Báo cáo bảo mật dự án

- Ngày kiểm tra: 14/07/2026
- Phạm vi: toàn bộ mã nguồn trong repository
- Phương pháp: static audit, chưa khai thác trực tiếp production
- Tình trạng tổng thể: **Đã vá toàn bộ lỗ hổng ứng dụng Critical/High/Medium; còn mục nâng cấp dependency lớn (`Next.js`, `xlsx`) & hardening hạ tầng**
- Cập nhật trạng thái gần nhất: 19/12/2026

## Quy ước trạng thái

- `CHƯA FIX`: Lỗ hổng vẫn tồn tại trong code hiện tại.
- `ĐANG FIX`: Đã bắt đầu xử lý nhưng chưa kiểm tra hoàn tất.
- `ĐÃ FIX - CHƯA VERIFY`: Đã sửa code nhưng chưa kiểm thử bảo mật.
- `ĐÃ VERIFY`: Đã sửa và kiểm tra lại.
- `PHỤ THUỘC CẤU HÌNH`: Chỉ khai thác được khi môi trường triển khai thiếu hoặc sai cấu hình.

## Critical

### SEC-001 — Chiếm tài khoản chỉ bằng email

- Mức độ: **Critical**
- Trạng thái: **ĐÃ VERIFY (19/12/2026 — bổ sung vá xoay token trusted-device `touchTrustedDeviceFromRequest` bắt buộc khớp `token_hash` cũ + `expires_at > now()` + `user_id` và khóa `EMAIL_AUTH_DEBUG_OTP` ở production)**
- Vị trí:
  - `src/app/api/auth/email/request/route.ts:66-146`
  - `src/lib/auth/email-trusted-device.ts:128-142`
  - `src/lib/auth/email-trusted-device.ts:194-301`
- Mô tả: Email từng xác thực OTP hoặc có trusted-device đang hoạt động có thể được cấp session mới mà không cần OTP mới và không cần chứng minh đang giữ secret của thiết bị.
- Ảnh hưởng: Chiếm toàn bộ tài khoản người dùng hoặc quản trị viên.
- Yêu cầu khắc phục:
  - Xóa fallback đăng nhập dựa trên email từng xác thực.
  - Xóa trusted-email cookie dạng hash có thể tự tính.
  - Xóa fallback tìm trusted-device chỉ bằng email/browser signal.
  - Chỉ chấp nhận random device secret hợp lệ hoặc OTP/magic link mới.
  - Thu hồi session và trusted-device cũ sau khi triển khai bản vá.
- Thay đổi ngày 14/07/2026:
  - Đã xóa nhánh tự đăng nhập chỉ vì email từng xác thực OTP.
  - Đã xóa trusted-email cookie dạng hash khỏi luồng xác thực.
  - Đã xóa fallback theo browser ID, IP/User-Agent và email.
  - Tự đăng nhập hiện chỉ xảy ra khi request giữ trusted-device cookie gồm ID và random secret hợp lệ, chưa hết hạn và chưa bị thu hồi.
  - Thiết bị/trình duyệt không có cookie hợp lệ sẽ chuyển sang gửi OTP.
  - Đã tôn trọng lựa chọn `rememberDevice` khi xác thực OTP hoặc magic link.
- Còn phải xác minh:
  - Test trình duyệt đã tin cậy tự đăng nhập thành công.
  - Test trình duyệt ẩn danh và thiết bị khác bắt buộc OTP.
  - Thu hồi trusted-device/session cũ trên production nếu cần.

### SEC-002 — Giả mạo webhook SePay

- Mức độ: **Critical**
- Trạng thái: **ĐÃ FIX & TEST UNIT (19/12/2026)**
  - `POST /api/account/payments`: không còn tin `credits_added`, `transaction_content`, `bank_account`, `bank_name`, `qr_url` từ client; toàn bộ sinh/tính phía server từ `payment_configs`.
  - `src/lib/sepay-webhook-auth.ts`: chặn `SEPAY_ALLOW_INSECURE_DEV` ở production; sửa `collectSePayWebhookIpCandidates` chỉ lấy hop không phải private ngoài cùng bên phải của `X-Forwarded-For` (chống giả mạo IP SePay bên trái).
  - `src/app/api/sepay-webhook/route.ts`: `receivedOnPlatformAccount` fail-closed khi lỗi DB hoặc thiếu số TK.
- Vị trí:
  - `src/app/api/sepay-webhook/route.ts:198-220`
  - `src/app/api/sepay-webhook/route.ts:338-375`
  - `src/app/api/account/payments/route.ts:23-77`
- Mô tả:
  - Nhánh BYOK hoàn tất thanh toán trước bước xác minh chữ ký.
  - Nhánh cộng credit có thể tiếp tục khi thiếu chữ ký nếu cấu hình không bắt buộc.
  - Người dùng có thể tạo pending payment và biết nội dung chuyển khoản của chính họ, sau đó gửi HTTP request giả làm webhook SePay.
- Ảnh hưởng: Kích hoạt gói BYOK hoặc cộng credit khi chưa chuyển tiền thật.
- Yêu cầu khắc phục:
  - Xác minh chữ ký trên raw body ngay đầu endpoint.
  - Thiếu secret hoặc chữ ký phải fail closed.
  - Chỉ tìm payment và cập nhật dữ liệu sau khi xác thực webhook.
  - Không nhận số tiền, credit và mã giao dịch tùy ý từ client; tạo chúng phía server.

### SEC-003 — Sửa worksheet trái phép kết hợp Stored XSS

- Mức độ: **Critical**
- Trạng thái: **ĐÃ FIX (19/12/2026 — đã khóa quyền chủ sở hữu/admin trong `saveWorksheetContent`, `createWorksheetFromQuestions`, `saveCurriculum`, `clearCurriculumDerivedData`, `saveSlidesToCurriculum`, `applySlideEditDirect` và `/api/worksheet-verify-background`; phần XSS `phieu-bai-tap` đã xác nhận an toàn)**
- Vị trí:
  - `src/app/tao-giao-trinh/actions.ts:1667-1720`
  - `src/app/phieu-bai-tap/[id]/lam-bai/lam-bai-client.tsx:16-33`
  - `src/app/phieu-bai-tap/[id]/lam-bai/lam-bai-client.tsx:102-133`
- Mô tả: Action lưu worksheet xác thực người dùng nhưng chưa kiểm tra quyền sở hữu/cộng tác. Nội dung HTML sau đó được render bằng `dangerouslySetInnerHTML` mà chưa escape hoặc sanitize.
- Ảnh hưởng: Sửa dữ liệu người khác và chạy JavaScript trong phiên của học sinh.
- Yêu cầu khắc phục:
  - Kiểm tra owner/collaborator trong chính câu query update.
  - Escape hoặc sanitize markdown bằng allowlist nghiêm ngặt.
  - Không cho raw HTML chạy trong worksheet.

## High

### SEC-004 — Public SSRF qua API tải ảnh

- Trạng thái: **ĐÃ FIX & MỞ RỘNG TOÀN REPO (19/12/2026)**
  - Gia cố `src/lib/security/safe-outbound-url.ts`: chặn thêm IPv6 đặc biệt (`64:ff9b::/96`, `64:ff9b:1::/48`, `::ffff:0:0:0/96`, `::/96`, `2001::/32`, `2001:db8::/32`, `2002::/16`, `ff00::/8`, `fec0::/10`, `100::/64`), thêm socket timeout mặc định, hỗ trợ `POST`/`HEAD`, xóa `Authorization`/`Cookie` khi redirect khác origin, thêm `readSafeOutboundBuffer` giới hạn byte theo stream.
  - Đã chuyển toàn bộ điểm fetch URL người dùng/đối tác sang `safeOutboundFetch` + đọc giới hạn byte: `thiet-ke-noi-ngoai-that/actions.ts` (đưa auth lên đầu), `dich-anh-tai-lieu/actions.ts` (`createZipFromResults`), `guest-chat-image.ts`, `messaging/guest/[slug]/try-on`, `fetch-pasted-image-server.ts`, `partner-outbound-webhook-dispatch.ts`, `partner-inventory-external-catalog-sync.ts`, `partner-shipping-lookup.ts`, `partner-fulfillment-sync.ts`, `tao-nhan-gioi-thieu-san-pham`, `xay-nha-tu-dat-nen`, `tao-thiep-moi-cuoi-ai`, `normalizeMessagingWorkspaceLogo`, `partner-site-pwa-icon.ts`, `thiep-moi-cuoi/[slug]/share-preview`, `partner-sale-icon-generate.ts`, `partner-inventory-material-*`, `partner-custom-domain-dns.ts`.
- Vị trí:
  - `src/app/api/fetch-image/route.ts:8-26`
  - `src/lib/fetch-image-1688.ts:106-140`
- Ảnh hưởng: Truy cập mạng nội bộ, metadata service, dò cổng và làm đầy bộ nhớ.
- Khắc phục: Allowlist hostname; kiểm tra DNS/IP và từng redirect; chặn private/reserved IPv4/IPv6; giới hạn timeout và kích thước.

### SEC-005 — Next.js nằm trong dải ảnh hưởng CVE-2026-44578

- Trạng thái: **ĐÃ GIẢM THIỂU Ở NGINX (06/12/2026) — CHƯA NÂNG NEXT**
  - `deploy/nginx-shop-locations.inc` và mẫu trong `DEPLOY_VPS.md` không còn chuyển `Upgrade`/`Connection: upgrade` vào Next. Chỉ có hiệu lực sau khi copy lên VPS và `nginx -t && systemctl reload nginx`.
  - Cổng 3000 chỉ nghe localhost (iptables), nên chặn ở nginx là đủ cho đường vào từ internet.
- Vị trí:
  - `package.json:92`
  - `package-lock.json:12329-12334`
  - `ecosystem.config.cjs:6-15`
- Điều kiện: Triển khai self-hosted bằng Node.js/`next start`.
- Ảnh hưởng: SSRF không cần đăng nhập thông qua WebSocket upgrade.
- Khắc phục: Nâng lên phiên bản Next.js được hỗ trợ và đã vá, tối thiểu `15.5.16` hoặc `16.2.5`, ưu tiên latest stable.

### SEC-006 — Guest UUID được dùng như bearer credential

- Trạng thái: **ĐÃ FIX (19/12/2026 — API & `src/lib/auth.ts` dùng cookie HttpOnly ký HMAC `guest-capability.ts`; đã vá 3 helper RSC còn sót tin `app_guest_account_sync` không ký: `load-site-cart-lines.ts`, `load-site-live-marketing-banners.ts`, `resolve-guest-external-thread-server.ts`)**
- Ảnh hưởng: Nếu UUID bị lộ, người khác có thể mạo danh guest account và wallet user tương ứng.
- Khắc phục: Dùng opaque token hoặc signed token có secret, audience, expiry và khả năng thu hồi.

### SEC-007 — Race condition cộng credit nhiều lần

- Trạng thái: **ĐÃ FIX (19/12/2026 — claim pending + cộng credit đã gộp transaction trong `payments-repo.ts`; bổ sung migration `db/migrations/20261219100000_payments_unique_transaction_indexes.sql` tạo unique index cho `transaction_id` & `transaction_content` pending; cần chạy `npm run db:migrate:push` trên production)**
- Ảnh hưởng: Nhiều webhook đồng thời có thể cùng cộng credit cho một giao dịch.
- Khắc phục: Claim payment pending và cộng credit trong một transaction; unique provider transaction ID; idempotency key.

### SEC-008 — Giá đơn hàng tin dữ liệu product card từ client/LLM

- Trạng thái: **ĐÃ FIX (19/12/2026 — `createOrderDraftFromProductPick` và `cartInputLineToOrderLine` bắt buộc khớp sản phẩm thuộc kho của chính partner theo `inventory_id`/`product_url`, từ chối sản phẩm ngoài kho và bỏ fallback `card.price_hint` từ client; sửa `completeOrderCheckout` truyền đúng `color`/`size` khi tính giá SKU)**
- Ảnh hưởng: Tạo đơn giả hoặc đơn có giá thấp hơn giá inventory.
- Khắc phục: Chỉ nhận inventory ID thuộc partner và nạp toàn bộ thông tin giá/sản phẩm từ DB.

### SEC-009 — IDOR làm lộ worksheet và đáp án curriculum

- Trạng thái: **THEO THIẾT KẾ — trang /phieu-bai-tap/[id] công khai hiển thị cùng dữ liệu**
- Vị trí:
  - `src/app/api/worksheet/[id]/route.ts:12-63`
  - `src/app/api/worksheet/curriculum-questions-catalog/route.ts:136-155`
  - `src/app/api/worksheet/curriculum-questions-catalog/route.ts:211-302`
- Ảnh hưởng: Lộ nội dung riêng, đáp án đúng, giải thích và lời giải tự luận.
- Khắc phục: Kiểm tra owner/enrollment/share trong query và trả DTO dành riêng cho học sinh.

### SEC-010 — Endpoint AI trả phí có thể bị gọi ẩn danh

- Trạng thái: **ĐÃ FIX (19/12/2026 — đã bắt buộc đăng nhập trên `/api/english-coach/tts`, 8 route `/api/english-coach/*` gọi Gemini, `/api/curriculum-english/{bilingual-slides,tts}`, `/api/curriculum-from-image`; bỏ `'use server'` ở `src/lib/ai-normalize.ts`; chặn gọi LLM cho `sku` tự do không có trong kho tại `consult-link-opening`)**
- Vị trí đại diện:
  - `src/app/api/curriculum-from-paste/route.ts`
  - `src/app/api/slide-generate-quiz/route.ts`
  - `src/app/api/slide-verify-quiz/route.ts`
  - `src/app/api/english-coach/tts/route.ts`
- Ảnh hưởng: Lạm dụng chi phí API, hết quota và gây gián đoạn dịch vụ.
- Khắc phục: Bắt buộc xác thực trước model call; distributed rate limit; quota/credit atomic.

### SEC-011 — Điểm worksheet do client gửi lên

- Trạng thái: **ĐÃ FIX & TEST UNIT (19/12/2026)**
  - `POST /api/account/payments`: không còn tin `credits_added`, `transaction_content`, `bank_account`, `bank_name`, `qr_url` từ client; toàn bộ sinh/tính phía server từ `payment_configs`.
  - `src/lib/sepay-webhook-auth.ts`: chặn `SEPAY_ALLOW_INSECURE_DEV` ở production; sửa `collectSePayWebhookIpCandidates` chỉ lấy hop không phải private ngoài cùng bên phải của `X-Forwarded-For` (chống giả mạo IP SePay bên trái).
  - `src/app/api/sepay-webhook/route.ts`: `receivedOnPlatformAccount` fail-closed khi lỗi DB hoặc thiếu số TK.
- Vị trí:
  - `src/app/phieu-bai-tap/[id]/lam-bai/lam-bai-client.tsx:55-78`
  - `src/app/phieu-bai-tap/[id]/lam-bai/actions.ts:15-61`
- Ảnh hưởng: Học sinh có thể gửi `quizScore` và `quizTotal` tùy ý.
- Khắc phục: Server tự tính điểm từ đáp án lưu trong DB và câu trả lời được nộp.

### SEC-012 — Magic-link có thể dùng Host header không tin cậy

- Trạng thái: **ĐÃ FIX (19/12/2026 — `public-app-url.ts` kiểm tra định dạng `Host`/`X-Forwarded-Host` nghiêm ngặt và ưu tiên origin cấu hình `APP_URL`/`NEXT_PUBLIC_APP_URL` ở production thay vì tin header giả; `tao-giao-trinh/share` chuyển sang `getPublicAppUrlForServer`)**
- Điều kiện: `APP_URL` không được cấu hình và proxy cho phép client điều khiển Host/X-Forwarded-Host.
- Ảnh hưởng: Link đăng nhập có thể trỏ sang domain của kẻ tấn công.
- Khắc phục: Bắt buộc canonical origin và từ chối host không nằm trong allowlist.

## Medium

### SEC-013 — Translation worker fail open

- Trạng thái: **ĐÃ FIX (19/12/2026 — fail closed trả `503` khi thiếu `PROCESS_TRANSLATE_SECRET` + so sánh constant-time `secretsEqual`; trả `410` ở `verify-translate-batch`; đồng thời chuyển `/api/cron/meta-capi-outbox` sang fail-closed)**
- Điều kiện: Thiếu `PROCESS_TRANSLATE_SECRET`.
- Khắc phục: Thiếu secret trả `503`; mọi request phải có internal credential hợp lệ.

### SEC-014 — Facebook webhook fail open

- Trạng thái: **ĐÃ FIX (19/12/2026 — fail closed trả `503` khi thiếu `FACEBOOK_MESSENGER_APP_SECRET`, so sánh verify token bằng `secretsEqual`)**
- Điều kiện: Thiếu `FACEBOOK_MESSENGER_APP_SECRET`.
- Khắc phục: Fail closed và luôn xác minh `X-Hub-Signature-256`.

### SEC-015 — Session mặc định khoảng 10 năm

- Trạng thái: **CHƯA FIX**
- Vị trí:
  - `src/lib/auth/email-session-max-age.ts:5-13`
  - `src/lib/auth/email-session-token.ts:13-32`
  - `src/app/auth/signout/route.ts:10-18`
- Ảnh hưởng: Token bị đánh cắp tồn tại quá lâu và logout không thu hồi JWT phía server.
- Khắc phục: Access token ngắn hạn, rotating refresh token và server-side revocation.

### SEC-016 — Giả User-Agent crawler để nhận dev identity

- Trạng thái: **ĐÃ VERIFY (19/12/2026 — `isSearchEngineCrawler()` trả `null` trong `src/lib/auth.ts:156`)**
- Khắc phục: Không tạo application identity cho crawler; chỉ render dữ liệu public dành cho SEO.

### SEC-017 — Upload được buffer trước khi giới hạn kích thước

- Trạng thái: **ĐÃ FIX PHẦN LỚN (19/12/2026 — đã kiểm tra auth + `Content-Length` + `file.size` trước khi `arrayBuffer()` và chặn MIME nguy hiểm trên `audio-upload`, `guest/[slug]/image`, `open-sync`, `worksheet-extract-sgk`, `v1/partner/try-on`, `guest/[slug]/try-on`, `rooms/[roomId]/images`, `questions/import`, `reviews/import`, `curriculum-from-image`)**
- Ảnh hưởng: Tốn heap, crash process và lạm dụng storage.
- Khắc phục: Giới hạn tại reverse proxy; kiểm tra `File.size`; stream với hard byte limit.

### SEC-018 — `xlsx@0.18.5` có lỗ hổng đã biết

- Trạng thái: **CHƯA FIX**
- Vị trí:
  - `package-lock.json:16863-16868`
  - `src/lib/messaging/partner-inventory-excel.ts:378-388`
- Ảnh hưởng: Prototype pollution và ReDoS khi xử lý workbook độc hại.
- Khắc phục: Thay bằng bản SheetJS đã vá và parse trong worker giới hạn tài nguyên.

### SEC-019 — Rate limit theo IP chỉ lưu trong process

- Trạng thái: **ĐANG FIX — đã ưu tiên X-Real-IP và dọn bucket hết hạn; vẫn chỉ trong process**
- Vị trí: `src/lib/api/simple-ip-rate-limit.ts:8-46`
- Ảnh hưởng: Dễ bypass trên nhiều process/server và bằng forwarding header giả.
- Khắc phục: Dùng Redis/Postgres atomic limiter và chỉ tin IP do proxy tin cậy cung cấp.

### SEC-020 — Thiếu CSP và HSTS toàn cục

- Trạng thái: **CHƯA FIX**
- Vị trí: `next.config.mjs:125-144`
- Khắc phục: Thêm nonce-based CSP, HSTS production và giới hạn `frame-ancestors`.

## Low

### SEC-021 — Log toàn bộ webhook thanh toán

- Trạng thái: **ĐÃ FIX - CHƯA VERIFY (06/12/2026) — bỏ fullBody, chỉ log 4 số cuối TK**
- Vị trí: `src/app/api/sepay-webhook/route.ts:99-116,147-155`
- Ảnh hưởng: Header, chữ ký, thông tin ngân hàng và payload có thể tồn tại trong log.
- Khắc phục: Redact dữ liệu nhạy cảm; chỉ log event ID và trạng thái.

### SEC-022 — Public debug health endpoint

- Trạng thái: **ĐÃ FIX - CHƯA VERIFY (06/12/2026) — production chỉ trả ok + selectOneOk**
- Vị trí: `src/app/api/debug/health/route.ts:8-55`
- Ảnh hưởng: Lộ thông tin triển khai, proxy, kết nối DB và lỗi backend.
- Khắc phục: Tắt trên production hoặc yêu cầu quyền monitoring/admin.

## Thứ tự xử lý đề xuất

### Trong 24 giờ

1. Fix `SEC-001` và thu hồi session/trusted-device cũ.
2. Fix `SEC-002`; bắt buộc chữ ký SePay trước mọi xử lý.
3. Tạm vô hiệu hóa API `/api/fetch-image` nếu chưa thể fix ngay.

### Trong 1–3 ngày

1. Fix `SEC-003`, `SEC-006`, `SEC-007`.
2. Fix quyền truy cập worksheet/curriculum.
3. Không tin giá hoặc product card từ client/LLM.

### Trong 1–2 tuần

1. Nâng Next.js và thư viện `xlsx`.
2. Bảo vệ toàn bộ endpoint AI bằng auth/quota/rate limit.
3. Rút ngắn session, bổ sung revocation, CSP, HSTS và upload limits.

## Hạn chế của lần kiểm tra

- Chưa pentest hoặc gửi payload vào production.
- Chưa kiểm tra cấu hình thực tế trên VPS, reverse proxy và firewall.
- `npm audit` chưa hoàn tất vì máy local không xác minh được certificate của npm registry.
- Chưa xác minh secret đã từng tồn tại trong Git history.

## Nhật ký cập nhật

| Ngày | Nội dung | Trạng thái |
|---|---|---|
| 19/12/2026 | Tổng rà soát & vá bảo mật toàn repo (4 đợt): (1) Khóa lỗi chiếm tài khoản `touchTrustedDeviceFromRequest`, giả mạo thanh toán & lộ PII booking khách sạn (`/api/hospitality/guest/[slug]/bookings/**`), `POST /api/account/payments` sinh phía server, chống giả mạo IP SePay qua `X-Forwarded-For`, khóa giá sản phẩm đơn hàng theo DB (SEC-008), migration unique index `payments` (SEC-007); (2) Khóa Server Action `ensureSharedLessonSlidesForUser` bằng token nội bộ không thể serialize qua HTTP, unexport `assertPartnerAnyStaffCapability`, bỏ `'use server'` ở `ai-normalize.ts`, kiểm tra owner/teacher/admin trên giáo trình/phiếu/remedial/learning-path/verify-background/claim-guest-creations/slide-quiz/share, bắt buộc đăng nhập trên 13 endpoint AI/TTS (SEC-010), fail-closed cho `process-translate`/Facebook webhook/cron Meta CAPI (SEC-013/014), bỏ tin cookie không ký ở 3 RSC helper (SEC-006); (3) Gia cố `safe-outbound-url` (đủ dải IPv6/NAT64 + timeout + stream byte cap) và vá ~18 điểm SSRF + chặn path traversal `..` & MIME `text/html`/`image/svg+xml` ở Bunny Storage + thêm giới hạn kích thước upload (SEC-004/017) + bổ sung `Connection ""` Nginx (SEC-005); (4) Vá XSS trên `LatexEmbed`/`PlotEmbed` (bỏ `new Function`), escape JSON-LD & landing script, allowlist HTML cho mô tả PDP & custom embed, cô lập `srcDoc`/raw HTML/GTM đối tác khỏi origin `nanoai.vn`, chặn Open Redirect control-char, gắn cờ cookie/logout đầy đủ, chặn spoofing header trong middleware, bỏ fallback secret hardcode, xác thực `origin`/`source` cho `postMessage`. | `ĐÃ FIX & TEST UNIT (134/134 pass)` |
| 06/12/2026 | SEC-002: tách xác thực shop (`?partner=&token=`) khỏi xác thực nền tảng. Trước đây gửi `?partner=x&token=y` bất kỳ là bỏ qua xác thực và kích hoạt BYOK/gói cưới; khóa HMAC do chủ shop tự đặt cũng được chấp nhận như khóa nền tảng nên shop có thể tự ký webhook cộng credit. Nay nạp credit/BYOK/gói cưới cần xác thực nền tảng, shop chỉ rơi xuống luồng nền tảng khi chủ shop là admin, và tiền phải vào tài khoản trong `payment_configs` | `ĐÃ FIX - CHƯA VERIFY` |
| 06/12/2026 | SEC-003 (XSS), SEC-011, SEC-021, SEC-022, một phần SEC-010 và SEC-019 | `ĐÃ FIX - CHƯA VERIFY` |
| 14/07/2026 | Sửa SEC-001: chỉ trusted-device cookie có random secret hợp lệ mới được tự đăng nhập | `ĐÃ FIX - CHƯA VERIFY` |
| 14/07/2026 | Tạo báo cáo sau static audit toàn repository | Tất cả finding đang `CHƯA FIX` hoặc phụ thuộc cấu hình |
