-- Migration: Additive B2B / Industrial Machinery & MRO columns on inventory & orders
-- 100% backward-compatible: existing fashion / hotel / food rows keep safe defaults.

alter table public.messaging_partner_inventory
  add column if not exists pricing_mode text not null default 'fixed',
  add column if not exists unit_label text null,
  add column if not exists min_order_qty integer not null default 1,
  add column if not exists order_step_qty integer not null default 1,
  add column if not exists price_tiers_json jsonb null,
  add column if not exists vat_mode text null,
  add column if not exists warranty_months integer null,
  add column if not exists warranty_terms text null,
  add column if not exists maintenance_interval_days integer null,
  add column if not exists shipping_profile text not null default 'standard',
  add column if not exists power_spec text null,
  add column if not exists attachments_json jsonb null,
  add column if not exists compatible_skus_json jsonb null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'messaging_partner_inventory_pricing_mode_chk'
  ) then
    alter table public.messaging_partner_inventory
      add constraint messaging_partner_inventory_pricing_mode_chk
      check (pricing_mode in ('fixed', 'quote_only', 'hybrid'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'messaging_partner_inventory_shipping_profile_chk'
  ) then
    alter table public.messaging_partner_inventory
      add constraint messaging_partner_inventory_shipping_profile_chk
      check (shipping_profile in ('standard', 'heavy_freight'));
  end if;
end $$;

create index if not exists idx_mp_inventory_partner_power_spec
  on public.messaging_partner_inventory (partner_id, power_spec)
  where power_spec is not null;

create index if not exists idx_mp_inventory_partner_brand
  on public.messaging_partner_inventory (partner_id, brand_name)
  where brand_name is not null;

alter table public.messaging_partner_orders
  add column if not exists vat_invoice_requested boolean not null default false,
  add column if not exists vat_company_name text null,
  add column if not exists vat_tax_code text null,
  add column if not exists vat_company_address text null,
  add column if not exists vat_invoice_email text null,
  add column if not exists freight_delivery_mode text null,
  add column if not exists freight_carrier_note text null,
  add column if not exists source_quotation_id uuid null;
