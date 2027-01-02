-- Thông tin đầy đủ của sản phẩm ở trang nguồn (Vipomall, PandaMall) và chữ đọc trên ảnh gốc.
-- Chỉ AI tư vấn đọc. Không hiện web shop, không vào tìm kiếm.

alter table public.messaging_partner_inventory
  add column if not exists source_info_json jsonb,
  add column if not exists source_specs_done_at timestamptz,
  add column if not exists source_ocr_done_at timestamptz,
  add column if not exists source_rescanned_at timestamptz,
  add column if not exists source_rescan_status text,
  add column if not exists source_rescan_attempted_at timestamptz,
  add column if not exists source_rescan_error text;

comment on column public.messaging_partner_inventory.source_info_json is
  'Thông số, cân nặng mã hàng (kg, cả bao bì), mô tả và chữ trên ảnh lấy từ trang nguồn. Ghi lúc cào, lúc bản địa hóa ảnh và lúc quét lại.';
comment on column public.messaging_partner_inventory.source_specs_done_at is
  'Đã lưu đủ thông số của trang nguồn lúc nào (lúc cào, lúc quét lại, hoặc web shop gửi sang).';
comment on column public.messaging_partner_inventory.source_ocr_done_at is
  'Đã đọc hết chữ trên mọi ảnh gốc lúc nào. Có cả hai dấu thì chat không quét lại nữa.';
comment on column public.messaging_partner_inventory.source_rescanned_at is
  'Đã quét lại dữ liệu nguồn lúc nào. Có giá trị thì chat không quét lại nữa.';
comment on column public.messaging_partner_inventory.source_rescan_status is
  'running | done | failed | queued. queued: Vipomall không có mã này, chờ tiến trình nền mở PandaMall.';
comment on column public.messaging_partner_inventory.source_rescan_attempted_at is
  'Lần thử quét gần nhất. Hỏng thì 24 giờ sau mới thử lại.';
comment on column public.messaging_partner_inventory.source_rescan_error is
  'Lý do lần quét gần nhất không xong.';

create index if not exists idx_messaging_partner_inventory_source_rescan_queued
  on public.messaging_partner_inventory (source_rescan_attempted_at)
  where source_rescan_status = 'queued';
