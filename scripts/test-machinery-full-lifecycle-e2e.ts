/**
 * End-to-End Lifecycle Verification & Local Showcase Provisioner for `industry_key = 'machinery'`:
 * 1. Ensures / provisions local showcase partner `co-khi-vat-tu-pro` (`GD10` `industrial-pro` × 4 devices).
 * 2. Seeds all 9 Machinery & Industrial Supplies demo products (`DEMO-MACH-*`) + 3-level category tree.
 * 3. Verifies server-side Tiered Wholesale Pricing (`resolvePartnerCheckoutPriceLinesFromPg`).
 * 4. Verifies B2B RFQ -> Admin Corporate Quotation (VAT 8%) -> 1-Click Order Conversion.
 * 5. Verifies Electronic Serial Warranty Card issuance -> Customer Activation -> Public Phone/Serial Lookup -> 7-Step Repair Ticket.
 */

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

function loadLocalEnv() {
  for (const name of ['.env.local', '.env']) {
    const p = join(process.cwd(), name)
    if (!existsSync(p)) continue
    for (const line of readFileSync(p, 'utf8').split('\n')) {
      const t = line.trim()
      if (!t || t.startsWith('#')) continue
      const eq = t.indexOf('=')
      if (eq < 0) continue
      const k = t.slice(0, eq).trim()
      let v = t.slice(eq + 1).trim()
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1)
      }
      if (!process.env[k]) process.env[k] = v
    }
  }
}

loadLocalEnv()

