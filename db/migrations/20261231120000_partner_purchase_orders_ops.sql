-- Quản lý đơn đặt và gửi — đồng bộ 100% tính năng & UI/UX từ 188.com.vn sang nanoai.vn.
-- Additive & idempotent, multi-tenant theo partner_id.

-- 1. Cho phép tạo đơn thủ công Zalo / Facebook / ngoài mà không bắt buộc phải có conversation_id.
alter table public.messaging_partner_orders
  alter column conversation_id drop not null;

-- 2. Mở rộng bảng đơn hàng cho quy trình đặt hàng TQ / đóng gói / ghi chú / tag / đồng bộ nguồn ngoài.
alter table public.messaging_partner_orders
  add column if not exists order_channel text not null default 'web',
  add column if not exists external_source_id uuid null,
  add column if not exists external_ref text null,
  add column if not exists admin_notes text not null default '',
  add column if not exists purchase_note text null,
  add column if not exists admin_tags text null,
  add column if not exists admin_tag_stamps jsonb null,
  add column if not exists shipping_weight_grams int null,
  add column if not exists packing_seq int null,
  add column if not exists packing_seq_date date null,
  add column if not exists shipped_at timestamptz null,
  add column if not exists returned_at timestamptz null,
  add column if not exists cancelled_at timestamptz null,
  add column if not exists cancelled_reason text null;

-- 3. Mở rộng dòng sản phẩm trong đơn cho mã đơn TQ, mã VC TQ, trạng thái mua/nhận/đóng gói, search_text.
alter table public.messaging_partner_order_lines
  add column if not exists shop_name_chinese_snapshot text null,
  add column if not exists short_ems_name_snapshot text null,
  add column if not exists weight_grams_snapshot int null,
  add column if not exists tq_order_no text null,
  add column if not exists tq_tracking_no text null,
  add column if not exists tq_order_at timestamptz null,
  add column if not exists tq_tracking_at timestamptz null,
  add column if not exists out_of_stock_at timestamptz null,
  add column if not exists purchase_status text null,
  add column if not exists purchased_at timestamptz null,
  add column if not exists received_at timestamptz null,
  add column if not exists packing_at timestamptz null,
  add column if not exists search_text text null;

-- 4. Đảm bảo mọi đơn cũ chưa có dòng trong messaging_partner_order_lines đều có ít nhất 1 dòng.
insert into public.messaging_partner_order_lines (
  order_id, product_inventory_id, product_name, product_image_url, product_url,
  unit_price, quantity, line_subtotal, variant_color, variant_size, variant_image_urls, note, sort_order,
  fulfillment_source, source_platform, source_url,
  created_at, updated_at
)
select
  o.id,
  o.product_inventory_id,
  coalesce(o.product_name, ''),
  coalesce(o.product_image_url, ''),
  coalesce(o.product_url, ''),
  coalesce(o.unit_price, 0),
  greatest(1, least(99, coalesce(o.quantity, 1))),
  coalesce(o.subtotal_amount, coalesce(o.unit_price, 0) * greatest(1, least(99, coalesce(o.quantity, 1)))),
  coalesce(o.variant_color, ''),
  coalesce(o.variant_size, ''),
  coalesce(o.variant_image_urls, ''),
  coalesce(o.note, ''),
  0,
  coalesce(nullif(o.fulfillment_source, ''), 'vietnam'),
  o.source_platform,
  coalesce(o.product_url, ''),
  coalesce(o.created_at, now()),
  coalesce(o.updated_at, now())
from public.messaging_partner_orders o
where not exists (
  select 1 from public.messaging_partner_order_lines l where l.order_id = o.id
);

-- 5. Danh sách tag cố định theo từng shop (partner_id).
create table if not exists public.messaging_partner_order_tag_options (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.messaging_partners (id) on delete cascade,
  name text not null,
  sort_order int not null default 0,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists uq_mp_order_tag_options_partner_lower_name
  on public.messaging_partner_order_tag_options (partner_id, lower(name));

-- 6. Kết nối nguồn đơn ngoài (cổng xuất đơn đã cọc, multi-tenant theo partner_id).
create table if not exists public.messaging_partner_external_order_sources (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.messaging_partners (id) on delete cascade,
  name text not null default '',
  kind text not null default 'nanoai',
  url text not null,
  enabled boolean not null default true,
  shop_name text null,
  cursor text null,
  last_synced_at timestamptz null,
  last_ok boolean null,
  last_error text null,
  last_stats text null,
  outbound_token text null unique,
  outbound_enabled boolean not null default true,
  outbound_rotated_at timestamptz null,
  outbound_last_access_at timestamptz null,
  last_push_at timestamptz null,
  last_push_ok boolean null,
  last_push_error text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_mp_external_order_sources_partner
  on public.messaging_partner_external_order_sources (partner_id, created_at desc);

-- 7. Vector ảnh (Gemini Embedding) phục vụ tìm đơn bằng ảnh & theo nghĩa.
create table if not exists public.messaging_partner_order_image_vectors (
  id bigserial primary key,
  image_url text not null unique,
  vector bytea null,
  model_version text not null,
  attempts int not null default 0,
  error text null,
  updated_at timestamptz not null default now()
);

-- 8. Lịch sử sửa đơn chi tiết (popup Chi tiết / Lịch sử chỉnh sửa).
create table if not exists public.messaging_partner_order_revisions (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.messaging_partners (id) on delete cascade,
  order_id uuid not null references public.messaging_partner_orders (id) on delete cascade,
  edited_by_user_id uuid null,
  edited_by_label text not null default '',
  summary text not null default '',
  changes_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_mp_order_revisions_partner_order
  on public.messaging_partner_order_revisions (partner_id, order_id, created_at desc);

-- 9. Chỉ mục tăng tốc lọc & tìm kiếm bảng Quản lý đơn đặt và gửi.
create index if not exists idx_mp_orders_partner_channel
  on public.messaging_partner_orders (partner_id, order_channel);
create index if not exists idx_mp_orders_partner_packing_seq
  on public.messaging_partner_orders (partner_id, packing_seq_date, packing_seq)
  where packing_seq is not null;
create unique index if not exists uq_mp_orders_partner_external_ref
  on public.messaging_partner_orders (partner_id, external_source_id, external_ref)
  where external_source_id is not null and external_ref is not null;
create index if not exists idx_mp_order_lines_tq_order_no
  on public.messaging_partner_order_lines (tq_order_no)
  where tq_order_no is not null and tq_order_no <> '';
create index if not exists idx_mp_order_lines_tq_tracking_no
  on public.messaging_partner_order_lines (tq_tracking_no)
  where tq_tracking_no is not null and tq_tracking_no <> '';
create index if not exists idx_mp_order_lines_received_at
  on public.messaging_partner_order_lines (received_at)
  where received_at is not null;
create index if not exists idx_mp_order_lines_order_purchase_status
  on public.messaging_partner_order_lines (order_id, purchase_status);

-- 10. Cho phép cột ems_shipping_records.cod_edited_at nếu chưa có (phục vụ lọc tag «Sửa COD» theo ngày).
alter table if exists public.messaging_partner_ems_shipping_records
  add column if not exists cod_edited_at timestamptz null;
