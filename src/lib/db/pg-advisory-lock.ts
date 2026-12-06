import { Pool, type PoolClient } from 'pg'

/**
 * Khóa advisory cho việc dài (gọi AI tạo slide/ảnh vài phút) mà không chiếm pool chính.
 *
 * Trước đây mỗi lượt giữ 1 kết nối của pool chính (10 kết nối) suốt lúc gọi AI, và người
 * chờ cùng khóa cũng giữ 1 kết nối khi kẹt ở `pg_advisory_lock`. Khoảng 10 lượt cùng lúc là
 * mọi trang (kể cả shop) đứng chờ kết nối.
 *
 * - Người giữ khóa dùng pool riêng (`PG_LOCK_POOL_MAX`, mặc định 10) → pool chính không cạn.
 * - Người chờ không giữ kết nối: cùng process thì xếp hàng trong bộ nhớ, khác process thì
 *   `pg_try_advisory_lock` rồi trả kết nối, ngủ, thử lại.
 * - Cùng không gian khóa `hashtext(key)` một tham số như code cũ, nên vẫn loại trừ với
 *   process nào còn dùng `pg_advisory_lock(hashtext(key))`.
 */

const globalForLockPool = globalThis as unknown as { __nanoaiPgLockPool?: Pool }

function lockPool(): Pool {
  const url = process.env.DATABASE_URL
  if (!url?.trim()) throw new Error('DATABASE_URL is not set')
  if (!globalForLockPool.__nanoaiPgLockPool) {
    const max = Math.min(30, Math.max(1, parseInt(process.env.PG_LOCK_POOL_MAX || '10', 10) || 10))
    const pool = new Pool({
      connectionString: url,
      max,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 15_000,
      keepAlive: true,
    })
    pool.on('error', (err) => {
      console.error('[pg-lock-pool] idle client error:', err instanceof Error ? err.message : err)
    })
    globalForLockPool.__nanoaiPgLockPool = pool
  }
  return globalForLockPool.__nanoaiPgLockPool
}

const localTails = new Map<string, Promise<void>>()

const DEFAULT_WAIT_MS = 20 * 60_000

export class PgAdvisoryLockTimeoutError extends Error {
  constructor(key: string) {
    super(`Timed out waiting for lock ${key}`)
    this.name = 'PgAdvisoryLockTimeoutError'
  }
}

export type PgAdvisoryLockHandle = {
  /** Nhả khóa. Gọi nhiều lần vô hại. */
  release(): Promise<void>
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms))
}

function isPoolBusyError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error)
  return /timeout exceeded when trying to connect/i.test(msg)
}

export async function acquirePgAdvisoryLock(
  key: string,
  options?: { waitMs?: number }
): Promise<PgAdvisoryLockHandle> {
  const deadline = Date.now() + Math.max(1_000, options?.waitMs ?? DEFAULT_WAIT_MS)

  // Hàng đợi trong process: chỉ một người mỗi khóa đi hỏi Postgres.
  const prev = localTails.get(key) ?? Promise.resolve()
  let releaseLocal!: () => void
  const mine = new Promise<void>((resolve) => {
    releaseLocal = resolve
  })
  const tail = prev.then(() => mine)
  localTails.set(key, tail)
  const leaveLocalQueue = () => {
    releaseLocal()
    if (localTails.get(key) === tail) localTails.delete(key)
  }

  const waitLeft = deadline - Date.now()
  let timer: ReturnType<typeof setTimeout> | undefined
  const turn = await Promise.race([
    prev.then(() => true),
    new Promise<false>((resolve) => {
      timer = setTimeout(() => resolve(false), waitLeft)
    }),
  ])
  if (timer) clearTimeout(timer)
  if (!turn) {
    leaveLocalQueue()
    throw new PgAdvisoryLockTimeoutError(key)
  }

  let client: PoolClient | null = null
  let delay = 250
  try {
    for (;;) {
      try {
        client = await lockPool().connect()
        const res = await client.query<{ locked: boolean }>(
          'select pg_try_advisory_lock(hashtext($1)) as locked',
          [key]
        )
        if (res.rows[0]?.locked === true) break
        client.release()
        client = null
      } catch (error) {
        if (client) client.release(true)
        client = null
        if (!isPoolBusyError(error)) throw error
      }
      if (Date.now() >= deadline) throw new PgAdvisoryLockTimeoutError(key)
      await sleep(Math.min(delay, Math.max(0, deadline - Date.now())))
      delay = Math.min(2_000, Math.round(delay * 1.5))
    }
  } catch (error) {
    leaveLocalQueue()
    throw error
  }

  const held = client as PoolClient
  let released = false
  return {
    async release() {
      if (released) return
      released = true
      try {
        await held.query('select pg_advisory_unlock(hashtext($1))', [key])
        held.release()
      } catch {
        // Hủy phiên thì Postgres tự nhả khóa.
        held.release(true)
      } finally {
        leaveLocalQueue()
      }
    },
  }
}
