import type {
  ImageLocAuthStatus,
  ImageLocCandidate,
  ImageLocJob,
  ImageLocJobList,
  ImageLocProbe,
  ImageLocProductReport,
  ImageLocStartPayload,
  ImageLocSummary,
} from './image-localization-types'

type CounterfeitOverview = {
  counts: { total: number; unchecked: number; checked: number; clean: number; flagged: number; batchable: number }
  batch: {
    queued: number
    running: boolean
    paused: boolean
    retry_at?: string
    building: { product_count: number; started_at: string } | null
    inflight: { name: string; product_count: number; submitted_at: string }[]
  }
}

type CounterfeitReportPage = {
  total: number
  page: number
  page_size: number
  status: string
  items: {
    id: string
    sku: string
    name: string
    price: number | null
    is_active: boolean
    image_url: string
    brands: string[]
    checked: boolean
    risk: boolean
    in_batch: boolean
  }[]
}

type CounterfeitBatchAccept = {
  accepted: boolean
  message: string
  batch: CounterfeitOverview['batch']
}

function base(partnerId: string): string {
  return `/api/messaging/partners/${encodeURIComponent(partnerId)}/image-localization`
}

async function json<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  })
  const data = (await res.json().catch(() => ({}))) as T & { error?: string; detail?: string }
  if (!res.ok) {
    throw new Error(data.detail || data.error || `HTTP ${res.status}`)
  }
  return data
}

