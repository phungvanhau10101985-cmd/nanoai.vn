/**
 * Báo cáo hàng giả theo workspace: bốn nhóm kho, hàng đợi batch, xóa hàng gắn cờ.
 * Cron gửi từng cụm 30 sản phẩm. Kết quả Gemini có thể về trong 24 giờ.
 */
import { pgQuery, pgQueryOne } from '@/lib/db/pg-query'
import { deletePartnerInventoryByIdsForPartnerFromPg } from '@/lib/db/messaging-partner-inventory-pg'
import { aiIsPaused, aiPauseRetryAt, aiWriteBypassesPause, withPausedAiWrite } from '@/lib/ai/ai-run-alert'
import { endShopHeavy, noteShopHeavyWaiting, tryBeginShopHeavy } from '@/lib/cron/shop-heavy-slot'
import {
  applyStandaloneCounterfeitBatch,
  pollCounterfeitBatchName,
  submitCounterfeitChunk,
} from './counterfeit-gate'

const CHUNK = 30
const ENQUEUE_LIMIT = 500
const MAX_INFLIGHT = 2
const STUCK_BUILD_MS = 20 * 60 * 1000
const STUCK_RESULT_MS = 60 * 60 * 1000
const STUCK_INFLIGHT_MS = 25 * 60 * 60 * 1000

export type CounterfeitReportStatus = 'unchecked' | 'checked' | 'clean' | 'flagged'

export type CounterfeitBatchJob = {
  name: string
  sent_ids: string[]
  submitted_at: string
  result_failed_at?: string
}

export type CounterfeitBatchState = {
  queued_ids: string[]
  building: { ids: string[]; started_at: string } | null
  inflight: CounterfeitBatchJob[]
}

export type CounterfeitReportCounts = {
  total: number
  unchecked: number
  checked: number
  clean: number
  flagged: number
  batchable: number
}

const EMPTY_BATCH: CounterfeitBatchState = { queued_ids: [], building: null, inflight: [] }

function listOf(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of value) {
    const id = String(item || '').trim()
    if (!id || seen.has(id)) continue
    seen.add(id)
    out.push(id)
  }
  return out
}

export function normalizeBatchState(raw: unknown): CounterfeitBatchState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...EMPTY_BATCH, queued_ids: [], inflight: [] }
  const row = raw as Partial<CounterfeitBatchState>
  const building = row.building
  const inflight = Array.isArray(row.inflight)
    ? row.inflight
        .map((job) => {
          if (!job || typeof job !== 'object') return null
          const item = job as Partial<CounterfeitBatchJob>
          const name = String(item.name || '').trim()
          if (!name) return null
          const failedAt = String(item.result_failed_at || '').trim()
          return {
            name,
            sent_ids: listOf(item.sent_ids),
            submitted_at: String(item.submitted_at || ''),
            ...(failedAt ? { result_failed_at: failedAt } : {}),
          }
        })
        .filter((job): job is CounterfeitBatchJob => Boolean(job))
    : []
  return {
    queued_ids: listOf(row.queued_ids),
    building:
      building && typeof building === 'object' && !Array.isArray(building)
        ? { ids: listOf((building as { ids?: unknown }).ids), started_at: String((building as { started_at?: unknown }).started_at || '') }
        : null,
    inflight,
  }
}

function busyIds(state: CounterfeitBatchState): Set<string> {
  const ids = new Set(state.queued_ids)
  for (const id of state.building?.ids || []) ids.add(id)
  for (const job of state.inflight) for (const id of job.sent_ids) ids.add(id)
  return ids
}

function statusSql(status: CounterfeitReportStatus): string {
  const checked = `coalesce(counterfeit_risk->>'checked', '') in ('true', 'True')`
  const risk = `coalesce(counterfeit_risk->>'risk', 'false') in ('true', 'True')`
  if (status === 'flagged') return risk
  if (status === 'clean') return `${checked} and not (${risk})`
  if (status === 'checked') return `(${checked} or ${risk})`
  return `not (${checked}) and not (${risk})`
}

function isMissingColumn(error: unknown): boolean {
  const code = error && typeof error === 'object' && 'code' in error ? String((error as { code?: string }).code) : ''
  return code === '42703'
}

async function loadBatch(partnerId: string): Promise<CounterfeitBatchState> {
  const row = await pgQueryOne<{ counterfeit_batch: unknown }>(
    `select counterfeit_batch
     from public.messaging_partner_image_localization_settings
     where partner_id = $1::uuid`,
    [partnerId]
  )
  return normalizeBatchState(row?.counterfeit_batch)
}

