import {
  AiApiStopped,
  aiFailureIsTemporary,
  aiHost,
  aiIsPaused,
  aiStatusStops,
  aiWriteBypassesPause,
  isSlowReplyError,
  markAiOk,
  noteAiTemporaryFailure,
  notifyAiDown,
} from '@/lib/ai/ai-run-alert'

let installed = false

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input
  if (input instanceof URL) return input.toString()
  return input.url
}

function requestMethod(input: RequestInfo | URL, init?: RequestInit): string {
  const fromInit = init?.method?.trim()
  if (fromInit) return fromInit.toUpperCase()
  if (typeof input !== 'string' && !(input instanceof URL) && input.method) return input.method.toUpperCase()
  return 'GET'
}

/** Mọi fetch tới Gemini, OpenAI, DeepSeek: hết tiền, sai khóa thì dừng và email admin; rớt mạng, máy chủ bận thì nghỉ ngắn rồi thử lại. Trả chậm thì không khóa. */
export function installAiFetchGuard(): void {
  if (installed || typeof globalThis.fetch !== 'function') return
  installed = true
  const original = globalThis.fetch.bind(globalThis)
  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = requestUrl(input)
    const host = aiHost(url)
    if (!host) return original(input, init)
    const writing = !['GET', 'HEAD'].includes(requestMethod(input, init))
    if (writing && aiIsPaused(host) && !aiWriteBypassesPause()) {
      throw new AiApiStopped(`AI_API_STOPPED ${host}: đang dừng vì lần gọi trước không chạy`)
    }
    let response: Response
    try {
      response = await original(input, init)
    } catch (error) {
      if (error instanceof AiApiStopped || isSlowReplyError(error)) throw error
      const detail = error instanceof Error ? error.message : String(error)
      await noteAiTemporaryFailure(host, detail)
      throw new AiApiStopped(`AI_API_STOPPED ${host}: ${detail}`)
    }
    if (aiStatusStops(response.status)) {
      const body = await response.clone().text().catch(() => '')
      const detail = `HTTP ${response.status} ${body.slice(0, 300)}`
      if (aiFailureIsTemporary(detail)) await noteAiTemporaryFailure(host, detail)
      else await notifyAiDown(host, detail)
      throw new AiApiStopped(`AI_API_STOPPED ${host}: ${detail}`)
    }
    if (writing && response.ok) markAiOk(host)
    return response
  }
}
