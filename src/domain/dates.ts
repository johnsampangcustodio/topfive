import type { DateKey } from './types'

export function dateKey(date: Date): DateKey {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function localDate(key: DateKey): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day, 12)
}

export function addDays(key: DateKey, days: number): DateKey {
  const date = localDate(key)
  date.setDate(date.getDate() + days)
  return dateKey(date)
}

export function weekStart(key: DateKey): DateKey {
  return addDays(key, -((localDate(key).getDay() + 6) % 7))
}

export function defaultWeek(today: DateKey): DateKey {
  const start = weekStart(today)
  return start === today ? addDays(start, -7) : start
}

export function weeklyPrompt(today: DateKey): DateKey | undefined {
  const day = localDate(today).getDay()
  return day === 0 || day === 1 ? defaultWeek(today) : undefined
}

export function millisecondsToMidnight(now: Date): number {
  const midnight = new Date(now)
  midnight.setHours(24, 0, 0, 0)
  return midnight.getTime() - now.getTime()
}

export function formatDate(key: DateKey, options: Intl.DateTimeFormatOptions = {
  month: 'short', day: 'numeric', year: 'numeric',
}): string {
  return localDate(key).toLocaleDateString(undefined, options)
}

export function weekLabel(start: DateKey): string {
  return `${formatDate(start, { month: 'short', day: 'numeric' })} – ${formatDate(addDays(start, 6))}`
}
