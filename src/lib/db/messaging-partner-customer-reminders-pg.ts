import { getPgPool, isPgConfigured } from '@/lib/db/pool'
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import {
  CUSTOMER_REMINDER_MAX_ATTEMPTS,
  CUSTOMER_REMINDER_OFFER_COOLDOWN_DAYS,
  type ReminderLog,
  type ReminderVariant,
} from '@/lib/messaging/partner-customer-reminder-rules'

export const PARTNER_CART_REMINDER_PROMO_CODE = 'CARTSAVE10'

/** SePay / ảnh chuyển khoản báo chậm vài phút; chủ shop xác nhận tay có thể sang hôm sau. */
export const DEPOSIT_OFFER_BANK_GRACE_MINUTES = 30
export const DEPOSIT_OFFER_OWNER_GRACE_MINUTES = 12 * 60

export type ReminderFlow = 'cart' | 'deposit'

export type PartnerCustomerReminderSettings = {
  enabled: boolean
  depositOfferPercent: number
  depositOfferMaxAmount: number
}

const DISABLED: PartnerCustomerReminderSettings = {
  enabled: false,
  depositOfferPercent: 10,
  depositOfferMaxAmount: 150_000,
}

function schemaMissing(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code
  return code === '42P01' || code === '42703'
}

export async function fetchPartnerCustomerReminderSettingsFromPg(
  partnerId: string
): Promise<PartnerCustomerReminderSettings> {
  if (!isPgConfigured()) return DISABLED
  try {
    const row = await pgQueryOne<{ enabled: boolean; percent: number; max_amount: number }>(
      `select customer_reminders_enabled as enabled,
              deposit_offer_percent::float8 as percent,
              deposit_offer_max_amount::float8 as max_amount
       from public.messaging_partner_email_send_settings
       where partner_id = $1::uuid`,
      [partnerId]
    )
    if (!row) return DISABLED
    return {
      enabled: row.enabled === true,
      depositOfferPercent: Number(row.percent) || 0,
      depositOfferMaxAmount: Number(row.max_amount) || 0,
    }
  } catch (error) {
    if (!schemaMissing(error)) console.warn('[fetchPartnerCustomerReminderSettingsFromPg]', error)
    return DISABLED
  }
}

/** Shop đang bật chương trình. Chưa chạy migration → danh sách rỗng, mọi thứ như cũ. */
export async function listPartnerCustomerReminderEnabledIdsFromPg(): Promise<string[]> {
  if (!isPgConfigured()) return []
  try {
    const rows = await pgQuery<{ partner_id: string }>(
      `select s.partner_id::text
       from public.messaging_partner_email_send_settings s
       join public.messaging_partners p on p.id = s.partner_id
       where s.customer_reminders_enabled = true and p.is_active = true`
    )
    return rows.map((row) => row.partner_id)
  } catch (error) {
    if (!schemaMissing(error)) console.warn('[listPartnerCustomerReminderEnabledIdsFromPg]', error)
    return []
  }
}

