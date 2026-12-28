-- Chương trình nhắc khách (giỏ chưa đặt / đơn chưa cọc). Mặc định TẮT cho từng shop.

alter table public.messaging_partner_email_send_settings
  add column if not exists customer_reminders_enabled boolean not null default false,
  add column if not exists deposit_offer_percent numeric(5, 2) not null default 10,
  add column if not exists deposit_offer_max_amount numeric(14, 2) not null default 150000;

alter table public.messaging_partner_orders
  add column if not exists deposit_offer_amount numeric(14, 2) not null default 0,
  add column if not exists deposit_offer_expires_at timestamptz,
  add column if not exists deposit_offer_applied_at timestamptz;

comment on column public.messaging_partner_orders.deposit_offer_amount is
  'Ưu đãi cọc sớm: trừ vào tiền còn lại khi nhận hàng nếu cọc trước deposit_offer_expires_at; không đổi tiền cọc / QR.';

create table if not exists public.messaging_partner_reminder_log (
  id bigint generated always as identity primary key,
  partner_id uuid not null references public.messaging_partners (id) on delete cascade,
  flow text not null check (flow in ('cart', 'deposit')),
  subject_key text not null,
  step int not null,
  recipient_email text not null,
  identity_key text null,
  order_id uuid null references public.messaging_partner_orders (id) on delete set null,
  grant_id uuid null,
  variant text not null default 'none' check (variant in ('none', 'offer', 'wallet', 'holdout')),
  offer_amount numeric(14, 2) not null default 0,
  offer_expires_at timestamptz null,
  status text not null default 'sending' check (status in ('sending', 'sent', 'failed')),
  attempts int not null default 1,
  is_backlog boolean not null default false,
  created_at timestamptz not null default now(),
  sent_at timestamptz null,
  unique (partner_id, flow, subject_key, step)
);

create index if not exists idx_partner_reminder_log_recipient
  on public.messaging_partner_reminder_log (partner_id, recipient_email, created_at desc);
create index if not exists idx_partner_reminder_log_identity
  on public.messaging_partner_reminder_log (partner_id, flow, identity_key);
create index if not exists idx_partner_orders_awaiting_deposit
  on public.messaging_partner_orders (partner_id, created_at desc)
  where status = 'awaiting_payment';

comment on table public.messaging_partner_reminder_log is
  'Nhật ký nhắc giỏ / nhắc cọc — ghi TRƯỚC khi gửi để không gửi trùng.';

alter table public.messaging_partner_reminder_log enable row level security;
