-- Migration: B2B RFQ & Corporate Quotations (PDF / Online link -> 1-click Order & SePay Deposit)
-- Isolated per tenant via partner_id.

create table if not exists public.messaging_partner_quotations (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.messaging_partners(id) on delete cascade,
  quote_number text not null,
  public_token text not null unique,
  status text not null default 'rfq_new'
    check (status in ('rfq_new', 'draft', 'sent', 'accepted', 'converted_order', 'rejected', 'expired')),
  source text not null default 'storefront_rfq'
    check (source in ('storefront_rfq', 'pdp_rfq', 'cart_rfq', 'chat_ai', 'admin_manual')),
  customer_name text not null default '',
  customer_phone text not null default '',
  customer_email text not null default '',
  company_name text not null default '',
  company_tax_code text not null default '',
  company_address text not null default '',
  customer_note text not null default '',
  admin_note text not null default '',
  currency text not null default 'VND',
  subtotal_amount numeric(14, 2) not null default 0,
  discount_amount numeric(14, 2) not null default 0,
  vat_percent numeric(5, 2) not null default 8,
  vat_amount numeric(14, 2) not null default 0,
  shipping_fee_amount numeric(14, 2) not null default 0,
  total_amount numeric(14, 2) not null default 0,
  deposit_percent numeric(5, 2) not null default 30,
  payment_terms text not null default '',
  delivery_terms text not null default '',
  warranty_terms text not null default '',
  valid_until timestamptz null,
  converted_order_id uuid null,
  attachment_urls_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (partner_id, quote_number)
);

create index if not exists idx_mp_quotations_partner_created
  on public.messaging_partner_quotations (partner_id, created_at desc);

create index if not exists idx_mp_quotations_partner_status
  on public.messaging_partner_quotations (partner_id, status, created_at desc);

create index if not exists idx_mp_quotations_phone
  on public.messaging_partner_quotations (partner_id, customer_phone);

create table if not exists public.messaging_partner_quotation_items (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references public.messaging_partner_quotations(id) on delete cascade,
  partner_id uuid not null references public.messaging_partners(id) on delete cascade,
  inventory_id uuid null references public.messaging_partner_inventory(id) on delete set null,
  sort_order integer not null default 0,
  sku text not null default '',
  product_name text not null,
  spec_summary text not null default '',
  unit_label text not null default 'Cái',
  image_url text not null default '',
  quantity integer not null default 1 check (quantity >= 1),
  unit_price numeric(14, 2) not null default 0,
  discount_amount numeric(14, 2) not null default 0,
  line_total numeric(14, 2) not null default 0,
  warranty_months integer null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_mp_quotation_items_quotation
  on public.messaging_partner_quotation_items (quotation_id, sort_order asc);