export async function savePartnerCustomerReminderSettingsFromPg(input: {
  partnerId: string
  enabled: boolean
  depositOfferPercent: number
  depositOfferMaxAmount: number
}): Promise<boolean> {
  if (!isPgConfigured()) return false
  const percent = Math.max(0, Math.min(15, Number(input.depositOfferPercent) || 0))
  const maxAmount = Math.max(0, Math.round(Number(input.depositOfferMaxAmount) || 0))
  const client = await getPgPool().connect()
  try {
    await client.query('begin')
    await client.query(
      `insert into public.messaging_partner_email_send_settings (partner_id)
       values ($1::uuid) on conflict (partner_id) do nothing`,
      [input.partnerId]
    )
    const before = await client.query<{ enabled: boolean }>(
      `select customer_reminders_enabled as enabled
       from public.messaging_partner_email_send_settings
       where partner_id = $1::uuid for update`,
      [input.partnerId]
    )
    await client.query(
      `update public.messaging_partner_email_send_settings
       set customer_reminders_enabled = $2, deposit_offer_percent = $3,
           deposit_offer_max_amount = $4, updated_at = now()
       where partner_id = $1::uuid`,
      [input.partnerId, input.enabled, percent, maxAmount]
    )
    const wasEnabled = before.rows[0]?.enabled === true
    if (input.enabled && !wasEnabled) {
      // Mã riêng của chương trình; mã bỏ giỏ sẵn có của shop giữ nguyên và chạy lại khi tắt.
      await client.query(
        `insert into public.messaging_partner_promotions (
           partner_id, code, name, name_i18n, description, description_i18n,
           discount_type, discount_percent, max_discount_amount, per_user_limit,
           is_active, is_public_redeemable, auto_grant_valid_days, exclude_sale_items
         ) values (
           $1::uuid, $2, 'Hoàn tất giỏ hàng',
           '{"vi":"Hoàn tất giỏ hàng","en":"Complete your cart","zh":"完成购物车","ja":"カートを完了","ko":"장바구니 완료"}'::jsonb,
           'Ưu đãi nhắc hoàn tất giỏ hàng.',
           '{"vi":"Ưu đãi nhắc hoàn tất giỏ hàng.","en":"A reminder reward to complete your cart.","zh":"完成购物车提醒优惠。","ja":"カート完了リマインド特典。","ko":"장바구니 완료 알림 혜택."}'::jsonb,
           'percent', 10, 150000, 10, true, false, 2, true
         ) on conflict do nothing`,
        [input.partnerId, PARTNER_CART_REMINDER_PROMO_CODE]
      )
    } else if (!input.enabled && wasEnabled) {
      // Đơn đã qua chương trình không được luồng nhắc 2h/20h cũ gửi dồn lại.
      await client.query(
        `update public.messaging_partner_orders
         set deposit_reminded_at_2h = coalesce(deposit_reminded_at_2h, now()),
             deposit_reminded_at_20h = case when created_at <= now() - interval '20 hours'
               then coalesce(deposit_reminded_at_20h, now()) else deposit_reminded_at_20h end
         where partner_id = $1::uuid and status in ('awaiting_payment', 'payment_checking')
           and created_at <= now() - interval '1 hour'`,
        [input.partnerId]
      )
    }
    await client.query('commit')
    return true
  } catch (error) {
    await client.query('rollback').catch(() => undefined)
    console.warn('[savePartnerCustomerReminderSettingsFromPg]', error)
    return false
  } finally {
    client.release()
  }
}

export type CartReminderCandidate = {
  identityKey: string
  guestAccountId: string | null
  linkedUserId: string | null
  emailNormalized: string | null
  touchedAt: Date
  cartItems: unknown
}