async function saveBatch(partnerId: string, state: CounterfeitBatchState): Promise<void> {
  await pgQuery(
    `insert into public.messaging_partner_image_localization_settings (partner_id, counterfeit_batch, updated_at)
     values ($1::uuid, $2::jsonb, now())
     on conflict (partner_id) do update
       set counterfeit_batch = excluded.counterfeit_batch, updated_at = now()`,
    [partnerId, JSON.stringify(state)]
  )
}

export async function counterfeitReportCounts(partnerId: string): Promise<CounterfeitReportCounts> {
  const row = await pgQueryOne<CounterfeitReportCounts>(
    `select
       count(*)::int as total,
       count(*) filter (where not (coalesce(counterfeit_risk->>'checked', '') in ('true', 'True'))
                          and not (coalesce(counterfeit_risk->>'risk', 'false') in ('true', 'True')))::int as unchecked,
       count(*) filter (where coalesce(counterfeit_risk->>'checked', '') in ('true', 'True')
                          or coalesce(counterfeit_risk->>'risk', 'false') in ('true', 'True'))::int as checked,
       count(*) filter (where coalesce(counterfeit_risk->>'checked', '') in ('true', 'True')
                          and not (coalesce(counterfeit_risk->>'risk', 'false') in ('true', 'True')))::int as clean,
       count(*) filter (where coalesce(counterfeit_risk->>'risk', 'false') in ('true', 'True'))::int as flagged,
       count(*) filter (where coalesce(is_active, true)
                          and length(btrim(coalesce(image_url, ''))) > 0
                          and not (coalesce(counterfeit_risk->>'checked', '') in ('true', 'True'))
                          and not (coalesce(counterfeit_risk->>'risk', 'false') in ('true', 'True')))::int as batchable
     from public.messaging_partner_inventory
     where partner_id = $1::uuid`,
    [partnerId]
  )
  return {
    total: Number(row?.total || 0),
    unchecked: Number(row?.unchecked || 0),
    checked: Number(row?.checked || 0),
    clean: Number(row?.clean || 0),
    flagged: Number(row?.flagged || 0),
    batchable: Number(row?.batchable || 0),
  }
}

export async function counterfeitReportList(
  partnerId: string,
  input: { status: CounterfeitReportStatus; page: number; q: string }
) {
  const pageSize = 50
  const page = Math.max(1, input.page || 1)
  const q = input.q.trim()
  const like = `%${q}%`
  const where = `partner_id = $1::uuid and (${statusSql(input.status)})
    and ($2::text = '' or name ilike $3 or coalesce(sku, '') ilike $3 or id::text ilike $3)`
  const totalRow = await pgQueryOne<{ total: number }>(
    `select count(*)::int as total from public.messaging_partner_inventory where ${where}`,
    [partnerId, q, like]
  )
  const rows = await pgQuery<{
    id: string
    sku: string
    name: string
    price_amount: number | null
    is_active: boolean | null
    image_url: string
    counterfeit_risk: unknown
  }>(
    `select id::text as id, coalesce(sku, '') as sku, coalesce(name, '') as name,
            price_amount, is_active, coalesce(image_url, '') as image_url, counterfeit_risk
     from public.messaging_partner_inventory
     where ${where}
     order by updated_at desc
     limit $4 offset $5`,
    [partnerId, q, like, pageSize, (page - 1) * pageSize]
  )
  const state = await loadBatch(partnerId).catch((error) => (isMissingColumn(error) ? EMPTY_BATCH : Promise.reject(error)))
  const busy = busyIds(state)
  return {
    total: Number(totalRow?.total || 0),
    page,
    page_size: pageSize,
    status: input.status,
    items: rows.map((row) => {
      const flag = row.counterfeit_risk && typeof row.counterfeit_risk === 'object' ? (row.counterfeit_risk as { risk?: unknown; checked?: unknown; brands?: unknown }) : {}
      const risk = flag.risk === true || flag.risk === 'true'
      const checked = flag.checked === true || flag.checked === 'true' || risk
      const brands = Array.isArray(flag.brands) ? flag.brands.map((item) => String(item || '').trim()).filter(Boolean) : []
      return {
        id: row.id,
        sku: row.sku,
        name: row.name,
        price: row.price_amount == null ? null : Number(row.price_amount),
        is_active: row.is_active !== false,
        image_url: row.image_url,
        brands: risk ? brands : [],
        checked,
        risk,
        in_batch: busy.has(row.id),
      }
    }),
  }
}

export async function counterfeitReportOverview(partnerId: string) {
  const [counts, batch] = await Promise.all([counterfeitReportCounts(partnerId), loadBatch(partnerId)])
  return {
    counts,
    batch: publicBatch(batch),
  }
}

function prependIds(queued: string[], ids: string[]): string[] {
  const seen = new Set(queued)
  const front: string[] = []
  for (const id of ids) {
    if (!id || seen.has(id)) continue
    seen.add(id)
    front.push(id)
  }
  return [...front, ...queued]
}

