import { addDays, weekStart } from './dates'
import type { DateKey, Goal } from './types'

export const heatLevels = ['No goals', '0% done', '1–49% done', '50–99% done', '100% done']

export function heatLevel(done: number, total: number): number {
  if (!total) return 0
  if (!done) return 1
  if (done === total) return 4
  return done * 2 < total ? 2 : 3
}

export function dayTotals(goals: Goal[]) {
  const days = new Map<DateKey, { done: number; total: number }>()
  for (const goal of goals) {
    const day = days.get(goal.dateKey) ?? { done: 0, total: 0 }
    day.total++
    if (goal.status === 'done') day.done++
    days.set(goal.dateKey, day)
  }
  return days
}

export function heatmap(today: DateKey, weeks: number, goals: Goal[]) {
  const start = addDays(weekStart(today), (1 - weeks) * 7)
  const counts = dayTotals(goals)
  return Array.from({ length: weeks * 7 }, (_, index) => {
    const key = addDays(start, index)
    const { done, total } = counts.get(key) ?? { done: 0, total: 0 }
    return { key, done, total, level: heatLevel(done, total), future: key > today }
  })
}

export function weeklyStats(start: DateKey, goals: Goal[]) {
  const end = addDays(start, 7)
  const entries = goals.filter(goal => goal.dateKey >= start && goal.dateKey < end)
  const done = entries.filter(goal => goal.status === 'done').length
  const moved = entries.filter(goal => goal.status === 'moved')
  const carries = new Map<string, { title: string; count: number }>()
  for (const goal of moved) {
    const entry = carries.get(goal.threadId) ?? { title: goal.title, count: 0 }
    entry.count++
    carries.set(goal.threadId, entry)
  }

  const bestDay = Array.from(dayTotals(entries), ([key, totals]) => ({ key, ...totals }))
    .filter(day => day.done > 0)
    .sort((a, b) => b.done / b.total - a.done / a.total || b.done - a.done || a.key.localeCompare(b.key))[0]

  return {
    set: entries.length, done, carried: moved.length,
    dropped: entries.filter(goal => goal.status === 'dropped').length,
    rate: entries.length ? Math.round(done / entries.length * 100) : 0,
    bestDay,
    mostCarried: Array.from(carries.values()).sort((a, b) => b.count - a.count || a.title.localeCompare(b.title)),
  }
}