export async function listCartReminderCandidatesFromPg(
  partnerId: string,
  now: Date
): Promise<CartReminderCandidate[]> {
  const rows = await pgQuery<{
    identity_key: string
    guest_account_id: string | null
    linked_user_id: string | null
    email_normalized: string | null
    touched_at: Date | string
    cart_items: unknown
  }>(
    `select c.account_key as identity_key, conv.guest_account_id::text, conv.linked_user_id::text,
            ga.email_normalized, c.updated_at as touched_at, c.cart_items
     from public.messaging_guest_carts c
     join lateral (
       select cc.guest_account_id, cc.linked_user_id
       from public.customer_care_conversations cc
       where cc.partner_id = c.partner_id
         and (cc.guest_account_id::text = c.account_key or cc.linked_user_id::text = c.account_key
              or cc.external_thread_id = c.account_key)
       order by cc.updated_at desc
       limit 1
     ) conv on conv.guest_account_id is not null or conv.linked_user_id is not null
     left join public.messaging_guest_accounts ga
       on ga.partner_id = c.partner_id and ga.id = conv.guest_account_id
     where c.partner_id = $1::uuid
       and jsonb_typeof(c.cart_items) = 'array' and jsonb_array_length(c.cart_items) > 0
       and c.updated_at <= $2::timestamptz - interval '3 hours'
       and c.updated_at >= $2::timestamptz - interval '30 days'
       and not exists (
         select 1 from public.messaging_partner_orders o
         join public.customer_care_conversations oc on oc.id = o.conversation_id
         where o.partner_id = c.partner_id and o.status <> 'cancelled'
           and (oc.guest_account_id = conv.guest_account_id or oc.linked_user_id = conv.linked_user_id)
           and (
             -- Đặt đơn xong giỏ được ghi lại ngay sau đó.
             o.created_at >= c.updated_at - interval '10 minutes'
             or (o.status = 'awaiting_payment' and coalesce(o.required_amount, 0) > 0
                 and o.created_at >= $2::timestamptz - interval '7 days')
           )
       )
     order by c.updated_at desc
     limit 1000`,
    [partnerId, now]
  )
  return rows.map((row) => ({
    identityKey: row.identity_key,
    guestAccountId: row.guest_account_id,
    linkedUserId: row.linked_user_id,
    emailNormalized: row.email_normalized,
    touchedAt: new Date(row.touched_at),
    cartItems: row.cart_items,
  }))
}

export type DepositReminderOrder = {
  id: string
  groupId: string | null
  conversationId: string | null
  email: string
  paymentReference: string
  paymentQrUrl: string
  requiredAmount: number
  paidAmount: number
  subtotalAmount: number
  amountAfterDiscount: number
  depositPercent: number
  createdAt: Date
  offerAmount: number
  offerExpiresAt: Date | null
  boughtLater: boolean
  /** Lần mua tách đơn mà có đơn khác đã cọc / không còn chờ cọc. */
  groupPartlySettled: boolean
}

export async function listDepositReminderOrdersFromPg(
  partnerId: string,
  now: Date
): Promise<DepositReminderOrder[]> {
  const rows = await pgQuery<Record<string, unknown>>(
    `select o.id::text, o.checkout_group_id::text as group_id, o.conversation_id::text,
            lower(trim(o.customer_email)) as email,
            coalesce(o.payment_reference, '') as payment_reference,
            coalesce(o.payment_qr_url, '') as payment_qr_url,
            coalesce(o.required_amount, 0)::float8 as required_amount,
            coalesce(o.paid_amount, 0)::float8 as paid_amount,
            coalesce(o.subtotal_amount, 0)::float8 as subtotal_amount,
            coalesce(nullif(o.amount_after_discount, 0), o.subtotal_amount, 0)::float8 as amount_after_discount,
            coalesce(o.deposit_percent, 0)::float8 as deposit_percent,
            o.created_at, o.deposit_offer_amount::float8 as offer_amount, o.deposit_offer_expires_at,
            exists (
              select 1 from public.messaging_partner_orders later
              where later.partner_id = o.partner_id and later.created_at > o.created_at
                and lower(trim(later.customer_email)) = lower(trim(o.customer_email))
                and later.status <> 'cancelled'
                and (o.checkout_group_id is null or later.checkout_group_id is distinct from o.checkout_group_id)
                and (later.status = 'paid_verified' or coalesce(later.required_amount, 0) <= 0)
            ) as bought_later,
            (o.checkout_group_id is not null and exists (
              select 1 from public.messaging_partner_orders sib
              where sib.partner_id = o.partner_id and sib.checkout_group_id = o.checkout_group_id
                and sib.id <> o.id and sib.status not in ('awaiting_payment', 'cancelled')
            )) as group_partly_settled
     from public.messaging_partner_orders o
     where o.partner_id = $1::uuid and o.status = 'awaiting_payment'
       and coalesce(o.shipping_status, 'pending') = 'pending'
       and coalesce(o.required_amount, 0) > 0 and coalesce(o.paid_amount, 0) <= 0
       and coalesce(o.deposit_exception, false) = false
       and position('@' in coalesce(o.customer_email, '')) > 1
       and o.created_at <= $2::timestamptz - interval '1 hour'
       and o.created_at >= $2::timestamptz - interval '30 days'
     order by o.created_at desc, coalesce(o.split_index, 1) asc
     limit 1000`,
    [partnerId, now]
  )
  const num = (value: unknown) => Math.max(0, Number(value) || 0)
  return rows.map((row) => ({
    id: String(row.id),
    groupId: row.group_id ? String(row.group_id) : null,
    conversationId: row.conversation_id ? String(row.conversation_id) : null,
    email: String(row.email),
    paymentReference: String(row.payment_reference),
    paymentQrUrl: String(row.payment_qr_url),
    requiredAmount: num(row.required_amount),
    paidAmount: num(row.paid_amount),
    subtotalAmount: num(row.subtotal_amount),
    amountAfterDiscount: num(row.amount_after_discount),
    depositPercent: num(row.deposit_percent),
    createdAt: new Date(row.created_at as string),
    offerAmount: num(row.offer_amount),
    offerExpiresAt: row.deposit_offer_expires_at ? new Date(row.deposit_offer_expires_at as string) : null,
    boughtLater: row.bought_later === true,
    groupPartlySettled: row.group_partly_settled === true,
  }))
}

