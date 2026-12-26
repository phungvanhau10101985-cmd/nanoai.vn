import { headers } from 'next/headers'
import { getEmailSessionUser } from '@/lib/auth/email-session-user'
import { isCatalogShopper } from '@/lib/catalog/catalog-shopper'
import { CurriculumLanding } from '@/components/curriculum/curriculum-landing'
import { CurriculumMobileLeadLanding } from '@/components/curriculum/curriculum-mobile-lead-landing'
import { isCurriculumPhoneLeadUserAgent } from '@/lib/curriculum/curriculum-phone-lead-ua'
import { buildCurriculumLoginReturnPath } from '@/lib/curriculum/curriculum-entry-ux'
import { isGoogleOAuthEnabled } from '@/lib/auth/google-oauth-config'
import { CURRICULUM_DAILY_FREE_BODIES } from '@/lib/curriculum-ai-charge-policy'
import TaoGiaoTrinhClientPage from './tao-giao-trinh-client-page'
import { TeachingStudioShell } from './components/teaching-studio-shell'
import { loadTeacherStudioBootstrapPg } from '@/lib/db/teaching-studio-pg'
import { buildMetadata, buildJsonLdService, SITE_URL } from '@/lib/seo'
import { rewriteLegacyBunnyCdnUrl } from '@/lib/bunny-cdn-url'
import { CREDIT_UNIT_PRICE_VND } from '@/lib/credit-unit-price'
import { CURRICULUM_CONTENT_ID } from '@/lib/tracking/nanoai-platform-commerce'
import { JsonLd } from '@/components/seo-json-ld'
import { getFeatureSeo, buildFeatureFaqJsonLd } from '@/lib/feature-seo'
import { CreationToolPageShell } from '@/components/layout/creation-tool-page-shell'
import { getServerDictionary } from '@/lib/i18n/server'

const seo = getFeatureSeo('tao-giao-trinh')

const CATALOG_IMAGE = rewriteLegacyBunnyCdnUrl(
  'https://nanoai.b-cdn.net/catalog/feature-ads/tao-giao-trinh_1777113160093.png',
)

export const metadata = buildMetadata({
  title: seo.pageTitle,
  description: seo.pageDescription,
  path: seo.path,
  keywords: seo.keywords,
  ogImage: CATALOG_IMAGE,
})

function firstQueryValue(v: string | string[] | undefined): string {
  if (Array.isArray(v)) return String(v[0] ?? '').trim()
  return String(v ?? '').trim()
}

export default async function TaoGiaoTrinhPage({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>
}) {
  const sp = (await Promise.resolve(searchParams)) ?? {}
  const sessionUser = await getEmailSessionUser()
  const { locale, t } = getServerDictionary()
  const jsonLd = buildJsonLdService(seo.serviceName, seo.serviceDescription, `${SITE_URL}${seo.path}`)
  const faqJsonLd = buildFeatureFaqJsonLd(seo)
  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: seo.serviceName,
    description: seo.pageDescription,
    sku: CURRICULUM_CONTENT_ID,
    image: CATALOG_IMAGE,
    brand: { '@type': 'Brand', name: 'NanoAI' },
    offers: {
      '@type': 'Offer',
      url: `${SITE_URL}${seo.path}`,
      priceCurrency: 'VND',
      price: String(CREDIT_UNIT_PRICE_VND),
      availability: 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
    },
  }
  if (!isCatalogShopper(sessionUser)) {
    const returnPath = buildCurriculumLoginReturnPath(seo.path, sp)
    const loginHref = `/auth/login?next=${encodeURIComponent(returnPath)}`
    const createReturnPath = buildCurriculumLoginReturnPath(seo.path, {
      ...sp,
      tab: firstQueryValue(sp.tab) || 'create',
    })
    const createLoginHref = `/auth/login?next=${encodeURIComponent(createReturnPath)}`
    const hasExplicitDeepLink = Boolean(
      firstQueryValue(sp.openCurriculum) || firstQueryValue(sp.tab)
    )
    const emailAuthEnabled =
      process.env.EMAIL_AUTH_ENABLED === '1' || process.env.EMAIL_AUTH_ENABLED === 'true'
    const googleAuthEnabled = isGoogleOAuthEnabled()
    const phoneLead = isCurriculumPhoneLeadUserAgent(headers().get('user-agent'))
    return (
      <div className={phoneLead ? undefined : 'app-shell'}>
        <JsonLd data={jsonLd} />
        <JsonLd data={faqJsonLd} />
        <JsonLd data={productJsonLd} />
        {phoneLead ? (
          <CurriculumMobileLeadLanding
            copy={t.curriculumMobileLead}
            locale={locale}
            freeBodies={CURRICULUM_DAILY_FREE_BODIES}
            creditVnd={new Intl.NumberFormat('vi-VN').format(CREDIT_UNIT_PRICE_VND)}
            loginHref={loginHref}
          />
        ) : (
          <CurriculumLanding
            copy={t.curriculumLanding}
            loginHref={loginHref}
            createLoginHref={createLoginHref}
            defaultNextPath={returnPath}
            createNextPath={createReturnPath}
            hasExplicitDeepLink={hasExplicitDeepLink}
            locale={locale}
            emailAuthEnabled={emailAuthEnabled}
            googleAuthEnabled={googleAuthEnabled}
          />
        )}
        {phoneLead ? null : <div className="h-16 lg:hidden" aria-hidden />}
      </div>
    )
  }

  const embed = firstQueryValue(sp.embed) === '1'
  const view = firstQueryValue(sp.view)

  // Khi mở bên trong lớp phủ Overlay (`?embed=1`) hoặc chế độ cổ điển (`?view=classic`):
  // giữ nguyên form tạo giáo trình / xem bản chữ & phiếu bài tập gốc.
  if (embed || view === 'classic') {
    return (
      <div className={embed ? 'min-h-screen bg-background' : 'app-shell'}>
        <JsonLd data={jsonLd} />
        <JsonLd data={faqJsonLd} />
        <JsonLd data={productJsonLd} />
        <CreationToolPageShell currentHref={seo.path} hideAside={embed}>
          <TaoGiaoTrinhClientPage initialWebLocale={locale} />
        </CreationToolPageShell>
      </div>
    )
  }

  // Mặc định cho giáo viên đã đăng nhập: vào thẳng Slide Studio (màn hình giảng dạy luôn mở).
  const bootstrap = await loadTeacherStudioBootstrapPg(sessionUser!.id)
  const rawLesson = Number(firstQueryValue(sp.lesson) || '1')
  const initialLesson = Number.isFinite(rawLesson) && rawLesson >= 1 ? Math.floor(rawLesson) : 1

  return (
    <div className="min-h-screen bg-slate-950">
      <JsonLd data={jsonLd} />
      <JsonLd data={faqJsonLd} />
      <JsonLd data={productJsonLd} />
      <TeachingStudioShell
        initialBootstrap={bootstrap}
        initialQuery={{
          openCurriculum: firstQueryValue(sp.openCurriculum) || undefined,
          lesson: initialLesson,
          classId: firstQueryValue(sp.classId) || undefined,
          subject: firstQueryValue(sp.subject) || undefined,
          grade: firstQueryValue(sp.grade) || undefined,
          tab: firstQueryValue(sp.tab) || undefined,
        }}
        locale={locale}
      />
    </div>
  )
}
