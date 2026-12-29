import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

const API_TIMEOUT_MS = 12_000
const STORAGE_UPLOAD_TIMEOUT_MS = 60_000

function resolveRequestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input
  if (input instanceof URL) return input.href
  return input.url
}

export const supabase = supabaseUrl && supabasePublishableKey
  ? createClient(supabaseUrl, supabasePublishableKey, {
      global: {
        fetch: async (input, init) => {
          const isStorageRequest = resolveRequestUrl(input).includes('/storage/v1/')
          const timeoutMs = isStorageRequest ? STORAGE_UPLOAD_TIMEOUT_MS : API_TIMEOUT_MS
          const controller = new AbortController()
          const timeoutId = window.setTimeout(() => controller.abort('timeout'), timeoutMs)
          const callerSignal = init?.signal
          const abortFromCaller = () => controller.abort(callerSignal?.reason)

          if (callerSignal?.aborted) abortFromCaller()
          else callerSignal?.addEventListener('abort', abortFromCaller, { once: true })

          try {
            return await fetch(input, { ...init, signal: controller.signal })
          } finally {
            window.clearTimeout(timeoutId)
            callerSignal?.removeEventListener('abort', abortFromCaller)
          }
        },
      },
    })
  : null

export const supabaseIsConfigured = supabase !== null
