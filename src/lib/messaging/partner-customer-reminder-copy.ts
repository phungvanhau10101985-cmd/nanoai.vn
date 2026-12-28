import type { WebLocale } from '@/lib/i18n/config'

type ReminderCopy = {
  cart: {
    subject: string
    subjectOffer: string
    subjectWallet: string
    subjectLastCall: string
    intro: string
    introLastCall: string
    offer: string
    offerMax: string
    offerUntil: string
    offerScope: string
    offerSingle: string
  }
  deposit: {
    subject: string
    subjectOffer: string
    subjectOfferLastCall: string
    subjectFinal: string
    subjectWinback: string
    intro: string
    introFinal: string
    introWinback: string
    amount: string
    offer: string
    offerHow: string
    scanQr: string
    openEach: string
  }
}

export const PARTNER_REMINDER_COPY: Record<WebLocale, ReminderCopy> = {
  vi: {
    cart: {
      subject: 'Bạn còn sản phẩm trong giỏ hàng',
      subjectOffer: 'Tặng bạn mã giảm {discount} cho giỏ hàng',
      subjectWallet: 'Bạn còn mã giảm {discount} chưa dùng',
      subjectLastCall: 'Mã giảm {discount} của bạn sắp hết hạn',
      intro: 'Sản phẩm bạn chọn vẫn đang ở trong giỏ hàng. Bạn có thể hoàn tất đơn bất cứ lúc nào.',
      introLastCall: 'Mã ưu đãi cho giỏ hàng của bạn sẽ hết hạn lúc {until}.',
      offer: 'Mã {code}: giảm {discount}',
      offerMax: ', tối đa {max}',
      offerUntil: ' Hạn dùng đến {until}.',
      offerScope: ' Áp dụng cho sản phẩm chưa giảm giá.',
      offerSingle: ' Không cộng dồn ưu đãi khác.',
    },
    deposit: {
      subject: 'Nhắc đặt cọc đơn {codes}',
      subjectOffer: 'Giảm {offer} cho đơn {codes} nếu cọc trước {until}',
      subjectOfferLastCall: 'Ưu đãi {offer} cho đơn {codes} sắp hết hạn',
      subjectFinal: 'Nhắc lần cuối: đơn {codes} chưa đặt cọc',
      subjectWinback: 'Bạn còn muốn mua đơn {codes} không?',
      intro: 'Đơn {codes} đang chờ đặt cọc để shop bắt đầu xử lý. Nếu bạn vừa chuyển khoản, vui lòng bỏ qua email này.',
      introFinal: 'Đây là lời nhắc cuối cho đơn {codes}. Bạn vẫn muốn mua thì đặt cọc giúp shop nhé.',
      introWinback: 'Đơn {codes} vẫn chưa được đặt cọc. Giá và tồn kho có thể đã thay đổi, bạn nhắn shop kiểm tra lại trước khi chuyển khoản nhé.',
      amount: 'Tiền cọc đơn {code}: {amount}',
      offer: 'Giảm {offer} khi cọc trước {until}.',
      offerHow: 'Số tiền cọc giữ nguyên. Phần giảm tự trừ vào tiền bạn trả khi nhận hàng, áp dụng khi đặt cọc một phần, không cộng dồn ưu đãi khác.',
      scanQr: 'Quét mã QR trong email này để đặt cọc, hoặc bấm nút mở đơn.',
      openEach: 'Mỗi đơn có mã chuyển khoản riêng, bạn mở từng đơn để đặt cọc.',
    },
  },
  en: {
    cart: {
      subject: 'You still have items in your cart',
      subjectOffer: 'Here is {discount} off your cart',
      subjectWallet: 'You have an unused {discount} voucher',
      subjectLastCall: 'Your {discount} voucher is about to expire',
      intro: 'The items you chose are still in your cart. You can complete your order at any time.',
      introLastCall: 'The voucher for your cart expires at {until}.',
      offer: 'Code {code}: {discount} off',
      offerMax: ', up to {max}',
      offerUntil: ' Valid until {until}.',
      offerScope: ' Applies to items that are not already on sale.',
      offerSingle: ' Cannot be combined with other offers.',
    },
    deposit: {
      subject: 'Deposit reminder for order {codes}',
      subjectOffer: '{offer} off order {codes} if you pay the deposit before {until}',
      subjectOfferLastCall: 'Your {offer} offer for order {codes} is about to expire',
      subjectFinal: 'Final reminder: order {codes} is awaiting a deposit',
      subjectWinback: 'Do you still want order {codes}?',
      intro: 'Order {codes} is awaiting a deposit so the shop can start processing it. If you have just paid, please ignore this email.',
      introFinal: 'This is the final reminder for order {codes}. If you still want it, please pay the deposit.',
      introWinback: 'Order {codes} still has no deposit. Prices and stock may have changed, so please check with the shop before transferring money.',
      amount: 'Deposit for order {code}: {amount}',
      offer: '{offer} off when you pay the deposit before {until}.',
      offerHow: 'The deposit amount stays the same. The discount is taken off what you pay on delivery. It applies to partial deposits and cannot be combined with other offers.',
      scanQr: 'Scan the QR code in this email to pay the deposit, or open the order.',
      openEach: 'Each order has its own transfer code. Open each order to pay its deposit.',
    },
  },
  zh: {
    cart: {
      subject: '您的购物车中还有商品',
      subjectOffer: '送您购物车 {discount} 优惠码',
      subjectWallet: '您还有一张未使用的 {discount} 优惠码',
      subjectLastCall: '您的 {discount} 优惠码即将到期',
      intro: '您选择的商品仍在购物车中，您可以随时完成订单。',
      introLastCall: '您的购物车优惠码将于 {until} 到期。',
      offer: '优惠码 {code}：减 {discount}',
      offerMax: '，最高 {max}',
      offerUntil: ' 有效期至 {until}。',
      offerScope: ' 适用于未打折商品。',
      offerSingle: ' 不可与其他优惠叠加。',
    },
    deposit: {
      subject: '提醒支付订单 {codes} 定金',
      subjectOffer: '{until} 前支付定金，订单 {codes} 立减 {offer}',
      subjectOfferLastCall: '订单 {codes} 的 {offer} 优惠即将到期',
      subjectFinal: '最后提醒：订单 {codes} 尚未支付定金',
      subjectWinback: '您还想购买订单 {codes} 吗？',
      intro: '订单 {codes} 正在等待定金，店铺收到后即开始处理。如果您刚刚已付款，请忽略本邮件。',
      introFinal: '这是订单 {codes} 的最后一次提醒。如仍需购买，请支付定金。',
      introWinback: '订单 {codes} 尚未支付定金。价格和库存可能已有变化，转账前请先与店铺确认。',
      amount: '订单 {code} 定金：{amount}',
      offer: '{until} 前支付定金可减 {offer}。',
      offerHow: '定金金额不变，优惠将从收货时的应付金额中扣除。仅适用于部分定金，不可与其他优惠叠加。',
      scanQr: '请扫描邮件中的二维码支付定金，或打开订单。',
      openEach: '每笔订单都有单独的转账码，请分别打开订单支付定金。',
    },
  },
  ja: {
    cart: {
      subject: 'カートに商品が残っています',
      subjectOffer: 'カートで使える {discount} 割引クーポンをプレゼント',
      subjectWallet: '未使用の {discount} 割引クーポンがあります',
      subjectLastCall: '{discount} 割引クーポンの期限が近づいています',
      intro: 'お選びいただいた商品はカートに残っています。いつでもご注文を完了できます。',
      introLastCall: 'カート用クーポンは {until} に期限切れとなります。',
      offer: 'コード {code}：{discount} 割引',
      offerMax: '（上限 {max}）',
      offerUntil: ' 有効期限：{until}。',
      offerScope: ' セール対象外の商品に適用されます。',
      offerSingle: ' 他の特典との併用はできません。',
    },
    deposit: {
      subject: 'ご注文 {codes} の手付金のご案内',
      subjectOffer: '{until} までの手付金お支払いで、ご注文 {codes} を {offer} 割引',
      subjectOfferLastCall: 'ご注文 {codes} の {offer} 割引の期限が近づいています',
      subjectFinal: '最後のご案内：ご注文 {codes} の手付金が未払いです',
      subjectWinback: 'ご注文 {codes} の購入をご希望ですか？',
      intro: 'ご注文 {codes} は手付金の確認後に処理を開始します。お支払い直後の場合は、このメールを無視してください。',
      introFinal: 'ご注文 {codes} に関する最後のご案内です。購入をご希望の場合は手付金をお支払いください。',
      introWinback: 'ご注文 {codes} の手付金はまだ確認できていません。価格や在庫が変わっている可能性があるため、お振込み前に店舗へご確認ください。',
      amount: 'ご注文 {code} の手付金：{amount}',
      offer: '{until} までに手付金をお支払いいただくと {offer} 割引。',
      offerHow: '手付金の金額は変わりません。割引は受け取り時のお支払い額から差し引かれます。一部手付金のご注文が対象で、他の特典とは併用できません。',
      scanQr: 'メールのQRコードから手付金をお支払いいただくか、注文を開いてください。',
      openEach: 'ご注文ごとに振込コードが異なります。それぞれの注文を開いてお支払いください。',
    },
  },
  ko: {
    cart: {
      subject: '장바구니에 상품이 남아 있습니다',
      subjectOffer: '장바구니에 사용할 {discount} 할인 코드를 드립니다',
      subjectWallet: '사용하지 않은 {discount} 할인 코드가 있습니다',
      subjectLastCall: '{discount} 할인 코드가 곧 만료됩니다',
      intro: '선택하신 상품이 아직 장바구니에 있습니다. 언제든지 주문을 완료하실 수 있습니다.',
      introLastCall: '장바구니 할인 코드는 {until}에 만료됩니다.',
      offer: '코드 {code}: {discount} 할인',
      offerMax: ' (최대 {max})',
      offerUntil: ' 유효 기간: {until}까지.',
      offerScope: ' 할인 중이 아닌 상품에 적용됩니다.',
      offerSingle: ' 다른 혜택과 중복 사용할 수 없습니다.',
    },
    deposit: {
      subject: '주문 {codes} 계약금 안내',
      subjectOffer: '{until} 전에 계약금을 결제하면 주문 {codes} {offer} 할인',
      subjectOfferLastCall: '주문 {codes}의 {offer} 할인이 곧 종료됩니다',
      subjectFinal: '마지막 안내: 주문 {codes} 계약금 미결제',
      subjectWinback: '주문 {codes}을(를) 아직 원하시나요?',
      intro: '주문 {codes}은(는) 계약금 확인 후 처리가 시작됩니다. 방금 결제하셨다면 이 메일을 무시해 주세요.',
      introFinal: '주문 {codes}에 대한 마지막 안내입니다. 구매를 원하시면 계약금을 결제해 주세요.',
      introWinback: '주문 {codes}의 계약금이 아직 결제되지 않았습니다. 가격과 재고가 변경되었을 수 있으니 이체 전에 샵에 확인해 주세요.',
      amount: '주문 {code} 계약금: {amount}',
      offer: '{until} 전에 계약금을 결제하면 {offer} 할인.',
      offerHow: '계약금 금액은 그대로입니다. 할인은 수령 시 결제 금액에서 차감됩니다. 일부 계약금 주문에 적용되며 다른 혜택과 중복되지 않습니다.',
      scanQr: '메일의 QR 코드로 계약금을 결제하거나 주문을 열어 주세요.',
      openEach: '주문마다 이체 코드가 다릅니다. 각 주문을 열어 계약금을 결제해 주세요.',
    },
  },
}

