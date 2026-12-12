/**
 * Shared, industry-standard input validation helpers.
 * Used across auth, vendor, PO, DC and report forms so every screen
 * enforces the same rules (formats, lengths, dates, quantities).
 */

/** Pragmatic email check (RFC 5322 subset widely used in web apps). */
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function isValidEmail(value: string): boolean {
  const email = value.trim()
  if (!email || email.length > 254) return false
  if (email.startsWith('.') || email.endsWith('.') || email.includes('..')) {
    return false
  }
  return EMAIL_REGEX.test(email)
}

/** GSTIN: 2-digit state code + PAN-derived 15-character format. */
export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

/** Indian mobile: 10 digits starting with 6–9 (after +91/0 stripping). */
export const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/

export function normalizeIndianMobile(value: string): string {
  const digits = value.replace(/[\s()-]/g, '')
  if (digits.startsWith('+91')) return digits.slice(3)
  if (/^91\d{10}$/.test(digits)) return digits.slice(2)
  if (/^0\d{10}$/.test(digits)) return digits.slice(1)
  return digits
}

export function isValidIndianMobile(value: string): boolean {
  return INDIAN_MOBILE_REGEX.test(normalizeIndianMobile(value.trim()))
}

/** Local (not UTC) YYYY-MM-DD for today — safe for <input type="date"> max. */
export function getTodayISODate(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Strict YYYY-MM-DD check that also rejects impossible dates (2026-02-31). */
export function isValidISODate(isoDate: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate?.trim() ?? '')
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return false
  const date = new Date(year, month - 1, day)
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  )
}

/** True when an ISO date (YYYY-MM-DD) is after today. Empty/invalid = false. */
export function isFutureDate(isoDate: string): boolean {
  if (!isoDate) return false
  return isoDate > getTodayISODate()
}

/**
 * Quantities are whole units. Strict digit-only check — rejects decimals
 * (1.5), exponents (1e3), signs, spaces inside, and empty input.
 * Callers still check > 0 / >= 0 range separately.
 */
export function isWholeNumberQty(value: string | number): boolean {
  return /^[0-9]+$/.test(String(value).trim())
}

/** Trimmed text length within [min, max] — for names/remarks/addresses. */
export function hasValidTextLength(
  value: string,
  min: number,
  max: number,
): boolean {
  const length = value.trim().length
  return length >= min && length <= max
}

/**
 * NIST-style password policy: length-based (min 8, max 72 for bcrypt),
 * must differ from the current password and must not equal the username.
 * Returns an error message, or undefined when the password is acceptable.
 */
export function validateNewPassword(
  password: string,
  opts?: { username?: string; oldPassword?: string },
): string | undefined {
  if (!password) return 'Please enter a new password.'
  if (password.length < 8) {
    return 'New password must be at least 8 characters long.'
  }
  if (password.length > 72) {
    return 'New password must be at most 72 characters long.'
  }
  if (opts?.oldPassword && password === opts.oldPassword) {
    return 'New password must be different from the current password.'
  }
  if (
    opts?.username &&
    password.toLowerCase() === opts.username.trim().toLowerCase()
  ) {
    return 'New password must not be your username.'
  }
  return undefined
}
