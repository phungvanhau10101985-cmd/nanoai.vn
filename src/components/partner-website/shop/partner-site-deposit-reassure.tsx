import type { WebLocale } from '@/lib/i18n/config'
import { getDepositReassureCopy } from '@/lib/partner-website/shop/deposit-reassure-copy'
import { PartnerSiteTrustConfirmList } from '@/components/partner-website/shop/partner-site-trust-confirm-list'

type Props = {
  locale: WebLocale
  mode: 'partial' | 'full'
}

/** Cam kết + 4 bước sau cọc. Nằm sau mức % và trước QR. */
export function PartnerSiteDepositReassure({ locale, mode }: Props) {
  const copy = getDepositReassureCopy(locale)
  const items = mode === 'full' ? copy.full : copy.partial
  const steps = mode === 'full' ? copy.stepsFull : copy.stepsPartial

  return (
    <section className="pw-shop-deposit-reassure" aria-label={copy.label}>
      <div className="pw-shop-deposit-reassure-card">
        <PartnerSiteTrustConfirmList items={items} label={copy.label} />
        <p className="pw-shop-deposit-reassure-note">{copy.note}</p>
        <div className="pw-shop-deposit-reassure-steps">
          <p className="pw-shop-deposit-reassure-kicker">{copy.afterTitle}</p>
          <ol className="pw-shop-deposit-steps">
            {steps.map((step, index) => (
              <li key={step.title} className={index === 0 ? 'is-now' : undefined}>
                <span className="n">{index + 1}</span>
                <span className="t">{step.title}</span>
                <span className="d">{step.detail}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
