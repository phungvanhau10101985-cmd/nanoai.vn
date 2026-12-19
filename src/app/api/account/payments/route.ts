import { randomInt } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { getUserForAction } from '@/lib/auth'
import { CREDIT_UNIT_PRICE_VND } from '@/lib/credit-unit-price'
import {
  insertPendingPayment,
  listActivePaymentConfigs,
  listPaymentsForUser,
} from '@/lib/db/payments-repo'
import { buildSePayQrImgUrl } from '@/lib/sepay-qr'

export const dynamic = 'force-dynamic'

const MAX_TOPUP_AMOUNT_VND = 500_000_000

function generateServerTransferContent(): string {
  const rawPrefix = (process.env.NEXT_PUBLIC_SEPAY_CONTENT_PREFIX || 'DH').toUpperCase()
  const prefix = rawPrefix.replace(/[^A-Z0-9]/g, '').slice(0, 5) || 'DH'
  const minLengthEnv = Number(process.env.NEXT_PUBLIC_SEPAY_CONTENT_SUFFIX_MIN_LENGTH || '8')
  const maxLengthEnv = Number(process.env.NEXT_PUBLIC_SEPAY_CONTENT_SUFFIX_MAX_LENGTH || '10')
  const minLength = Number.isFinite(minLengthEnv) ? Math.max(8, Math.min(10, Math.floor(minLengthEnv))) : 8
  const maxLength = Number.isFinite(maxLengthEnv) ? Math.max(minLength, Math.min(10, Math.floor(maxLengthEnv))) : 10
  const maxValue = 10 ** maxLength
  const randomNumber = randomInt(0, maxValue)
  const suffix = randomNumber.toString().padStart(maxLength, '0')
  return `SEVQR ${prefix}${suffix}`
}

function buildServerQrUrl(input: {
  bankAccount: string
  bankId: string
  amount: number
  content: string
  templateUrl?: string | null
}): string {
  const baseOptions = {
    acc: input.bankAccount,
    bank: input.bankId,
    amount: input.amount,
    des: input.content,
  }
  const tpl = String(input.templateUrl ?? '').trim()
  if (!tpl) return buildSePayQrImgUrl(baseOptions)
  try {
    const replaced = tpl
      .replace('{bank_acc}', input.bankAccount)
      .replace('{bank_id}', input.bankId)
      .replace('{amount}', String(input.amount))
      .replace('{content}', input.content)
    const parsed = new URL(replaced)
    if (parsed.protocol !== 'https:') return buildSePayQrImgUrl(baseOptions)
    parsed.searchParams.set('acc', input.bankAccount)
    parsed.searchParams.set('bank', input.bankId)
    parsed.searchParams.set('amount', String(input.amount))
    parsed.searchParams.set('des', input.content)
    return parsed.toString()
  } catch {
    return buildSePayQrImgUrl(baseOptions)
  }
}

/** GET: lịch sử / danh sách payments của user đăng nhập. */
export async function GET(request: NextRequest) {
  try {
    const auth = await getUserForAction()
    if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })
    const { searchParams } = new URL(request.url)
    const limit = Math.min(500, Math.max(1, parseInt(searchParams.get('limit') || '50', 10) || 50))
    const status = searchParams.get('status')?.trim() || undefined
    const payments = await listPaymentsForUser(auth.user.id, { limit, status: status || null })
    return NextResponse.json({ payments })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Lỗi không xác định.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

type PostBody = {
  amount?: number
  payment_config_id?: string
  bank_account?: string
}

/**
 * POST: tạo giao dịch pending (QR).
 * Toàn bộ số credit, mã nội dung chuyển khoản, tài khoản ngân hàng nhận tiền và qr_url
 * được tính/sinh phía server từ `payment_configs` — không tin dữ liệu client gửi lên.
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await getUserForAction()
    if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: 401 })

    let body: PostBody
    try {
      body = (await request.json()) as PostBody
    } catch {
      return NextResponse.json({ error: 'JSON không hợp lệ.' }, { status: 400 })
    }

    const rawAmount = Number(body.amount)
    if (
      !Number.isFinite(rawAmount) ||
      !Number.isInteger(rawAmount) ||
      rawAmount < CREDIT_UNIT_PRICE_VND ||
      rawAmount > MAX_TOPUP_AMOUNT_VND
    ) {
      return NextResponse.json({ error: 'Số tiền không hợp lệ.' }, { status: 400 })
    }
    const amount = rawAmount
    const creditsAdded = Math.floor(amount / CREDIT_UNIT_PRICE_VND)
    if (!Number.isFinite(creditsAdded) || creditsAdded < 1) {
      return NextResponse.json({ error: 'Số credits không hợp lệ.' }, { status: 400 })
    }

    const configs = await listActivePaymentConfigs()
    if (!configs.length) {
      return NextResponse.json({ error: 'Chưa cấu hình tài khoản nhận thanh toán.' }, { status: 503 })
    }
    const requestedConfigId = String(body.payment_config_id ?? '').trim()
    const requestedBankAcc = String(body.bank_account ?? '').trim()
    const selectedConfig =
      (requestedConfigId ? configs.find((c) => c.id === requestedConfigId) : undefined) ||
      (requestedBankAcc ? configs.find((c) => c.bank_account.trim() === requestedBankAcc) : undefined) ||
      configs[0]

    const transactionContent = generateServerTransferContent()
    const qrUrl = buildServerQrUrl({
      bankAccount: selectedConfig.bank_account,
      bankId: selectedConfig.bank_id,
      amount,
      content: transactionContent,
      templateUrl: selectedConfig.qr_template_url,
    })

    const payment = await insertPendingPayment({
      userId: auth.user.id,
      amount,
      creditsAdded,
      transactionContent,
      bankAccount: selectedConfig.bank_account,
      bankName: selectedConfig.bank_name,
      qrUrl,
    })
    return NextResponse.json({ payment })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Lỗi không xác định.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