export function fillReminderCopy(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => vars[key] ?? match)
}

export function reminderVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.max(0, Math.round(amount || 0)))}đ`
}

/** "20:00 28/12" theo giờ Việt Nam. */
export function reminderUntilLabel(at: Date): string {
  const vn = new Date(at.getTime() + 7 * 3600_000)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(vn.getUTCHours())}:${pad(vn.getUTCMinutes())} ${pad(vn.getUTCDate())}/${pad(vn.getUTCMonth() + 1)}`
}

export type DepositReminderCopyInput = {
  locale: WebLocale
  step: number
  winback: boolean
  orders: Array<{ code: string; requiredAmount: number }>
  offerAmount: number
  offerUntil: Date | null
}

export function formatDepositReminderCopy(input: DepositReminderCopyInput): { subjectRest: string; text: string } {
  const t = PARTNER_REMINDER_COPY[input.locale].deposit
  const vars = {
    codes: input.orders.map((order) => order.code).join(', '),
    offer: reminderVnd(input.offerAmount),
    until: input.offerUntil ? reminderUntilLabel(input.offerUntil) : '',
  }
  const fill = (template: string) => fillReminderCopy(template, vars)
  if (input.winback) return { subjectRest: fill(t.subjectWinback), text: fill(t.introWinback) }
  const hasOffer = input.offerAmount > 0 && input.offerUntil != null
  const final = input.step === 3
  const subjectRest = hasOffer
    ? fill(final ? t.subjectOfferLastCall : t.subjectOffer)
    : fill(final ? t.subjectFinal : t.subject)
  const text = [
    fill(final && !hasOffer ? t.introFinal : t.intro),
    ...input.orders.map((order) =>
      fillReminderCopy(t.amount, { code: order.code, amount: reminderVnd(order.requiredAmount) })
    ),
    ...(hasOffer ? [`${fill(t.offer)} ${t.offerHow}`] : []),
    input.orders.length > 1 ? t.openEach : t.scanQr,
  ].join('\n')
  return { subjectRest, text }
}

