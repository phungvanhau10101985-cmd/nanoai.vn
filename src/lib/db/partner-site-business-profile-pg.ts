import { bumpSiteCache } from '@/lib/cache/partner-shop-cache'
import { fetchPartnerPaymentSettingsFromPg } from '@/lib/db/messaging-partner-orders-pg'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import { isPgConfigured } from '@/lib/db/pool'
import {
  mergeBusinessProfileIntoAiConsultationContext,
  normalizePartnerSiteBusinessProfile,
  type PartnerIndustryKey,
  type PartnerSiteBusinessProfile,
} from '@/lib/partner-website/shop/partner-site-business-profile'

type PartnerProfileDbJoinRow = {
  id: string
  slug: string
  display_name: string | null
  brand_name: string | null
  industry_key: PartnerIndustryKey
  contact_phone: string | null
  contact_zalo_url: string | null
  contact_messenger_url: string | null
  contact_instagram_url: string | null
  business_profile_json: unknown
  after_sales_return_address: string | null
  product_consultation_context: string | null
  site_slug: string | null
  site_title: string | null
  theme_json: Record<string, unknown> | null
}

export type LoadedPartnerSiteBusinessProfile = {
  partnerId: string
  partnerSlug: string
  siteSlug: string | null
  industryKey: PartnerIndustryKey
  profile: PartnerSiteBusinessProfile
  paymentBankHint: {
    bankName: string
    bankAccountNo: string
    bankAccountHolder: string
  } | null
}

export async function fetchPartnerSiteBusinessProfileFromPg(
  partnerId: string
): Promise<LoadedPartnerSiteBusinessProfile | null> {
  if (!isPgConfigured()) return null
  const pid = String(partnerId ?? '').trim()
  if (!pid) return null

  const [row, payment] = await Promise.all([
    pgQueryOne<PartnerProfileDbJoinRow>(
      `select
         mp.id,
         mp.slug,
         mp.display_name,
         mp.brand_name,
         mp.industry_key,
         mp.contact_phone,
         mp.contact_zalo_url,
         mp.contact_messenger_url,
         mp.contact_instagram_url,
         mp.business_profile_json,
         ais.after_sales_return_address,
         ais.product_consultation_context,
         pw.site_slug,
         pw.title as site_title,
         pw.theme_json
       from public.messaging_partners mp
       left join public.messaging_partner_ai_settings ais on ais.partner_id = mp.id
       left join lateral (
         select site_slug, title, theme_json
         from public.messaging_partner_websites
         where partner_id = mp.id
         order by updated_at desc nulls last
         limit 1
       ) pw on true
       where mp.id = $1::uuid
       limit 1`,
      [pid]
    ),
    fetchPartnerPaymentSettingsFromPg(pid).catch(() => null),
  ])

  if (!row) return null

  const rawJson =
    row.business_profile_json && typeof row.business_profile_json === 'object'
      ? (row.business_profile_json as Record<string, unknown>)
      : {}
  const themeJson =
    row.theme_json && typeof row.theme_json === 'object' ? row.theme_json : {}
  const themeSlogan = typeof themeJson.slogan === 'string' ? themeJson.slogan.trim() : ''

  const paymentBankName = String(payment?.bank_name || payment?.sepay_bank_code || '').trim()
  const paymentBankAcc = String(payment?.account_number || payment?.sepay_account_number || '').trim()
  const paymentBankHolder = String(payment?.account_holder || '').trim()

  const mergedRaw: Record<string, unknown> = {
    ...rawJson,
    displayName:
      rawJson.displayName || row.site_title || row.display_name || row.brand_name || '',
    shortBrandName:
      rawJson.shortBrandName || row.brand_name || row.display_name || '',
    slogan: rawJson.slogan || themeSlogan || '',
    hotlineSales: rawJson.hotlineSales || row.contact_phone || '',
    zaloUrl: rawJson.zaloUrl || row.contact_zalo_url || '',
    messengerUrl: rawJson.messengerUrl || row.contact_messenger_url || '',
    instagramUrl: rawJson.instagramUrl || row.contact_instagram_url || '',
    warrantyCenterAddress:
      rawJson.warrantyCenterAddress || row.after_sales_return_address || '',
    bankName: rawJson.bankName || paymentBankName || '',
    bankAccountNo: rawJson.bankAccountNo || paymentBankAcc || '',
    bankAccountHolder: rawJson.bankAccountHolder || paymentBankHolder || '',
    contactEmail: rawJson.contactEmail || String(payment?.notify_email || '').trim() || '',
  }

  const profile = normalizePartnerSiteBusinessProfile(mergedRaw, row.industry_key)

  return {
    partnerId: row.id,
    partnerSlug: row.slug,
    siteSlug: row.site_slug,
    industryKey: row.industry_key,
    profile,
    paymentBankHint:
      paymentBankName || paymentBankAcc
        ? {
            bankName: paymentBankName,
            bankAccountNo: paymentBankAcc,
            bankAccountHolder: paymentBankHolder,
          }
        : null,
  }
}

