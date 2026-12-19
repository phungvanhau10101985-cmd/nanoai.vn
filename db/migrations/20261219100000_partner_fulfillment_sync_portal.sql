-- Cổng nhận đồng bộ đơn đã gửi & trạng thái xử lý từ kho/đối tác (vd 188.com.vn → shop NanoAI).
-- Hợp đồng: contracts/partner-fulfillment-sync-v1.md

create table if not exists public.messaging_partner_fulfillment_sync_settings (
  partner_id uuid primary key references public.messaging_partners (id) on delete cascade,
  is_enabled boolean not null default true,
  source_name text not null default '188.com.vn',
  source_url text not null default '',
  source_url_masked text not null default '',
  cursor text,
  last_synced_at timestamptz,
  last_ok boolean,
  last_error text,
  last_stats jsonb,
  last_push_at timestamptz,
  last_push_ok boolean,
  last_push_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists messaging_partner_fulfillment_sync_enabled_idx
  on public.messaging_partner_fulfillment_sync_settings (is_enabled)
  where is_enabled = true and source_url <> '';

comment on table public.messaging_partner_fulfillment_sync_settings is
  'Cấu hình nhận cổng đơn đã gửi & trạng thái xử lý từ đối tác (vd 188.com.vn).';