export type CartReminderOffer = {
  kind: 'offer' | 'wallet'
  code: string
  discountPercent: number | null
  discountAmount: number | null
  maxDiscountAmount: number | null
  expiresAt: Date | null
  fullPriceOnly: boolean
}

export function formatCartReminderCopy(input: {
  locale: WebLocale
  step: number
  offer: CartReminderOffer | null
}): { subjectRest: string; intro: string; offerLine: string } {
  const t = PARTNER_REMINDER_COPY[input.locale].cart
  const offer = input.offer
  if (!offer) return { subjectRest: t.subject, intro: t.intro, offerLine: '' }
  const vars = {
    code: offer.code,
    discount: offer.discountPercent ? `${offer.discountPercent}%` : reminderVnd(offer.discountAmount ?? 0),
    max: offer.maxDiscountAmount ? reminderVnd(offer.maxDiscountAmount) : '',
    until: offer.expiresAt ? reminderUntilLabel(offer.expiresAt) : '',
  }
  const fill = (template: string) => fillReminderCopy(template, vars)
  const lastCall = input.step === 3 && offer.expiresAt != null
  const offerLine =
    fill(t.offer) +
    (offer.discountPercent && offer.maxDiscountAmount ? fill(t.offerMax) : '') +
    '.' +
    (offer.expiresAt ? fill(t.offerUntil) : '') +
    (offer.fullPriceOnly ? t.offerScope : '') +
    t.offerSingle
  return {
    subjectRest: fill(lastCall ? t.subjectLastCall : offer.kind === 'wallet' ? t.subjectWallet : t.subjectOffer),
    intro: lastCall ? fill(t.introLastCall) : t.intro,
    offerLine,
  }
}