async function main() {
  const { pgQuery, pgQueryOne } = await import('@/lib/db/pg-query')
  const { seedShopDemoInventoryForPartner } = await import('@/lib/messaging/seed-shop-demo-inventory')
  const { resolvePartnerCheckoutPriceLinesFromPg } = await import('@/lib/db/messaging-partner-sale-pricing-pg')
  const {
    createPartnerQuotationFromPg,
    updatePartnerQuotationForAdminFromPg,
    convertPartnerQuotationToOrderFromPg,
  } = await import('@/lib/db/messaging-partner-quotations-pg')
  const {
    issuePartnerWarrantyCardFromPg,
    activatePartnerWarrantyCardPublicFromPg,
    lookupPartnerWarrantyPublicFromPg,
    createPartnerWarrantyTicketPublicFromPg,
    updatePartnerWarrantyTicketForAdminFromPg,
  } = await import('@/lib/db/messaging-partner-warranty-pg')
  const { getShopTemplatePreset } = await import('@/lib/partner-website/template/shop-template-presets')
  const { DEFAULT_PARTNER_WEBSITE_THEME } = await import('@/lib/partner-website/template/partner-website-template-types')
  const { seedShopTemplateVisualWebsite } = await import('@/lib/partner-website/shop/seed-shop-template-visual-website')
  const {
    savePartnerSiteBusinessProfileToPg,
    fetchPartnerSiteBusinessProfileFromPg,
  } = await import('@/lib/db/partner-site-business-profile-pg')
  const { suggestedBusinessPresetForIndustry } = await import('@/lib/partner-website/shop/partner-site-business-profile')
  const { preparePartnerVisualHtmlForPublic } = await import('@/lib/partner-website/shop/render-partner-visual-html')

  const devOwnerRow = await pgQueryOne<{ owner_user_id: string }>(
    `select owner_user_id::text from public.messaging_partners where owner_user_id is not null order by created_at asc limit 1`
  )

  const slug = 'co-khi-vat-tu-pro'
  const brandName = 'Cơ Khí & Vật Tư Công Nghiệp Pro'

  let partner = await pgQueryOne<{ id: string; slug: string }>(
    `select id::text, slug from public.messaging_partners where slug = $1 limit 1`,
    [slug]
  )
  if (!partner) {
    partner = await pgQueryOne<{ id: string; slug: string }>(
      `insert into public.messaging_partners (
         slug, display_name, brand_name, industry_key, owner_user_id, is_active
       ) values (
         $1, $2, $2, 'machinery', $3::uuid, true
       ) returning id::text, slug`,
      [slug, brandName, devOwnerRow?.owner_user_id ?? null]
    )
  } else {
    await pgQueryOne(
      `update public.messaging_partners
       set industry_key = 'machinery', is_active = true, updated_at = now()
       where id = $1::uuid returning id`,
      [partner.id]
    )
  }
  assert.ok(partner?.id, 'Partner co-khi-vat-tu-pro created')

  // Ensure payment settings row exists for checkout / quotation conversion
  await pgQueryOne(
    `insert into public.messaging_partner_payment_settings (
       partner_id, default_deposit_mode, default_deposit_percent, shipping_fee_amount, updated_at
     ) values ($1::uuid, 'percent', 30, 35000, now())
     on conflict (partner_id) do nothing returning partner_id`,
    [partner.id]
  ).catch(() => null)

  // 1. Provision & publish GD10 4-device website
  const preset = getShopTemplatePreset('GD10')
  assert.equal(preset.id, 'industrial-pro')
  const baseTheme = { ...DEFAULT_PARTNER_WEBSITE_THEME, ...preset.theme }
  const seededWeb = seedShopTemplateVisualWebsite({
    project: { entryPath: 'index.html', files: [] },
    theme: baseTheme,
    pages: [],
    locale: 'vi',
    siteSlug: slug,
    brand: brandName,
    templateId: preset.templateId,
  })
  assert.ok(seededWeb.project.files.length >= 20, `Expected >=20 visual files across 4 devices, got ${seededWeb.project.files.length}`)

  const existingSite = await pgQueryOne<{ id: string }>(
    `select id::text from public.messaging_partner_websites where site_slug = $1 limit 1`,
    [slug]
  )
  if (!existingSite) {
    await pgQueryOne(
      `insert into public.messaging_partner_websites (
         partner_id, site_slug, title, locale, status, is_published, render_mode, template_id,
         html_source, project_files_json, theme_json, published_at, created_at, updated_at
       ) values (
         $1::uuid, $2, $3, 'vi', 'published', true, 'template', $4,
         $5, $6::jsonb, $7::jsonb, now(), now(), now()
       ) returning id`,
      [
        partner.id,
        slug,
        brandName,
        preset.templateId,
        seededWeb.htmlSource,
        JSON.stringify(seededWeb.project),
        JSON.stringify(seededWeb.theme),
      ]
    ).catch(async () => {
      // Fallback if status column differs slightly across older local schema
      await pgQueryOne(
        `insert into public.messaging_partner_websites (
           partner_id, site_slug, title, locale, is_published, render_mode, template_id,
           html_source, project_files_json, theme_json, published_at, created_at, updated_at
         ) values (
           $1::uuid, $2, $3, 'vi', true, 'template', $4,
           $5, $6::jsonb, $7::jsonb, now(), now(), now()
         ) returning id`,
        [
          partner!.id,
          slug,
          brandName,
          preset.templateId,
          seededWeb.htmlSource,
          JSON.stringify(seededWeb.project),
          JSON.stringify(seededWeb.theme),
        ]
      )
    })
  }

  // 2. Seed 9 Machinery & Industrial Supplies demo products
  const demoSeed = await seedShopDemoInventoryForPartner(partner.id, { industryKey: 'machinery' })
  assert.equal(demoSeed.ok, true)
  const invRows = await pgQuery<{ id: string; sku: string; pricing_mode: string; price_amount: string | null }>(
    `select id::text, sku, pricing_mode, price_amount::text
     from public.messaging_partner_inventory
     where partner_id = $1::uuid and sku like 'DEMO-MACH-%'`,
    [partner.id]
  )
  assert.equal(invRows.length, 9, 'All 9 DEMO-MACH-* products seeded')

  // 3. Verify Tiered Wholesale Pricing on DEMO-MACH-CNMG12 (list 650k -> >=20 boxes = 530k)
  const insertItem = invRows.find((r) => r.sku === 'DEMO-MACH-CNMG12')
  assert.ok(insertItem, 'Found DEMO-MACH-CNMG12')
  const priced1 = await resolvePartnerCheckoutPriceLinesFromPg({
    partnerId: partner.id,
    lines: [{ inventoryId: insertItem.id, quantity: 1, fallbackUnitPrice: 650000 }],
  })
  const priced25 = await resolvePartnerCheckoutPriceLinesFromPg({
    partnerId: partner.id,
    lines: [{ inventoryId: insertItem.id, quantity: 25, fallbackUnitPrice: 650000 }],
  })
  assert.equal(priced1[0]?.effectiveUnitPrice, 650000)
  assert.equal(priced25[0]?.effectiveUnitPrice, 530000, 'Bulk tier >=20 drops unit price to 530,000 VND')

  // 4. Verify B2B RFQ -> Admin Corporate Quotation -> 1-Click Order Conversion
  const compressor = invRows.find((r) => r.sku === 'DEMO-MACH-AIR15HP')
  assert.ok(compressor && compressor.pricing_mode === 'quote_only')
  const rfq = await createPartnerQuotationFromPg({
    partnerId: partner.id,
    source: 'pdp_rfq',
    customerName: 'Kỹ sư Trần Minh Hoàng',
    customerPhone: '0909123456',
    customerEmail: 'purchasing@cokhidongnai.vn',
    companyName: 'Công ty TNHH Cơ Khí Chính Xác Đồng Nai',
    companyTaxCode: '3600998877',
    companyAddress: 'KCN Amata, Biên Hòa, Đồng Nai',
    vatPercent: 8,
    items: [
      {
        inventoryId: compressor.id,
        sku: compressor.sku,
        productName: 'Máy nén khí trục vít biến tần 15HP (11kW)',
        unitLabel: 'Hệ thống',
        quantity: 1,
      },
    ],
  })
  assert.ok(rfq, 'RFQ created')
  assert.equal(rfq.status, 'rfq_new')

  const pricedQuote = await updatePartnerQuotationForAdminFromPg({
    partnerId: partner.id,
    quotationId: rfq.id,
    status: 'sent',
    shippingFeeAmount: 1500000,
    depositPercent: 30,
    items: rfq.items.map((it) => ({
      inventoryId: it.inventoryId,
      sku: it.sku,
      productName: it.productName,
      unitLabel: it.unitLabel,
      quantity: it.quantity,
      unitPrice: 45000000,
    })),
  })
  assert.ok(pricedQuote)
  // 45,000,000 + 8% VAT (3,600,000) + 1,500,000 freight = 50,100,000
  assert.equal(pricedQuote.totalAmount, 50100000)

  const converted = await convertPartnerQuotationToOrderFromPg({
    partnerId: partner.id,
    shopDisplayName: brandName,
    publicToken: pricedQuote.publicToken,
  })
  assert.equal(converted.ok, true)
  if (converted.ok) {
    assert.ok(converted.orderId)
    assert.equal(converted.depositRequired, true)
  }

  // 5. Verify Electronic Serial Warranty -> Activation -> Lookup -> 7-Step Ticket
  const testSerial = 'SN-DEMO-MIG350P'
  const card = await issuePartnerWarrantyCardFromPg({
    partnerId: partner.id,
    serialNumber: testSerial,
    productName: 'Máy hàn MIG công nghiệp 3 pha 380V 350A',
    sku: 'DEMO-MACH-MIG350',
    warrantyMonths: 18,
    maintenanceIntervalDays: 180,
    activateNow: false,
  })
  assert.ok(card)

  const activated = await activatePartnerWarrantyCardPublicFromPg({
    partnerId: partner.id,
    serialOrToken: testSerial,
    customerName: 'Xưởng Kết Cấu Thép Bình Dương',
    customerPhone: '+84 918 222 333',
    customerEmail: 'kythuat@thepbinhduong.vn',
  })
  assert.equal(activated.ok, true)

  const lookup = await lookupPartnerWarrantyPublicFromPg(partner.id, '0918222333')
  assert.ok(lookup.cards.some((c) => c.serialNumber === testSerial && c.status === 'active'))

  const ticket = await createPartnerWarrantyTicketPublicFromPg({
    partnerId: partner.id,
    serialNumber: testSerial,
    productName: 'Máy hàn MIG công nghiệp 3 pha 380V 350A',
    customerName: 'Xưởng Kết Cấu Thép Bình Dương',
    customerPhone: '0918222333',
    serviceType: 'maintenance',
    receiveMode: 'remote_support',
    issueDescription: 'Kiểm tra định kỳ rùa cấp dây và vệ sinh bo công suất 6 tháng.',
  })
  assert.ok(ticket)
  assert.equal(ticket.status, 'received')

  const stepped = await updatePartnerWarrantyTicketForAdminFromPg({
    partnerId: partner.id,
    ticketId: ticket.id,
    status: 'tested_ok',
    technicianName: 'KS. Nguyễn Văn Hùng',
    diagnosisNote: 'Đã cân chỉnh con lăn cấp dây 1.2mm và đo dòng tải đạt 350A ổn định.',
  })
  assert.ok(stepped)
  assert.equal(stepped.status, 'tested_ok')
  assert.equal(stepped.timeline.length, 2)

  // 6. Verify Universal Self-Service Business Profile Save -> DB + Theme + AI + Live Visual HTML Sync
  const presetProfile = suggestedBusinessPresetForIndustry('machinery', 'vi', brandName)
  const savedBp = await savePartnerSiteBusinessProfileToPg({
    partnerId: partner.id,
    profile: {
      ...presetProfile,
      displayName: brandName,
      shortBrandName: 'CƠ KHÍ PRO',
      slogan: 'Máy móc cơ khí & vật tư công nghiệp chính hãng — Đủ CO/CQ, VAT & Bảo hành Serial QR',
      legalCompanyName: 'CÔNG TY TNHH CƠ KHÍ & THIẾT BỊ CÔNG NGHIỆP PRO VIỆT NAM',
      taxCode: '0318999686',
      businessLicenseInfo: 'Sở KH&ĐT cấp',
      legalRepresentative: 'Phùng Văn Hậu',
      representativeTitle: 'Giám đốc Điều hành',
      hotlineSales: '0909 888 686',
      hotlineTechnical: '0909 888 119',
      contactEmail: 'kinhdoanh@cokhipro.vn',
      accountingEmail: 'ketoan@cokhipro.vn',
      headquartersAddress: 'Khu Công Nghiệp Tân Bình, TP. Hồ Chí Minh',
      warehousePickupAddress: 'Kho Máy & Vật Tư K2, Quốc Lộ 1A, TP. Hồ Chí Minh',
      warrantyCenterAddress: 'Trạm Bảo Hành Kỹ Thuật KCN Tân Bình, TP. Hồ Chí Minh',
      bankName: 'Vietcombank',
      bankAccountNo: '0071006868999',
      bankAccountHolder: 'CONG TY TNHH CO KHI VA THIET BI CONG NGHIEP PRO VIET NAM',
      branches: [
        {
          id: 'branch-hn',
          name: 'Chi nhánh & Kho Miền Bắc',
          address: 'KCN Ngọc Hồi, Thanh Trì, Hà Nội',
          phone: '0912 888 686',
          hours: '07:30 – 17:30 (T2 – T7)',
          mapUrl: 'https://maps.google.com',
        },
      ],
    },
  })
  assert.ok(savedBp, 'Business profile saved to PG')
  assert.equal(savedBp.profile.taxCode, '0318999686')

  const reloadedBp = await fetchPartnerSiteBusinessProfileFromPg(partner.id)
  assert.equal(reloadedBp?.profile.legalCompanyName, 'CÔNG TY TNHH CƠ KHÍ & THIẾT BỊ CÔNG NGHIỆP PRO VIỆT NAM')

  const siteRowAfterBp = await pgQueryOne<{ html_source: string; theme_json: Record<string, unknown> }>(
    `select html_source, theme_json from public.messaging_partner_websites where site_slug = $1 limit 1`,
    [slug]
  )
  assert.ok(siteRowAfterBp?.theme_json?.businessProfile, 'businessProfile mirrored onto website theme_json')
  const renderedHome = preparePartnerVisualHtmlForPublic(siteRowAfterBp!.html_source, {
    siteSlug: slug,
    locale: 'vi',
    pageKey: 'home',
    theme: siteRowAfterBp!.theme_json as unknown as typeof baseTheme,
    variant: 'desktop',
  })
  assert.ok(renderedHome.includes('0318999686'), 'Live homepage footer auto-renders admin tax code')
  assert.ok(renderedHome.includes('0909 888 686'), 'Live homepage topbar/footer auto-renders admin sales hotline')

  console.log('✅ FULL MACHINERY & INDUSTRIAL SUPPLIES + SELF-SERVICE BUSINESS PROFILE E2E PASSED!')
  console.log(`   • Showcase Shop Slug : /site/${slug}`)
  console.log(`   • Company Legal Page : /site/${slug}/company`)
  console.log(`   • Branches Page      : /site/${slug}/stores`)
  console.log(`   • Sample RFQ Page    : /site/${slug}/rfq`)
  console.log(`   • Sample PDF Quote   : /site/${slug}/quote/${pricedQuote.publicToken}`)
  console.log(`   • Sample E-Warranty  : /site/${slug}/warranty?q=${testSerial}`)
  process.exit(0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
