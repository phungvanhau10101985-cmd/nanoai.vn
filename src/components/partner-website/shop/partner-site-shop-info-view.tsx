import Link from 'next/link'
import { headers } from 'next/headers'
import type { WebLocale } from '@/lib/i18n/config'
import { readPartnerCustomDomainFromHeaders } from '@/lib/auth/app-request-headers'
import {
  interpolateBusinessProfileTokens,
  partnerSiteBusinessProfileHasAnyData,
  type PartnerIndustryKey,
  type PartnerSiteBusinessProfile,
} from '@/lib/partner-website/shop/partner-site-business-profile'
import {
  ensureAdsPlatformPolicyParagraphs,
  getPartnerSiteInfoPage,
  isPartnerSiteAdsPolicyPageKey,
  type PartnerSiteInfoPageKey,
} from '@/lib/partner-website/shop/partner-site-shop-info-pages'
import { getPartnerSiteShopCopy } from '@/lib/partner-website/shop/partner-site-shop-copy'
import {
  partnerSiteAccountEditPath,
  partnerSiteAccountTabPath,
  partnerSiteHomePath,
  partnerSiteOrdersPath,
  partnerSiteProductsPath,
} from '@/lib/partner-website/shop/partner-site-shop-paths'
import { PW_EL, PW_REGION } from '@/lib/partner-website/visual-editor/pw-ui-contract'
import {
  buildPartnerSizeGuideHostHtml,
  PARTNER_SIZE_GUIDE_CSS,
} from '@/lib/partner-website/shop/partner-site-size-guide-html'