export async function fetchDepositReminderLinesFromPg(orderIds: string[]): Promise<
  Array<{
    orderId: string
    inventoryId: string | null
    quantity: number
    unitPrice: number
    color: string
    size: string
    isWarehouse: boolean
  }>
> {
  return pgQuery(
    `select order_id::text as "orderId", product_inventory_id::text as "inventoryId",
            quantity::int as quantity, unit_price::float8 as "unitPrice",
            coalesce(variant_color, '') as color, coalesce(variant_size, '') as size,
            coalesce(is_warehouse_item, false) as "isWarehouse"
     from public.messaging_partner_order_lines where order_id = any($1::uuid[])`,
    [orderIds]
  )
}

type LogDbRow = {
  id: string | number
  subject_key: string
  identity_key: string | null
  step: number
  status: ReminderLog['status']
  attempts: number
  variant: ReminderVariant
  created_at: Date | string
  offer_expires_at: Date | string | null
  offer_amount: string | number
  grant_id: string | null
}

const LOG_SELECT = `id, subject_key, identity_key, step, status, attempts, variant, created_at,
  offer_expires_at, offer_amount, grant_id::text`

function mapLog(row: LogDbRow): ReminderLog & { identityKey: string | null } {
  return {
    id: Number(row.id),
    subjectKey: row.subject_key,
    identityKey: row.identity_key,
    step: Number(row.step),
    status: row.status,
    attempts: Number(row.attempts) || 0,
    variant: row.variant,
    createdAt: new Date(row.created_at),
    offerExpiresAt: row.offer_expires_at ? new Date(row.offer_expires_at) : null,
    offerAmount: Number(row.offer_amount) || 0,
    grantId: row.grant_id,
  }
}

export async function fetchReminderLogsFromPg(partnerId: string, flow: ReminderFlow, now: Date) {
  const rows = await pgQuery<LogDbRow>(
    `select ${LOG_SELECT} from public.messaging_partner_reminder_log
     where partner_id = $1::uuid and flow = $2 and created_at >= $3::timestamptz - interval '61 days'`,
    [partnerId, flow, now]
  )
  return rows.map(mapLog)
}

