type ApiPayload = Record<string, unknown>

function asPayload(value: unknown): ApiPayload | null {
  return value && typeof value === 'object' ? (value as ApiPayload) : null
}

/**
 * Reads the human-readable message from an API payload.
 * The backend uses `message`, but a few endpoints use `msg`.
 */
export function getApiMessage(value: unknown, fallback: string): string {
  const payload = asPayload(value)
  if (!payload) return fallback

  for (const key of ['message', 'msg']) {
    const message = payload[key]
    if (typeof message === 'string' && message.trim()) {
      return message.trim()
    }
  }

  return fallback
}

/**
 * The API always responds over HTTP 200 and communicates the real outcome
 * in the body. This treats string/number codes the same way and falls back
 * to success for endpoints that only return a message.
 */
export function isApiSuccess(value: unknown): boolean {
  const payload = asPayload(value)
  if (!payload) return true

  const { code } = payload
  if (code !== undefined && code !== null && code !== '') {
    const numericCode = Number(code)
    if (Number.isFinite(numericCode)) {
      return numericCode >= 200 && numericCode < 300
    }

    const textCode = String(code).toLowerCase()
    if (['success', 'ok'].includes(textCode)) return true
    if (['error', 'failed', 'fail'].includes(textCode)) return false
  }

  const { status, success } = payload

  if (typeof status === 'boolean') return status
  if (typeof success === 'boolean') return success

  if (typeof status === 'number') {
    if (status >= 200 && status < 300) return true
    if (status === 1) return true
    if (status === 0) return false
  }

  if (typeof success === 'number') return success === 1
  if (typeof status === 'string') {
    const normalized = status.toLowerCase()
    if (['success', 'ok', 'true', '1'].includes(normalized)) return true
    if (['error', 'failed', 'fail', 'false', '0'].includes(normalized)) {
      return false
    }
  }

  if (typeof success === 'string') {
    const normalized = success.toLowerCase()
    if (['success', 'ok', 'true', '1'].includes(normalized)) return true
    if (['error', 'failed', 'fail', 'false', '0'].includes(normalized)) {
      return false
    }
  }

  return true
}

/**
 * Extracts a useful message from an axios/network error.
 */
export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (!error || typeof error !== 'object') return fallback

  const axiosError = error as { response?: { data?: unknown } }
  return getApiMessage(axiosError.response?.data, fallback)
}