export const imageLocalizationClient = {
  geminiAuth(partnerId: string, language = 'vi') {
    const u = new URL(base(partnerId) + '/settings/gemini-auth', window.location.origin)
    u.searchParams.set('language', language)
    return json<ImageLocAuthStatus>(u.pathname + u.search)
  },
  setDeepseekOffPeak(partnerId: string, enabled: boolean) {
    return json<{ deepseek_pricing: ImageLocAuthStatus['deepseek_pricing'] }>(
      `${base(partnerId)}/settings/deepseek-off-peak`,
      { method: 'PATCH', body: JSON.stringify({ enabled }) }
    )
  },
  setLogoUrl(partnerId: string, logoUrl: string) {
    return json<{ logo_url: string | null }>(`${base(partnerId)}/settings/logo`, {
      method: 'PATCH',
      body: JSON.stringify({ logo_url: logoUrl }),
    })
  },
  async uploadLogo(partnerId: string, file: File) {
    const form = new FormData()
    form.set('file', file)
    const res = await fetch(`${base(partnerId)}/settings/logo-upload`, {
      method: 'POST',
      body: form,
      cache: 'no-store',
    })
    const data = (await res.json().catch(() => ({}))) as {
      logo_url?: string | null
      error?: string
      detail?: string
    }
    if (!res.ok) throw new Error(data.detail || data.error || `HTTP ${res.status}`)
    return { logo_url: data.logo_url || null }
  },
  candidates(partnerId: string, limit = 100) {
    const u = new URL(base(partnerId) + '/candidates', window.location.origin)
    u.searchParams.set('limit', String(limit))
    return json<{ items: ImageLocCandidate[] }>(u.pathname + u.search)
  },
  summary(partnerId: string) {
    return json<ImageLocSummary>(`${base(partnerId)}/summary`)
  },
  counterfeit(partnerId: string) {
    return json<{ items: { id: string; sku: string; name: string; image_url: string; brands: string[] }[] }>(
      `${base(partnerId)}/counterfeit`
    )
  },
  counterfeitOverview(partnerId: string) {
    return json<CounterfeitOverview>(`${base(partnerId)}/counterfeit/overview`)
  },
  counterfeitReport(partnerId: string, params: { status?: string; page?: number; q?: string } = {}) {
    const u = new URL(base(partnerId) + '/counterfeit/report', window.location.origin)
    u.searchParams.set('status', params.status || 'unchecked')
    u.searchParams.set('page', String(params.page || 1))
    if (params.q) u.searchParams.set('q', params.q)
    return json<CounterfeitReportPage>(u.pathname + u.search)
  },
  sendCounterfeitBatch(partnerId: string) {
    return json<CounterfeitBatchAccept>(`${base(partnerId)}/counterfeit/batch`, { method: 'POST', body: '{}' })
  },
  deleteCounterfeit(partnerId: string, body: { ids?: string[]; all_flagged?: boolean; q?: string }) {
    return json<{ deleted_count: number }>(`${base(partnerId)}/counterfeit/delete`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
  startJob(partnerId: string, payload: ImageLocStartPayload) {
    return json<{ job_id: string; status: string }>(`${base(partnerId)}/jobs`, {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },
  listJobs(partnerId: string, opts?: { limit?: number; activeOnly?: boolean }) {
    const u = new URL(base(partnerId) + '/jobs', window.location.origin)
    u.searchParams.set('limit', String(opts?.limit ?? 40))
    if (opts?.activeOnly) u.searchParams.set('active_only', '1')
    return json<ImageLocJobList>(u.pathname + u.search)
  },
  getJob(partnerId: string, jobId: string) {
    return json<ImageLocJob>(`${base(partnerId)}/jobs/${encodeURIComponent(jobId)}`)
  },
  cancelJob(partnerId: string, jobId: string, mode: 'graceful' | 'force' = 'graceful') {
    const u = new URL(`${base(partnerId)}/jobs/${encodeURIComponent(jobId)}/cancel`, window.location.origin)
    u.searchParams.set('mode', mode)
    return json<ImageLocJob>(u.pathname + u.search, { method: 'POST' })
  },
  deleteJob(partnerId: string, jobId: string) {
    return json<{ deleted: true; job_id: string }>(`${base(partnerId)}/jobs/${encodeURIComponent(jobId)}`, {
      method: 'DELETE',
    })
  },
  deleteTerminalJobs(partnerId: string) {
    return json<{ deleted: number }>(`${base(partnerId)}/jobs/terminal`, { method: 'DELETE' })
  },
  productReport(partnerId: string, inventoryId: string) {
    return json<ImageLocProductReport>(`${base(partnerId)}/products/${encodeURIComponent(inventoryId)}/report`)
  },
  listProbes(partnerId: string) {
    return json<{ items: ImageLocProbe[] }>(`${base(partnerId)}/probes`)
  },
  async startProbe(
    partnerId: string,
    source: { file?: File | null; imageUrl?: string },
    language: string,
    apparelSheet: boolean,
    options?: {
      mode?: 'local_only' | 'api' | 'openai'
      openaiImageModel?: string
      openaiImageQuality?: string
      openaiImageSize?: string
    }
  ) {
    const form = new FormData()
    if (source.file) form.set('file', source.file)
    if (source.imageUrl) form.set('image_url', source.imageUrl)
    form.set('language', language)
    form.set('apparel_sheet', apparelSheet ? '1' : '0')
    form.set('mode', options?.mode || 'local_only')
    if (options?.openaiImageModel) form.set('openai_image_model', options.openaiImageModel)
    if (options?.openaiImageQuality) form.set('openai_image_quality', options.openaiImageQuality)
    if (options?.openaiImageSize) form.set('openai_image_size', options.openaiImageSize)
    const res = await fetch(`${base(partnerId)}/probes`, { method: 'POST', body: form, cache: 'no-store' })
    const data = (await res.json().catch(() => ({}))) as { probe?: ImageLocProbe; error?: string; detail?: string }
    if (!res.ok) throw new Error(data.detail || data.error || `HTTP ${res.status}`)
    if (!data.probe) throw new Error('Không nhận được ảnh thử.')
    return data.probe
  },
  deleteProbe(partnerId: string, id: string) {
    return json<{ deleted: true; id: string }>(`${base(partnerId)}/probes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },
}