/** Giữ chỗ trước khi gửi; null nếu lượt này đã có tiến trình khác xử lý. */
export async function claimReminderFromPg(input: {
  partnerId: string
  flow: ReminderFlow
  subjectKey: string
  step: number
  email: string
  identityKey: string | null
  orderId: string | null
  backlog: boolean
  now: Date
}): Promise<ReminderLog | null> {
  const row = await pgQueryOne<LogDbRow>(
    `insert into public.messaging_partner_reminder_log as l
       (partner_id, flow, subject_key, step, recipient_email, identity_key, order_id, is_backlog, created_at)
     values ($1::uuid, $2, $3, $4, $5, $6, $7::uuid, $8, $9::timestamptz)
     on conflict (partner_id, flow, subject_key, step) do update
       set status = 'sending', attempts = l.attempts + 1
       where l.status = 'failed' and l.attempts < ${CUSTOMER_REMINDER_MAX_ATTEMPTS}
     returning ${LOG_SELECT}`,
    [
      input.partnerId,
      input.flow,
      input.subjectKey,
      input.step,
      input.email,
      input.identityKey,
      input.orderId,
      input.backlog,
      input.now,
    ]
  )
  return row ? mapLog(row) : null
}

export async function updateReminderLogOfferFromPg(input: {
  id: number
  variant: ReminderVariant
  grantId?: string | null
  offerAmount?: number
  offerExpiresAt?: Date | null
}): Promise<void> {
  await pgQuery(
    `update public.messaging_partner_reminder_log
     set variant = $2, grant_id = $3::uuid, offer_amount = $4, offer_expires_at = $5::timestamptz
     where id = $1`,
    [input.id, input.variant, input.grantId ?? null, input.offerAmount ?? 0, input.offerExpiresAt ?? null]
  )
}

export async function finishReminderFromPg(id: number, ok: boolean): Promise<void> {
  await pgQuery(
    `update public.messaging_partner_reminder_log
     set status = $2, sent_at = case when $2 = 'sent' then now() else sent_at end where id = $1`,
    [id, ok ? 'sent' : 'failed']
  )
}

/** Khách đã nhận ưu đãi nhắc nhở trong 60 ngày (cả hai luồng, gồm mã bỏ giỏ của luồng cũ). */
export async function customerHadRecentReminderOfferFromPg(input: {
  partnerId: string
  email: string
  excludeLogId: number
  guestAccountId?: string | null
  linkedUserId?: string | null
  now: Date
}): Promise<boolean> {
  const row = await pgQueryOne<{ found: boolean }>(
    `select (
       exists (
         select 1 from public.messaging_partner_reminder_log l
         where l.partner_id = $1::uuid and l.recipient_email = $2 and l.variant = 'offer' and l.id <> $3
           and l.created_at >= $6::timestamptz - interval '${CUSTOMER_REMINDER_OFFER_COOLDOWN_DAYS} days'
       ) or exists (
         select 1 from public.messaging_partner_promotion_grants g
         where g.partner_id = $1::uuid and g.source = 'cart_abandon'
           and g.granted_at >= $6::timestamptz - interval '${CUSTOMER_REMINDER_OFFER_COOLDOWN_DAYS} days'
           and (g.guest_account_id = $4::uuid or g.linked_user_id = $5::uuid)
       )
     ) as found`,
    [
      input.partnerId,
      input.email,
      input.excludeLogId,
      input.guestAccountId ?? null,
      input.linkedUserId ?? null,
      input.now,
    ]
  )
  return row?.found === true
}

export async function countReminderBacklogSinceFromPg(partnerId: string, since: Date): Promise<number> {
  const row = await pgQueryOne<{ n: number }>(
    `select count(*)::int as n from public.messaging_partner_reminder_log
     where partner_id = $1::uuid and is_backlog = true and created_at >= $2::timestamptz`,
    [partnerId, since]
  )
  return Number(row?.n) || 0
}

export async function deletePromotionGrantFromPg(grantId: string): Promise<void> {
  await pgQuery(
    `delete from public.messaging_partner_promotion_grants where id = $1::uuid and status = 'active'`,
    [grantId]
  )
}

