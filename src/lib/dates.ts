const pad = (n: number) => String(n).padStart(2, '0')

/** Local calendar date as YYYY-MM-DD (not UTC, so late-evening workouts keep today's date). */
export function todayISO(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** YYYY-MM-DD to a local Date at midnight. */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const displayFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

/** "Fri 20 Nov 2026" */
export function formatDate(iso: string): string {
  return displayFormat.format(parseISODate(iso)).replace(',', '')
}

/** "Today", "Yesterday", or the full date. */
export function dayLabel(iso: string, todayIso: string = todayISO()): string {
  if (iso === todayIso) return 'Today'
  const today = parseISODate(todayIso)
  const yesterday = todayISO(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1))
  return iso === yesterday ? 'Yesterday' : formatDate(iso)
}

/** Whole calendar days from `fromIso` to `toIso` (DST-proof). */
export function daysBetween(fromIso: string, toIso: string): number {
  const utc = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((utc(toIso) - utc(fromIso)) / 86_400_000)
}

/** "today", "yesterday" or "7 days ago" */
export function relativeDays(iso: string, today: string = todayISO()): string {
  const days = daysBetween(iso, today)
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`
}

const shortFormat =new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })

/** "13 Nov" */
export function formatShortDate(isoOrTime: string | number): string {
  return shortFormat.format(typeof isoOrTime === 'number' ? new Date(isoOrTime) : parseISODate(isoOrTime))
}

const monthFormat =new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' })

/** "2026-11" to "November 2026" */
export function formatMonth(yearMonth: string): string {
  return monthFormat.format(parseISODate(`${yearMonth}-01`))
}
