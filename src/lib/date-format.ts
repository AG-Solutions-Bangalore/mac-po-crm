export function formatDateDDMMYYYY(value?: string | null): string {
  if (!value) return '—'

  const isoMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (isoMatch) {
    const [, year, month, day] = isoMatch
    return `${day}-${month}-${year.slice(-2)}`
  }

  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value

  const day = String(parsed.getDate()).padStart(2, '0')
  const month = String(parsed.getMonth() + 1).padStart(2, '0')
  const shortYear = String(parsed.getFullYear()).slice(-2)
  return `${day}-${month}-${shortYear}`
}
