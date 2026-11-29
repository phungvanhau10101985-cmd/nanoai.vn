import type { WebLocale } from '@/lib/i18n/config'

export type DepositReassureStep = { title: string; detail: string }

export type DepositReassureLines = readonly [string, string, string, string]

export type DepositReassureSteps = readonly [
  DepositReassureStep,
  DepositReassureStep,
  DepositReassureStep,
  DepositReassureStep,
]

/** Khối tăng chuyển đổi trên trang cọc — cùng nội dung 188 `DepositReassure`, đủ 5 locale. */
export type DepositReassureCopy = {
  label: string
  partial: DepositReassureLines
  full: DepositReassureLines
  note: string
  afterTitle: string
  stepsPartial: DepositReassureSteps
  stepsFull: DepositReassureSteps
}

export const DEPOSIT_REASSURE_COPY: Record<WebLocale, DepositReassureCopy> = {
  vi: {
    label: 'Cam kết khi đặt cọc',
    partial: [
      'Chỉ cọc một phần — còn lại trả khi nhận hàng',
      'Xem hàng trước khi trả phần còn lại',
      'Sai mô tả hoặc lỗi sản xuất: gửi lại hoặc hoàn tiền cọc',
      'Không vừa size: đổi size 1 lần',
    ],
    full: [
      'Cọc đủ, gồm phí ship — không trả thêm khi nhận',
      'Vẫn được xem hàng khi nhận',
      'Sai mô tả hoặc lỗi sản xuất: gửi lại hoặc hoàn tiền cọc',
      'Không vừa size: đổi size 1 lần',
    ],
    note: 'Cọc xong shop mới xuất kho và chuyển về Việt Nam.',
    afterTitle: 'Sau khi cọc',
    stepsPartial: [
      { title: 'Cọc', detail: 'Chuyển khoản' },
      { title: 'Xuất kho', detail: 'Đúng mẫu, size' },
      { title: 'Về Việt Nam', detail: 'Vận chuyển' },
      { title: 'Nhận hàng', detail: 'Xem, trả nốt' },
    ],
    stepsFull: [
      { title: 'Cọc', detail: 'Chuyển khoản' },
      { title: 'Xuất kho', detail: 'Đúng mẫu, size' },
      { title: 'Về Việt Nam', detail: 'Vận chuyển' },
      { title: 'Nhận hàng', detail: 'Xem hàng' },
    ],
  },
  en: {
    label: 'Deposit promise',
    partial: [
      'Pay part now — the rest when you receive it',
      'Inspect the item before paying the rest',
      'Wrong description or a defect: we resend or refund the deposit',
      'Wrong size: one size exchange',
    ],
    full: [
      'Pay in full, shipping included — nothing more on delivery',
      'You can still inspect the item on delivery',
      'Wrong description or a defect: we resend or refund the deposit',
      'Wrong size: one size exchange',
    ],
    note: 'The shop ships from the warehouse to Vietnam only after the deposit arrives.',
    afterTitle: 'After you pay',
    stepsPartial: [
      { title: 'Deposit', detail: 'Bank transfer' },
      { title: 'Leave warehouse', detail: 'Right style and size' },
      { title: 'To Vietnam', detail: 'Shipping' },
      { title: 'Receive', detail: 'Inspect, pay the rest' },
    ],
    stepsFull: [
      { title: 'Deposit', detail: 'Bank transfer' },
      { title: 'Leave warehouse', detail: 'Right style and size' },
      { title: 'To Vietnam', detail: 'Shipping' },
      { title: 'Receive', detail: 'Inspect the item' },
    ],
  },
  zh: {
    label: '定金承诺',
    partial: [
      '只付一部分定金，其余收货时再付',
      '付尾款前可以先验货',
      '与描述不符或有瑕疵：重发或退还定金',
      '尺码不合：可换一次尺码',
    ],
    full: [
      '全额定金含运费，收货时不再付款',
      '收货时仍可先验货',
      '与描述不符或有瑕疵：重发或退还定金',
      '尺码不合：可换一次尺码',
    ],
    note: '定金到账后，店铺才出库并运回越南。',
    afterTitle: '付定金之后',
    stepsPartial: [
      { title: '定金', detail: '转账' },
      { title: '出库', detail: '对版、对码' },
      { title: '运回越南', detail: '运输' },
      { title: '收货', detail: '验货，付尾款' },
    ],
    stepsFull: [
      { title: '定金', detail: '转账' },
      { title: '出库', detail: '对版、对码' },
      { title: '运回越南', detail: '运输' },
      { title: '收货', detail: '验货' },
    ],
  },
  ja: {
    label: 'デポジットの約束',
    partial: [
      '一部だけ入金。残りは受け取り時',
      '残額の前に商品を確認できます',
      '説明と違う、または不良：再送かデポジット返金',
      'サイズが合わない：1回サイズ交換',
    ],
    full: [
      '送料込みの全額。受け取り時の追加なし',
      '受け取り時にも確認できます',
      '説明と違う、または不良：再送かデポジット返金',
      'サイズが合わない：1回サイズ交換',
    ],
    note: '入金後にショップが出庫し、ベトナムへ届けます。',
    afterTitle: '入金のあと',
    stepsPartial: [
      { title: '入金', detail: '振込' },
      { title: '出庫', detail: '型とサイズ' },
      { title: 'ベトナムへ', detail: '配送' },
      { title: '受け取り', detail: '確認して残額' },
    ],
    stepsFull: [
      { title: '入金', detail: '振込' },
      { title: '出庫', detail: '型とサイズ' },
      { title: 'ベトナムへ', detail: '配送' },
      { title: '受け取り', detail: '確認' },
    ],
  },
  ko: {
    label: '보증금 약속',
    partial: [
      '일부만 보증금, 나머지는 받을 때',
      '잔금 전에 상품을 확인',
      '설명과 다르거나 하자: 재발송 또는 보증금 환불',
      '사이즈가 안 맞으면 1회 교환',
    ],
    full: [
      '배송비 포함 전액, 받을 때 추가 없음',
      '받을 때도 상품을 확인',
      '설명과 다르거나 하자: 재발송 또는 보증금 환불',
      '사이즈가 안 맞으면 1회 교환',
    ],
    note: '보증금이 확인되면 매장이 출고해 베트남으로 보냅니다.',
    afterTitle: '보증금 이후',
    stepsPartial: [
      { title: '보증금', detail: '이체' },
      { title: '출고', detail: '디자인·사이즈' },
      { title: '베트남으로', detail: '배송' },
      { title: '수령', detail: '확인 후 잔금' },
    ],
    stepsFull: [
      { title: '보증금', detail: '이체' },
      { title: '출고', detail: '디자인·사이즈' },
      { title: '베트남으로', detail: '배송' },
      { title: '수령', detail: '확인' },
    ],
  },
}

export function getDepositReassureCopy(locale: WebLocale): DepositReassureCopy {
  return DEPOSIT_REASSURE_COPY[locale] ?? DEPOSIT_REASSURE_COPY.vi
}
