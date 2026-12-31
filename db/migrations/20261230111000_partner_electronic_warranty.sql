-- Migration: Electronic Serial Warranty Cards, QR Activation & 7-Step Technical Service Tickets
-- Isolated per tenant via partner_id.

create table if not exists public.messaging_partner_warranty_cards (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.messaging_partners(id) on delete cascade,
  order_id uuid null,
  inventory_id uuid null references public.messaging_partner_inventory(id) on delete set null,
  serial_number text not null,
  qr_lookup_token text not null unique,
  product_name text not null,
  sku text not null default '',
  model_code text not null default '',
  image_url text not null default '',
  customer_name text not null default '',
  customer_phone text not null default '',
  customer_phone_digits text not null default '',
  customer_email text not null default '',
  order_code text not null default '',
  warranty_months integer not null default 12 check (warranty_months >= 0),
  warranty_terms text not null default '',
  maintenance_interval_days integer null,
  status text not null default 'active'
    check (status in ('ready_to_activate', 'active', 'expired', 'voided')),
  purchased_at timestamptz null,
  activated_at timestamptz null,
  expires_at timestamptz null,
  next_maintenance_at timestamptz null,
  last_maintenance_notified_at timestamptz null,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (partner_id, serial_number)
);

create index if not exists idx_mp_warranty_cards_partner_created
  on public.messaging_partner_warranty_cards (partner_id, created_at desc);

create index if not exists idx_mp_warranty_cards_partner_phone
  on public.messaging_partner_warranty_cards (partner_id, customer_phone_digits);

create index if not exists idx_mp_warranty_cards_partner_serial_lower
  on public.messaging_partner_warranty_cards (partner_id, lower(serial_number));

create index if not exists idx_mp_warranty_cards_maintenance_due
  on public.messaging_partner_warranty_cards (partner_id, next_maintenance_at)
  where status = 'active' and next_maintenance_at is not null;

create table if not exists public.messaging_partner_warranty_tickets (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.messaging_partners(id) on delete cascade,
  warranty_card_id uuid null references public.messaging_partner_warranty_cards(id) on delete set null,
  ticket_code text not null,
  customer_name text not null,
  customer_phone text not null,
  customer_phone_digits text not null default '',
  customer_email text not null default '',
  customer_address text not null default '',
  product_name text not null,
  serial_number text not null default '',
  service_type text not null default 'warranty'
    check (service_type in ('warranty', 'paid_repair', 'maintenance')),
  receive_mode text not null default 'send_to_center'
    check (receive_mode in ('send_to_center', 'remote_support', 'onsite_visit')),
  status text not null default 'received'
    check (status in (
      'received',
      'diagnosing',
      'awaiting_approval',
      'repairing',
      'tested_ok',
      'returning',
      'completed',
      'cancelled'
    )),
  issue_description text not null,
  media_urls_json jsonb not null default '[]'::jsonb,
  diagnosis_note text not null default '',
  resolution_note text not null default '',
  replaced_parts_note text not null default '',
  estimated_cost_amount numeric(14, 2) not null default 0,
  technician_name text not null default '',
  return_tracking_code text not null default '',
  timeline_json jsonb not null default '[]'::jsonb,
  resolved_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (partner_id, ticket_code)
);

create index if not exists idx_mp_warranty_tickets_partner_created
  on public.messaging_partner_warranty_tickets (partner_id, created_at desc);

create index if not exists idx_mp_warranty_tickets_partner_status
  on public.messaging_partner_warranty_tickets (partner_id, status, created_at desc);

create index if not exists idx_mp_warranty_tickets_partner_phone
  on public.messaging_partner_warranty_tickets (partner_id, customer_phone_digits);
