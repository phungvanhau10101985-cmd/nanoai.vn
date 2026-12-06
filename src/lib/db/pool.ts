import { Pool, types } from 'pg'

/** Tránh tạo nhiều Pool khi Next.js hot-reload (mỗi lần reload module = thêm tối đa PG_POOL_MAX kết nối → lỗi «too many clients»). */
const globalForPool = globalThis as unknown as {
  __nanoaiPgPool?: Pool
}

/** Giữ cột Postgres `date` dạng YYYY-MM-DD — không parse thành JS Date (lệch ngày ở UTC+). */
types.setTypeParser(1082, (value: string) => value)

/** True khi đã set `DATABASE_URL` (Postgres trực tiếp, ví dụ VPS hoặc hosted DB). */
export function isPgConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim())
}

/**
 * Pool Postgres dùng cho server (API routes, Server Actions, workers).
 * Chỉ gọi sau khi đã migrate DB và set `DATABASE_URL` trỏ tới instance mới.
 *
 * - `PG_POOL_MAX`: mặc định 10, tối đa 30. Với DB nhỏ / tier giới hạn kết nối, có thể đặt 3–5.
 * - `PG_POOL_IDLE_MS`: mặc định 30000. Process cron đặt 5000 để trả kết nối sớm.
 * - Nên dùng connection pooler (PgBouncer, port «pooler» trên host cloud) nếu deploy serverless nhiều instance.
 */
function pgTimeoutMs(envName: string, fallback: number): number | undefined {
  const raw = process.env[envName]?.trim()
  const n = raw ? parseInt(raw, 10) : fallback
  if (!Number.isFinite(n) || n <= 0) return undefined
  return Math.max(1_000, n)
}

export function getPgPool(): Pool {
  const url = process.env.DATABASE_URL
  if (!url?.trim()) {
    throw new Error('DATABASE_URL is not set')
  }
  if (!globalForPool.__nanoaiPgPool) {
    const max = Math.min(30, Math.max(2, parseInt(process.env.PG_POOL_MAX || '10', 10) || 10))
    const pool = new Pool({
      connectionString: url,
      max,
      idleTimeoutMillis: Math.min(120_000, Math.max(1_000, parseInt(process.env.PG_POOL_IDLE_MS || '30000', 10) || 30_000)),
      connectionTimeoutMillis: Math.min(30_000, Math.max(2_000, parseInt(process.env.PG_CONNECT_TIMEOUT_MS || '10000', 10) || 10_000)),
      keepAlive: true,
      // Mặc định tắt. Khóa việc dài đã sang pg-advisory-lock (thử-khóa, không chờ trong câu lệnh),
      // nhưng withPartnerWebsiteWriteLock vẫn chờ pg_advisory_lock trong câu lệnh.
      // Đặt PG_STATEMENT_TIMEOUT_MS (vd 120000) khi muốn chặn query treo làm cạn pool.
      statement_timeout: pgTimeoutMs('PG_STATEMENT_TIMEOUT_MS', 0),
      // Transaction quên commit/rollback giữ khóa dòng; Postgres tự cắt sau ngưỡng này.
      idle_in_transaction_session_timeout: pgTimeoutMs('PG_IDLE_IN_TX_TIMEOUT_MS', 300_000),
    })
    // Không có listener 'error', lỗi của client rảnh (Postgres restart, mất mạng) là
    // unhandled 'error' event → cả process Next.js chết. Pool tự bỏ client hỏng.
    pool.on('error', (err) => {
      console.error('[pg-pool] idle client error:', err instanceof Error ? err.message : err)
    })
    globalForPool.__nanoaiPgPool = pool
  }
  return globalForPool.__nanoaiPgPool
}
