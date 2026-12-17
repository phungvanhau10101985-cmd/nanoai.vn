-- Cổng xuất đơn đã cọc cho hệ thống ngoài (vd 188.com.vn kéo về trang Quản lý đơn đặt và gửi).
-- Hợp đồng: contracts/deposited-orders-export-v1.md
-- Mỗi shop 1 link bí mật: chỉ lưu sha256(token) để tra; bản niêm (vault) để chủ shop xem lại link.

create table if not exists public.messaging_partner_order_export_settings (
  partner_id uuid primary key references public.messaging_partners (id) on delete cascade,
  is_enabled boolean not null default true,
  token_hash text not null,
  token_sealed text,
  token_hint text not null default '',
  created_at timestamptz not null default now(),
  rotated_at timestamptz not null default now(),
  last_access_at timestamptz,
  updated_at timestamptz not null default now()
);

create unique index if not exists messaging_partner_order_export_settings_token_hash_uidx
  on public.messaging_partner_order_export_settings (token_hash);

-- Trang xuất đọc theo (partner_id, updated_at) tăng dần.
create index if not exists messaging_partner_orders_partner_updated_idx
  on public.messaging_partner_orders (partner_id, updated_at, id);

comment on table public.messaging_partner_order_export_settings is
  'Link cổng xuất đơn đã cọc theo shop (GET /api/shop-orders/export/<token>).';
