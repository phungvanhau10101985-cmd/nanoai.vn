/**
 * Mặt trang cọc bám 188. Gắn cả trong theme shop lẫn ngay trên trang React,
 * kẻo cache theme cũ để nút thành chữ trần và 4 bước dính một dòng.
 */
export const PW_DEPOSIT_FACE_CSS = `
.pw-shop-deposit-reassure [data-pw-trust-list]{display:grid!important;grid-template-columns:1fr!important;gap:6px 12px!important;margin:0!important;padding:0!important;list-style:none!important}
@media(min-width:640px){.pw-shop-deposit-reassure [data-pw-trust-list]{grid-template-columns:1fr 1fr!important}}
.pw-shop-deposit-reassure [data-pw-trust-list] li{display:flex!important;align-items:flex-start!important;gap:6px!important;min-width:0!important;margin:0!important;padding:0!important;font-size:12px!important;line-height:1.35!important;font-weight:500!important;color:#1f2937!important}
.pw-shop-deposit-reassure [data-pw-trust-mark]{margin-top:1px!important;width:18px!important;height:18px!important;min-width:18px!important;max-width:18px!important;border-radius:999px!important;background:var(--pw-buy,var(--pw-primary))!important;color:#fff!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;flex:0 0 18px!important;overflow:hidden!important}
.pw-shop-deposit-reassure [data-pw-trust-mark] svg{width:12px!important;height:12px!important;max-width:12px!important;max-height:12px!important;display:block!important;stroke:#fff!important}
.pw-shop-deposit-reassure-kicker{margin:0 0 8px!important;font-size:10px!important;font-weight:700!important;letter-spacing:.04em!important;text-transform:uppercase!important;color:var(--pw-buy,var(--pw-primary))!important}
.pw-shop-deposit-steps{position:relative!important;display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:4px!important;margin:0!important;padding:0!important;list-style:none!important}
.pw-shop-deposit-steps::before{content:"";position:absolute;left:12.5%;right:12.5%;top:11px;height:1px;background:color-mix(in srgb,var(--pw-buy,var(--pw-primary)) 45%,#fff)}
.pw-shop-deposit-steps li{position:relative!important;z-index:1!important;display:flex!important;flex-direction:column!important;align-items:center!important;text-align:center!important;min-width:0!important;margin:0!important;padding:0!important}
.pw-shop-deposit-steps .n{width:24px!important;height:24px!important;min-width:24px!important;border-radius:999px!important;display:flex!important;align-items:center!important;justify-content:center!important;font-size:11px!important;font-weight:800!important;line-height:1!important;background:#fff!important;color:var(--pw-buy,var(--pw-primary))!important;box-shadow:0 0 0 1px var(--pw-buy,var(--pw-primary))!important}
.pw-shop-deposit-steps li.is-now .n{background:var(--pw-buy,var(--pw-primary))!important;color:#fff!important;box-shadow:none!important}
.pw-shop-deposit-steps .t{display:block!important;margin-top:4px!important;font-size:11px!important;font-weight:700!important;line-height:1.2!important;color:#111827!important}
.pw-shop-deposit-steps .d{display:none!important}
@media(min-width:640px){.pw-shop-deposit-steps .d{display:block!important;margin-top:2px!important;font-size:10px!important;line-height:1.2!important;font-weight:400!important;color:#6b7280!important}}
.pw-shop-deposit-bank-pay-wrap{width:100%!important;align-self:stretch!important;display:flex!important;justify-content:center!important}
.pw-shop-deposit-bank-pay{display:inline-flex!important;align-items:center!important;justify-content:center!important;box-sizing:border-box!important;width:100%!important;max-width:280px!important;min-height:44px!important;margin:0!important;padding:10px 16px!important;border:none!important;border-radius:12px!important;background:var(--pw-buy,var(--pw-primary))!important;color:#fff!important;font:inherit!important;font-weight:700!important;font-size:14px!important;line-height:1.3!important;letter-spacing:0!important;text-transform:none!important;cursor:pointer!important;-webkit-appearance:none!important;appearance:none!important}
.pw-shop-deposit-qr-note{margin:0!important;width:100%!important;max-width:280px!important;text-align:center!important;font-size:11px!important;line-height:1.4!important;color:#6b7280!important}
.pw-shop-deposit-qr-actions{display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;align-items:stretch!important;gap:8px!important;width:100%!important;max-width:280px!important}
.pw-shop-deposit-qr-actions .pw-shop-deposit-qr-dl{flex:1 1 auto!important;width:auto!important;max-width:none!important;min-width:0!important}
.pw-shop-deposit-zalo{display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:6px!important;box-sizing:border-box!important;min-height:44px!important;padding:8px 12px!important;border-radius:12px!important;border:1px solid #0068FF!important;background:#fff!important;color:#0068FF!important;font:inherit!important;font-weight:700!important;font-size:14px!important;line-height:1.2!important;cursor:pointer!important;flex:0 0 auto!important;white-space:nowrap!important;-webkit-appearance:none!important;appearance:none!important}
.pw-shop-deposit-zalo svg{width:16px!important;height:16px!important;max-width:16px!important;max-height:16px!important;flex-shrink:0!important}
.pw-shop-deposit-why-box{width:100%!important;max-width:280px!important;border:1px solid #e5e7eb!important;border-radius:12px!important;background:#fff!important;text-align:left!important;overflow:hidden!important}
.pw-shop-deposit-why-toggle{display:flex!important;width:100%!important;min-height:44px!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;padding:10px 12px!important;border:0!important;background:#fff!important;color:#1f2937!important;font:inherit!important;font-weight:700!important;font-size:14px!important;text-align:left!important;cursor:pointer!important;-webkit-appearance:none!important;appearance:none!important}
.pw-shop-deposit-why-toggle svg{width:16px!important;height:16px!important;max-width:16px!important;max-height:16px!important}
@media(max-width:899px){
  .pw-shop-deposit-bank-pay,.pw-shop-deposit-qr-note,.pw-shop-deposit-qr-actions,.pw-shop-deposit-why-box{max-width:none!important}
}
`