export function releaseStuckBatch(state: CounterfeitBatchState, now = Date.now()): CounterfeitBatchState {
  let queued = [...state.queued_ids]
  let building = state.building
  if (building) {
    const started = Date.parse(building.started_at)
    if (!Number.isFinite(started) || now - started >= STUCK_BUILD_MS) {
      queued = prependIds(queued, building.ids)
      building = null
    }
  }
  const inflight: CounterfeitBatchJob[] = []
  const returned: string[] = []
  for (const job of state.inflight) {
    const age = Date.parse(job.submitted_at)
    const failed = Date.parse(job.result_failed_at || '')
    const stuck =
      (Number.isFinite(age) && now - age >= STUCK_INFLIGHT_MS) ||
      (Number.isFinite(failed) && now - failed >= STUCK_RESULT_MS)
    if (stuck) returned.push(...job.sent_ids)
    else inflight.push(job)
  }
  if (returned.length) queued = prependIds(queued, returned)
  return { queued_ids: queued, building, inflight }
}

function publicBatch(state: CounterfeitBatchState) {
  const paused = aiIsPaused('gemini')
  return {
    queued: state.queued_ids.length,
    running: state.inflight.length > 0 || Boolean(state.building),
    paused,
    retry_at: paused ? aiPauseRetryAt('gemini') : '',
    building: state.building ? { product_count: state.building.ids.length, started_at: state.building.started_at } : null,
    inflight: state.inflight.map((job) => ({
      name: job.name,
      product_count: job.sent_ids.length,
      submitted_at: job.submitted_at,
    })),
  }
}

export async function enqueueCounterfeitBatch(partnerId: string): Promise<{ accepted: boolean; message: string; batch: ReturnType<typeof publicBatch> }> {
  const state = releaseStuckBatch(await loadBatch(partnerId))
  const busy = [...busyIds(state)]
  const rows = await pgQuery<{ id: string }>(
    `select id::text as id
     from public.messaging_partner_inventory
     where partner_id = $1::uuid
       and coalesce(is_active, true)
       and length(btrim(coalesce(image_url, ''))) > 0
       and not (coalesce(counterfeit_risk->>'checked', '') in ('true', 'True'))
       and not (coalesce(counterfeit_risk->>'risk', 'false') in ('true', 'True'))
       and not (id = any($2::uuid[]))
     order by updated_at asc
     limit $3`,
    [partnerId, busy.length ? busy : ['00000000-0000-0000-0000-000000000000'], ENQUEUE_LIMIT]
  )
  const seen = new Set(state.queued_ids)
  for (const row of rows) {
    if (!seen.has(row.id)) {
      state.queued_ids.push(row.id)
      seen.add(row.id)
    }
  }
  await saveBatch(partnerId, state)
  const canSend = !state.building && state.inflight.length < MAX_INFLIGHT && state.queued_ids.length > 0
  if (canSend) {
    try {
      await submitNextChunk(partnerId, await loadBatch(partnerId), true)
    } catch (error) {
      const batch = publicBatch(await loadBatch(partnerId))
      return {
        accepted: false,
        message: error instanceof Error ? error.message : 'Chưa gửi được batch.',
        batch,
      }
    }
  }
  const batch = publicBatch(await loadBatch(partnerId))
  if (canSend) {
    return {
      accepted: true,
      message: 'Đã xếp sản phẩm chưa kiểm tra. Batch chạy nền, kết quả có thể về trong 24 giờ.',
      batch,
    }
  }
  if (batch.running) {
    return { accepted: false, message: 'Đã có batch đang chạy. File hoặc batch kẹt quá hạn thì hệ thống tự nhả.', batch }
  }
  return { accepted: false, message: 'Không còn sản phẩm đang bán, có ảnh, chưa kiểm tra để gửi.', batch }
}

export async function deleteFlaggedCounterfeitProducts(
  partnerId: string,
  input: { ids: string[]; allFlagged: boolean; q: string }
): Promise<{ deleted_count: number }> {
  let ids = input.ids
  if (input.allFlagged) {
    const q = input.q.trim()
    const rows = await pgQuery<{ id: string }>(
      `select id::text as id
       from public.messaging_partner_inventory
       where partner_id = $1::uuid
         and coalesce(counterfeit_risk->>'risk', 'false') in ('true', 'True')
         and ($2::text = '' or name ilike $3 or coalesce(sku, '') ilike $3 or id::text ilike $3)`,
      [partnerId, q, `%${q}%`]
    )
    ids = rows.map((row) => row.id)
  } else {
    const wanted = listOf(ids)
    if (!wanted.length) return { deleted_count: 0 }
    const rows = await pgQuery<{ id: string }>(
      `select id::text as id
       from public.messaging_partner_inventory
       where partner_id = $1::uuid
         and id = any($2::uuid[])
         and coalesce(counterfeit_risk->>'risk', 'false') in ('true', 'True')`,
      [partnerId, wanted]
    )
    ids = rows.map((row) => row.id)
  }
  if (!ids.length) return { deleted_count: 0 }
  const ok = await deletePartnerInventoryByIdsForPartnerFromPg(partnerId, ids)
  if (!ok) throw new Error('Không xóa được sản phẩm gắn cờ.')
  const drop = new Set(ids)
  const state = await loadBatch(partnerId).catch(() => EMPTY_BATCH)
  state.queued_ids = state.queued_ids.filter((id) => !drop.has(id))
  if (state.building) state.building = { ...state.building, ids: state.building.ids.filter((id) => !drop.has(id)) }
  await saveBatch(partnerId, state).catch(() => undefined)
  return { deleted_count: ids.length }
}