export async function promotionGrantIsActiveFromPg(grantId: string, now: Date): Promise<boolean> {
  const row = await pgQueryOne<{ id: string }>(
    `select id::text from public.messaging_partner_promotion_grants
     where id = $1::uuid and status = 'active' and (expires_at is null or expires_at > $2::timestamptz)`,
    [grantId, now]
  )
  return row !== null
}

export async function depositOrdersStillWaitingFromPg(orderIds: string[]): Promise<boolean> {
  const row = await pgQueryOne<{ n: number }>(
    `select count(*)::int as n from public.messaging_partner_orders
     where id = any($1::uuid[]) and status = 'awaiting_payment' and coalesce(paid_amount, 0) <= 0`,
    [orderIds]
  )
  return Number(row?.n) === orderIds.length
}

/** Ghi ưu đãi vào đơn và giữ tồn VN đến hết ưu đãi (shop bật: tồn nhả sau hạn gốc thêm 24h). */
export async function setPartnerOrderDepositOffersFromPg(input: {
  shares: Map<string, number>
  orderIds: string[]
  expiresAt: Date
}): Promise<void> {
  const ids = input.orderIds
  await pgQuery(
    `update public.messaging_partner_orders o
     set deposit_offer_amount = v.amount,
         deposit_offer_expires_at = case when v.amount > 0 then $3::timestamptz else null end,
         stock_hold_expires_at = case
           when o.stock_hold_expires_at is not null and o.stock_hold_released_at is null
             then greatest(o.stock_hold_expires_at, $3::timestamptz - interval '24 hours')
           else o.stock_hold_expires_at end,
         updated_at = now()
     from unnest($1::uuid[], $2::numeric[]) as v(id, amount)
     where o.id = v.id and o.status = 'awaiting_payment' and o.deposit_offer_applied_at is null`,
    [ids, ids.map((id) => input.shares.get(id) ?? 0), input.expiresAt]
  )
}

/**
 * Trừ ưu đãi cọc sớm vào tiền còn lại khi nhận hàng. Gọi NGAY SAU khi đơn thành `paid_verified`.
 * Chạy đúng một lần mỗi đơn; trả trước toàn bộ hoặc đã có giảm giá khác thì không áp dụng.
 */
export async function applyPartnerDepositOfferFromPg(orderId: string, graceMinutes: number): Promise<number> {
  if (!isPgConfigured()) return 0
  try {
    const row = await pgQueryOne<{ amount: number }>(
      `update public.messaging_partner_orders o
       set amount_after_discount = o.subtotal_amount - o.deposit_offer_amount,
           total_discount_amount = coalesce(o.total_discount_amount, 0) + o.deposit_offer_amount,
           deposit_offer_applied_at = now(), updated_at = now()
       where o.id = $1::uuid and o.status = 'paid_verified'
         and o.deposit_offer_amount > 0 and o.deposit_offer_applied_at is null
         and o.deposit_offer_expires_at + make_interval(mins => $2::int) >= now()
         and coalesce(o.paid_amount, 0) > 0
         and coalesce(nullif(o.amount_after_discount, 0), o.subtotal_amount) >= o.subtotal_amount
         and o.subtotal_amount - o.deposit_offer_amount >= o.paid_amount
       returning o.deposit_offer_amount::float8 as amount`,
      [orderId, graceMinutes]
    )
    if (!row) return 0
    const amount = Math.round(Number(row.amount) || 0)
    await pgQuery(
      `insert into public.messaging_partner_order_events (order_id, event_type, title, detail, source)
       values ($1::uuid, 'deposit_offer', 'Áp dụng ưu đãi cọc sớm', $2, 'system')`,
      [orderId, `Giảm ${new Intl.NumberFormat('vi-VN').format(amount)}đ vào tiền khi nhận hàng.`]
    ).catch((error) => console.warn('[applyPartnerDepositOfferFromPg:event]', error))
    return amount
  } catch (error) {
    if (!schemaMissing(error)) console.warn('[applyPartnerDepositOfferFromPg]', error)
    return 0
  }
}