export async function savePartnerSiteBusinessProfileToPg(input: {
  partnerId: string
  profile: unknown
}): Promise<LoadedPartnerSiteBusinessProfile | null> {
  if (!isPgConfigured()) return null
  const pid = String(input.partnerId ?? '').trim()
  if (!pid) return null

  const current = await fetchPartnerSiteBusinessProfileFromPg(pid)
  if (!current) return null

  const normalized = normalizePartnerSiteBusinessProfile(input.profile, current.industryKey)

  // 1. Update messaging_partners (business_profile_json + legacy columns for 100% backward compatibility)
  const nextDisplayName = normalized.displayName || current.profile.displayName || 'Shop'
  const nextBrandName = normalized.shortBrandName || normalized.displayName || nextDisplayName
  await pgQuery(
    `update public.messaging_partners
     set business_profile_json = $2::jsonb,
         display_name = case when length($3::text) > 0 then $3::text else display_name end,
         brand_name = case when length($4::text) > 0 then $4::text else brand_name end,
         contact_phone = nullif($5::text, ''),
         contact_zalo_url = nullif($6::text, ''),
         contact_messenger_url = nullif($7::text, ''),
         contact_instagram_url = nullif($8::text, ''),
         updated_at = now()
     where id = $1::uuid`,
    [
      pid,
      JSON.stringify(normalized),
      nextDisplayName,
      nextBrandName,
      normalized.hotlineSales,
      normalized.zaloUrl,
      normalized.messengerUrl,
      normalized.instagramUrl,
    ]
  )

  // 2. Sync after_sales_return_address & AI consultation context block in messaging_partner_ai_settings
  const aiRow = await pgQueryOne<{ product_consultation_context: string | null }>(
    `select product_consultation_context
     from public.messaging_partner_ai_settings
     where partner_id = $1::uuid
     limit 1`,
    [pid]
  )
  const returnAddr =
    normalized.warrantyCenterAddress ||
    normalized.warehousePickupAddress ||
    normalized.headquartersAddress ||
    ''
  const mergedAiContext = mergeBusinessProfileIntoAiConsultationContext(
    aiRow?.product_consultation_context ?? '',
    normalized,
    nextDisplayName
  )
  await pgQuery(
    `insert into public.messaging_partner_ai_settings (
       partner_id,
       after_sales_return_address,
       product_consultation_context,
       updated_at
     )
     values ($1::uuid, $2::text, $3::text, now())
     on conflict (partner_id) do update
       set after_sales_return_address = case
             when length($2::text) > 0 then $2::text
             else public.messaging_partner_ai_settings.after_sales_return_address
           end,
           product_consultation_context = $3::text,
           updated_at = now()`,
    [pid, returnAddr, mergedAiContext]
  )

  // 3. Mirror onto messaging_partner_websites.theme_json (businessProfile + slogan + title) & bust site caches
  const sites = await pgQuery<{ id: string; site_slug: string; theme_json: unknown }>(
    `select id, site_slug, theme_json
     from public.messaging_partner_websites
     where partner_id = $1::uuid`,
    [pid]
  )
  for (const s of sites) {
    const baseTheme =
      s.theme_json && typeof s.theme_json === 'object'
        ? { ...(s.theme_json as Record<string, unknown>) }
        : {}
    baseTheme.businessProfile = normalized
    if (normalized.slogan) {
      baseTheme.slogan = normalized.slogan
    }
    await pgQuery(
      `update public.messaging_partner_websites
       set theme_json = $2::jsonb,
           title = case when length($3::text) > 0 then $3::text else title end,
           updated_at = now()
       where id = $1::uuid`,
      [s.id, JSON.stringify(baseTheme), normalized.displayName]
    )
    await bumpSiteCache(s.site_slug)
  }

  return fetchPartnerSiteBusinessProfileFromPg(pid)
}
