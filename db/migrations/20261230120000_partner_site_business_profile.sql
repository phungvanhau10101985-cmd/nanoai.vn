-- Universal self-service tenant business profile & website personalization hub
-- One engine for all industries (fashion, machinery, it, food, hotel, other)

alter table public.messaging_partners
  add column if not exists business_profile_json jsonb not null default '{}'::jsonb;

comment on column public.messaging_partners.business_profile_json is
  'Structured self-service tenant business profile (legal identity, tax code, multi-dept hotlines, emails, working hours, addresses, branches, bank display info, VAT & quotation terms, shipping/warranty policies, QR sticker text, and 4 trust badges).';

-- Backfill existing basic tenant fields into business_profile_json without overwriting any existing keys
update public.messaging_partners mp
set business_profile_json = jsonb_strip_nulls(
  jsonb_build_object(
    'displayName', nullif(trim(coalesce(mp.display_name, '')), ''),
    'shortBrandName', nullif(trim(coalesce(mp.brand_name, '')), ''),
    'hotlineSales', nullif(trim(coalesce(mp.contact_phone, '')), ''),
    'zaloUrl', nullif(trim(coalesce(mp.contact_zalo_url, '')), ''),
    'messengerUrl', nullif(trim(coalesce(mp.contact_messenger_url, '')), ''),
    'instagramUrl', nullif(trim(coalesce(mp.contact_instagram_url, '')), ''),
    'warrantyCenterAddress', (
      select nullif(trim(coalesce(ais.after_sales_return_address, '')), '')
      from public.messaging_partner_ai_settings ais
      where ais.partner_id = mp.id
      limit 1
    )
  )
) || coalesce(mp.business_profile_json, '{}'::jsonb)
where mp.business_profile_json = '{}'::jsonb;
