import 'node:crypto'

if (typeof window !== 'undefined') {
  throw new Error('internal-worker-token is server-only.')
}

/**
 * Process-private non-serializable token used to prove an in-process worker call
 * to internal helpers that must never be invokable over HTTP Server Actions.
 */
export const INTERNAL_LESSON_SLIDES_TOKEN = Symbol('nanoai.internal.lessonSlidesWorker')