async function submitNextChunk(partnerId: string, state: CounterfeitBatchState, force = false): Promise<void> {
  if (force && !aiWriteBypassesPause()) {
    await withPausedAiWrite(() => submitNextChunk(partnerId, state, true))
    return
  }
  if ((!force && aiIsPaused('gemini')) || state.building || state.inflight.length >= MAX_INFLIGHT || !state.queued_ids.length) return
  const token = tryBeginShopHeavy('counterfeit')
  if (!token) {
    noteShopHeavyWaiting('counterfeit', true)
    return
  }
  const ids = state.queued_ids.slice(0, CHUNK)
  state.queued_ids = state.queued_ids.slice(CHUNK)
  state.building = { ids, started_at: new Date().toISOString() }
  await saveBatch(partnerId, state)
  try {
    const sent = await submitCounterfeitChunk(partnerId, ids)
    const fresh = await loadBatch(partnerId)
    fresh.building = null
    const unsent = ids.filter((id) => !sent.sentIds.includes(id))
    if (unsent.length) fresh.queued_ids = [...unsent, ...fresh.queued_ids.filter((id) => !unsent.includes(id))]
    if (sent.name) {
      fresh.inflight.push({ name: sent.name, sent_ids: sent.sentIds, submitted_at: new Date().toISOString() })
    }
    await saveBatch(partnerId, fresh)
  } catch (error) {
    const fresh = await loadBatch(partnerId)
    fresh.building = null
    fresh.queued_ids = [...ids, ...fresh.queued_ids.filter((id) => !ids.includes(id))]
    await saveBatch(partnerId, fresh)
    throw error
  } finally {
    endShopHeavy(token)
  }
}

export async function tickPartnerCounterfeitBatch(partnerId: string): Promise<void> {
  const state = releaseStuckBatch(await loadBatch(partnerId))
  const next: CounterfeitBatchJob[] = []
  for (const job of state.inflight) {
    const status = await pollCounterfeitBatchName(job.name)
    if (status === 'running' || status === 'pending') {
      const clean = { ...job }
      delete clean.result_failed_at
      next.push(clean)
      continue
    }
    if (status === 'unknown') {
      next.push(job)
      continue
    }
    if (status === 'failed') {
      state.queued_ids = prependIds(state.queued_ids.filter((id) => !job.sent_ids.includes(id)), job.sent_ids)
      continue
    }
    try {
      const applied = await applyStandaloneCounterfeitBatch(partnerId, job.name, job.sent_ids)
      if (applied.missing.length) {
        state.queued_ids = prependIds(
          state.queued_ids.filter((id) => !applied.missing.includes(id)),
          applied.missing
        )
      }
    } catch (error) {
      console.warn('[counterfeit-report] apply', job.name, error)
      next.push({ ...job, result_failed_at: job.result_failed_at || new Date().toISOString() })
    }
  }
  state.inflight = next
  await saveBatch(partnerId, state)
  await submitNextChunk(partnerId, state)
}

export async function tickOpenCounterfeitBatches(): Promise<{ partners: number }> {
  let rows: { partner_id: string }[] = []
  try {
    rows = await pgQuery<{ partner_id: string }>(
      `select partner_id::text as partner_id
       from public.messaging_partner_image_localization_settings
       where counterfeit_batch is not null
         and (
           jsonb_array_length(coalesce(counterfeit_batch->'queued_ids', '[]'::jsonb)) > 0
           or jsonb_array_length(coalesce(counterfeit_batch->'inflight', '[]'::jsonb)) > 0
           or counterfeit_batch->'building' is not null
         )
       limit 5`
    )
  } catch (error) {
    if (isMissingColumn(error)) return { partners: 0 }
    throw error
  }
  for (const row of rows) {
    try {
      await tickPartnerCounterfeitBatch(row.partner_id)
    } catch (error) {
      console.warn('[counterfeit-report] tick', row.partner_id, error)
    }
  }
  return { partners: rows.length }
}