export function PartnerSiteShopInfoView({
  siteSlug,
  locale,
  pageKey,
  override,
  orderId = null,
  businessProfile = null,
  industryKey = null,
  shopName = '',
}: {
  siteSlug: string
  locale: WebLocale
  pageKey: PartnerSiteInfoPageKey
  /** W3.4 — merchant tự ghi đè nội dung qua CMS; null/undefined = dùng nội dung mặc định hardcode. */
  override?: { title: string; paragraphs: string[] } | null
  /** W3.2 — mã đơn trên trang cảm ơn. */
  orderId?: string | null
  businessProfile?: PartnerSiteBusinessProfile | null
  industryKey?: PartnerIndustryKey
  shopName?: string
}) {
  const block = getPartnerSiteInfoPage(pageKey, locale)
  const t = getPartnerSiteShopCopy(locale)
  const headerStore = headers()
  const customDomain = Boolean(readPartnerCustomDomainFromHeaders((name) => headerStore.get(name)))
  const rawTitle = override?.title || block.title
  const title = interpolateBusinessProfileTokens(rawTitle, businessProfile, shopName)

  const defaultAboutParagraphs =
    !override && pageKey === 'about' && (businessProfile?.shortIntro || industryKey === 'machinery')
      ? [
          businessProfile?.shortIntro ||
            `${businessProfile?.displayName || shopName || 'Chúng tôi'} chuyên cung cấp máy móc thiết bị cơ khí, dụng cụ kỹ thuật và vật tư công nghiệp chính hãng — đầy đủ chứng từ CO/CQ, hóa đơn VAT và bảo hành điện tử theo số Serial.`,
          'Mọi sản phẩm trên website đều đồng bộ tồn kho và thông số kỹ thuật thực tế; đội ngũ kỹ sư luôn sẵn sàng tư vấn chọn đúng công suất, điện áp và quy cách phù hợp cho xưởng của bạn.',
        ]
      : block.paragraphs

  const rawParagraphs = override?.paragraphs?.length
    ? override.paragraphs.map((p) => interpolateBusinessProfileTokens(p, businessProfile, shopName))
    : defaultAboutParagraphs
  const paragraphs = isPartnerSiteAdsPolicyPageKey(pageKey)
    ? ensureAdsPlatformPolicyParagraphs(rawParagraphs, locale)
    : rawParagraphs
  const order = orderId?.trim() || ''
  const hasBp = partnerSiteBusinessProfileHasAnyData(businessProfile)

  return (
    <article className="pw-shop-info" data-pw-region={PW_REGION.content} data-pw-info-article="1">
      <h1 data-pw-el={PW_EL.heading} data-pw-info-title="1">{title}</h1>
      <div data-pw-info-body="1" data-pw-el={PW_EL.body}>
      {pageKey === 'thank-you' && order ? (
        <p className="pw-shop-thankyou-order" data-pw-el={PW_EL.body}>
          {t.thankYouOrderLabel}: <strong>{order}</strong>
        </p>
      ) : null}
      {hasBp && businessProfile && (pageKey === 'company' || pageKey === 'about' || pageKey === 'trust') ? (
        <div style={{ margin: '16px 0', padding: '16px 18px', borderRadius: 10, border: '1px solid var(--pw-border,#cbd5e1)', background: 'var(--pw-surface,#f8fafc)' }}>
          {businessProfile.legalCompanyName ? <p style={{ margin: '4px 0' }}><strong>Đơn vị pháp lý:</strong> {businessProfile.legalCompanyName}</p> : null}
          {businessProfile.taxCode ? <p style={{ margin: '4px 0' }}><strong>Mã số thuế / ĐKKD:</strong> {businessProfile.taxCode}{businessProfile.businessLicenseInfo ? ` (${businessProfile.businessLicenseInfo})` : ''}</p> : null}
          {businessProfile.legalRepresentative ? <p style={{ margin: '4px 0' }}><strong>Người đại diện:</strong> {businessProfile.legalRepresentative}{businessProfile.representativeTitle ? ` — ${businessProfile.representativeTitle}` : ''}</p> : null}
          {businessProfile.foundedYear ? <p style={{ margin: '4px 0' }}><strong>Năm thành lập:</strong> {businessProfile.foundedYear}</p> : null}
          {businessProfile.headquartersAddress ? <p style={{ margin: '4px 0' }}><strong>Trụ sở chính:</strong> {businessProfile.headquartersAddress}</p> : null}
          {businessProfile.hotlineSales ? <p style={{ margin: '4px 0' }}><strong>Hotline Kinh doanh:</strong> {businessProfile.hotlineSales}</p> : null}
          {businessProfile.hotlineTechnical ? <p style={{ margin: '4px 0' }}><strong>Hotline Kỹ thuật / Bảo hành:</strong> {businessProfile.hotlineTechnical}</p> : null}
          {businessProfile.contactEmail ? <p style={{ margin: '4px 0' }}><strong>Email:</strong> {businessProfile.contactEmail}</p> : null}
        </div>
      ) : null}
      {hasBp && businessProfile && pageKey === 'contact' ? (
        <div style={{ margin: '16px 0', padding: '16px 18px', borderRadius: 10, border: '1px solid var(--pw-border,#cbd5e1)', background: 'var(--pw-surface,#f8fafc)' }}>
          {businessProfile.hotlineSales ? <p style={{ margin: '4px 0' }}><strong>Hotline Kinh doanh / Đặt hàng:</strong> {businessProfile.hotlineSales}</p> : null}
          {businessProfile.hotlineTechnical ? <p style={{ margin: '4px 0' }}><strong>Hotline Kỹ thuật / Bảo hành:</strong> {businessProfile.hotlineTechnical}</p> : null}
          {businessProfile.hotlineCustomerCare ? <p style={{ margin: '4px 0' }}><strong>Hotline CSKH:</strong> {businessProfile.hotlineCustomerCare}</p> : null}
          {businessProfile.contactEmail ? <p style={{ margin: '4px 0' }}><strong>Email liên hệ:</strong> {businessProfile.contactEmail}</p> : null}
          {businessProfile.workingHours ? <p style={{ margin: '4px 0' }}><strong>Giờ làm việc:</strong> {businessProfile.workingHours}</p> : null}
          {businessProfile.headquartersAddress ? <p style={{ margin: '4px 0' }}><strong>Trụ sở chính:</strong> {businessProfile.headquartersAddress}</p> : null}
          {businessProfile.showroomAddress ? <p style={{ margin: '4px 0' }}><strong>Showroom trưng bày:</strong> {businessProfile.showroomAddress}</p> : null}
          {businessProfile.warehousePickupAddress ? <p style={{ margin: '4px 0' }}><strong>Kho xuất / nhận hàng:</strong> {businessProfile.warehousePickupAddress}</p> : null}
          {businessProfile.warrantyCenterAddress ? <p style={{ margin: '4px 0' }}><strong>Trạm Bảo hành:</strong> {businessProfile.warrantyCenterAddress}</p> : null}
          {businessProfile.googleMapsUrl ? (
            <p style={{ margin: '8px 0 0' }}>
              <a href={businessProfile.googleMapsUrl} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 700 }}>
                📍 Mở Google Maps chỉ đường ↗
              </a>
            </p>
          ) : null}
        </div>
      ) : null}
      {hasBp && businessProfile && pageKey === 'stores' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(250px,1fr))', gap: 12, margin: '16px 0' }}>
          {businessProfile.headquartersAddress ? (
            <div style={{ padding: 14, borderRadius: 8, border: '1px solid var(--pw-border,#cbd5e1)', background: 'var(--pw-surface,#f8fafc)' }}>
              <strong>Trụ sở chính</strong>
              <p style={{ margin: '4px 0' }}>{businessProfile.headquartersAddress}</p>
              {businessProfile.hotlineSales ? <p style={{ margin: 0, fontSize: 13 }}>ĐT: {businessProfile.hotlineSales}</p> : null}
            </div>
          ) : null}
          {businessProfile.showroomAddress && businessProfile.showroomAddress !== businessProfile.headquartersAddress ? (
            <div style={{ padding: 14, borderRadius: 8, border: '1px solid var(--pw-border,#cbd5e1)', background: 'var(--pw-surface,#f8fafc)' }}>
              <strong>Showroom trưng bày</strong>
              <p style={{ margin: '4px 0' }}>{businessProfile.showroomAddress}</p>
              {businessProfile.hotlineSales ? <p style={{ margin: 0, fontSize: 13 }}>ĐT: {businessProfile.hotlineSales}</p> : null}
            </div>
          ) : null}
          {businessProfile.branches.map((b) => (
            <div key={b.id} style={{ padding: 14, borderRadius: 8, border: '1px solid var(--pw-border,#cbd5e1)', background: '#fff' }}>
              <strong>{b.name}</strong>
              <p style={{ margin: '4px 0' }}>{b.address}</p>
              {b.phone ? <p style={{ margin: '2px 0', fontSize: 13 }}>ĐT: {b.phone}</p> : null}
              {b.mapUrl ? (
                <a href={b.mapUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12.5, fontWeight: 700 }}>
                  📍 Chỉ đường Google Maps ↗
                </a>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
      {hasBp && businessProfile && (pageKey === 'payment' || pageKey === 'how-to-buy') && businessProfile.bankName && businessProfile.bankAccountNo ? (
        <div style={{ margin: '16px 0', padding: '16px 18px', borderRadius: 10, border: '1px solid var(--pw-border,#cbd5e1)', background: 'var(--pw-surface,#f8fafc)' }}>
          <p style={{ margin: '0 0 6px', fontWeight: 800 }}>Tài khoản Ngân hàng Chính thức</p>
          <p style={{ margin: '2px 0' }}><strong>Ngân hàng:</strong> {businessProfile.bankName}{businessProfile.bankBranch ? ` (${businessProfile.bankBranch})` : ''}</p>
          <p style={{ margin: '2px 0' }}><strong>Số tài khoản:</strong> {businessProfile.bankAccountNo}</p>
          {businessProfile.bankAccountHolder ? <p style={{ margin: '2px 0' }}><strong>Chủ tài khoản:</strong> {businessProfile.bankAccountHolder}</p> : null}
          {businessProfile.vatPolicyNote ? <p style={{ margin: '6px 0 0', fontSize: 13.5 }}>{businessProfile.vatPolicyNote}</p> : null}
        </div>
      ) : null}
      {hasBp && businessProfile && pageKey === 'shipping' && (businessProfile.shippingPolicySummary || businessProfile.warehousePickupAddress) ? (
        <div style={{ margin: '16px 0', padding: '16px 18px', borderRadius: 10, border: '1px solid var(--pw-border,#cbd5e1)', background: 'var(--pw-surface,#f8fafc)' }}>
          {businessProfile.shippingPolicySummary ? <p style={{ margin: '0 0 6px' }}>{businessProfile.shippingPolicySummary}</p> : null}
          {businessProfile.warehousePickupAddress ? <p style={{ margin: 0 }}><strong>Kho xuất / nhận hàng trực tiếp:</strong> {businessProfile.warehousePickupAddress}</p> : null}
        </div>
      ) : null}
      {hasBp && businessProfile && pageKey === 'returns' && (businessProfile.warrantyCenterAddress || businessProfile.warrantyPolicyBullets.length > 0) ? (
        <div style={{ margin: '16px 0', padding: '16px 18px', borderRadius: 10, border: '1px solid var(--pw-border,#cbd5e1)', background: 'var(--pw-surface,#f8fafc)' }}>
          {businessProfile.warrantyCenterName ? <p style={{ margin: '0 0 4px', fontWeight: 800 }}>{businessProfile.warrantyCenterName}</p> : null}
          {businessProfile.warrantyCenterAddress ? <p style={{ margin: '2px 0' }}><strong>Địa chỉ tiếp nhận bảo hành:</strong> {businessProfile.warrantyCenterAddress}</p> : null}
          {businessProfile.hotlineTechnical ? <p style={{ margin: '2px 0' }}><strong>Hotline Kỹ thuật:</strong> {businessProfile.hotlineTechnical}</p> : null}
          {businessProfile.warrantyPolicyBullets.length > 0 ? (
            <ul style={{ margin: '8px 0 0 18px' }}>
              {businessProfile.warrantyPolicyBullets.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      {paragraphs.map((p) => (
        <p key={p.slice(0, 24)} data-pw-el={PW_EL.body}>{p}</p>
      ))}
      {!override && block.bullets?.length ? (
        <ul data-pw-el={PW_EL.body}>
          {block.bullets.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      ) : null}
      {!override &&
        block.faq?.map((item) => (
          <details key={item.q} data-pw-el={PW_EL.faqItem}>
            <summary>{item.q}</summary>
            <p>{item.a}</p>
          </details>
        ))}
      {pageKey === 'size-guide' ? (
        <>
          <style data-pw-size-guide-css="1">{PARTNER_SIZE_GUIDE_CSS}</style>
          <div
            dangerouslySetInnerHTML={{
              __html: buildPartnerSizeGuideHostHtml({
                locale,
                siteSlug,
                customDomain,
                includeLead: false,
              }),
            }}
          />
        </>
      ) : null}
      {pageKey === 'goi-y-tuoi-gioi' ? (
        <p style={{ marginTop: 20, display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <Link
            href={partnerSiteAccountEditPath(siteSlug, { customDomain })}
            className="pw-shop-btn"
            data-pw-el={PW_EL.cta}
          >
            {t.accountEditProfile}
          </Link>
          <Link href={partnerSiteHomePath(siteSlug, { customDomain })} className="pw-shop-btn pw-shop-btn-outline" data-pw-el={PW_EL.link}>
            {t.navHome}
          </Link>
        </p>
      ) : null}
      {pageKey === 'sale' || pageKey === 'contact' ? (
        <p style={{ marginTop: 20 }}>
          <Link href={partnerSiteProductsPath(siteSlug, { customDomain })} className="pw-shop-btn" data-pw-el={PW_EL.cta}>
            {t.navProducts}
          </Link>
        </p>
      ) : null}
      {pageKey === 'thank-you' ? (
        <p style={{ marginTop: 20, display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <Link
            href={partnerSiteAccountTabPath(siteSlug, 'orders', { customDomain })}
            className="pw-shop-btn"
            data-pw-el={PW_EL.cta}
          >
            {t.navOrders}
          </Link>
          <Link href={partnerSiteOrdersPath(siteSlug, { customDomain })} className="pw-shop-btn pw-shop-btn-outline" data-pw-el={PW_EL.link}>
            {t.thankYouTrackCta}
          </Link>
          <Link href={partnerSiteProductsPath(siteSlug, { customDomain })} className="pw-shop-btn pw-shop-btn-outline" data-pw-el={PW_EL.link}>
            {t.backToShop}
          </Link>
        </p>
      ) : null}
      </div>
    </article>
  )
}
