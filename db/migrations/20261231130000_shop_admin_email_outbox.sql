-- Email báo quản trị shop (khách để số, nhờ lên đơn, đơn quá hạn): thư lỗi chờ gửi lại, thư gộp chờ đủ 30 phút,
-- và dấu thư đã đi (không giữ nội dung) để biết thư sau có cần gộp không.
create table if not exists public.messaging_shop_admin_email_outbox (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.messaging_partners (id) on delete cascade,
  conversation_id uuid,
  message_id uuid,
  -- Cùng khách, cùng việc. Trong 30 phút sau một thư đã đi thì gộp các tin sau vào một thư.
  group_key text,
  dedupe_key text not null,
  to_email text not null,
  from_name text not null default '',
  subject text not null,
  body_text text not null default '',
  body_html text not null default '',
  -- Đường dẫn trong raw_payload của tin khách, gửi được thì đặt thành true.
  sent_mark text[],
  -- Đã có quản trị khác nhận được thư này.
  others_delivered boolean not null default false,
  -- Thư gộp các tin khách nhắn thêm sau thư đầu.
  is_followup boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'sent', 'dead', 'merged')),
  attempts int not null default 0,
  last_error text not null default '',
  next_retry_at timestamptz not null default now() + interval '1 minute',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (dedupe_key, to_email)
);

create index if not exists messaging_shop_admin_email_outbox_retry_idx
  on public.messaging_shop_admin_email_outbox (next_retry_at)
  where status = 'pending';

create index if not exists messaging_shop_admin_email_outbox_group_idx
  on public.messaging_shop_admin_email_outbox (group_key, sent_at desc)
  where group_key is not null;

comment on table public.messaging_shop_admin_email_outbox is
  'Email báo quản trị shop: chờ gửi lại, chờ gộp, và dấu đã gửi.';
