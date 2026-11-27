/** Dates are stored as local "YYYY-MM-DD" strings. toISOString() would use UTC and shift days in India. */

const pad = (n: number) => String(n).padStart(2, '0')

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function todayKey(now: Date = new Date()): string {
  return toDateKey(now)
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** "2026-11" */
export function monthKeyOf(dateKey: string): string {
  return dateKey.slice(0, 7)
}

export function shiftMonth(monthKey: string, by: number): string {
  const [y, m] = monthKey.split('-').map(Number)
  const d = new Date(y, m - 1 + by, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

const dayMonth = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' })
const weekdayDayMonth = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})
const fullDate = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})
const monthYear = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' })
const monthOnly = new Intl.DateTimeFormat('en-IN', { month: 'long' })

/** "Today", "Yesterday", "Mon, 24 Nov", or "24 Nov 2025" for other years. */
export function dayLabel(dateKey: string, now: Date = new Date()): string {
  const today = todayKey(now)
  if (dateKey === today) return 'Today'
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (dateKey === toDateKey(yesterday)) return 'Yesterday'
  const date = parseDateKey(dateKey)
  if (date.getFullYear() !== now.getFullYear()) return fullDate.format(date)
  return weekdayDayMonth.format(date)
}

/** Short form for list rows: "Today", "Yesterday", "24 Nov". */
export function shortDayLabel(dateKey: string, now: Date = new Date()): string {
  const label = dayLabel(dateKey, now)
  if (label === 'Today' || label === 'Yesterday') return label
  const date = parseDateKey(dateKey)
  if (date.getFullYear() !== now.getFullYear()) return fullDate.format(date)
  return dayMonth.format(date)
}

/** "November 2026", or just "November" for the current year. */
export function monthLabel(monthKey: string, now: Date = new Date()): string {
  const date = parseDateKey(`${monthKey}-01`)
  return date.getFullYear() === now.getFullYear() ? monthOnly.format(date) : monthYear.format(date)
}

export function greeting(now: Date = new Date()): string {
  const h = now.getHours()
  if (h < 5) return 'Good night'
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}
