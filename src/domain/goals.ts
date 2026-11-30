import type { DateKey, DayReview, Goal, Percent } from './types'

export const GOAL_LIMIT = 5
export const goalLimitMessage = 'Today already has five goals.'

export function nextPosition(goals: Goal[]): number {
  if (goals.length >= GOAL_LIMIT) throw new Error(goalLimitMessage)
  const position = Array.from({ length: GOAL_LIMIT }, (_, index) => index)
    .find(index => !goals.some(goal => goal.position === index))
  if (position === undefined) throw new Error(goalLimitMessage)
  return position
}

export function carryGoal(source: Goal, today: DateKey, goals: Goal[], id: string): Goal {
  if (source.status !== 'open' || source.dateKey >= today) {
    throw new Error('This goal is no longer available to carry.')
  }
  return {
    id, dateKey: today, position: nextPosition(goals),
    title: source.title, expansion: source.expansion, status: 'open', progress: [],
    carriedFromId: source.id, threadId: source.threadId,
  }
}

export function dueReview(today: DateKey, goals: Goal[], reviews: DayReview[]): DateKey | undefined {
  const pending = reviews.filter(review => review.pending && review.reviewedDateKey < today)
    .map(review => review.reviewedDateKey).sort()[0]
  if (pending) return pending

  const latest = goals.reduce((key, goal) =>
    goal.dateKey < today && goal.dateKey > key ? goal.dateKey : key, '')
  if (reviews.some(review => review.reviewedDateKey === latest)) return undefined
  return goals.some(goal => goal.dateKey === latest && goal.status === 'open') ? latest : undefined
}

export function currentProgress(goal: Goal): Percent {
  if (goal.status === 'done') return 100
  return goal.progress.findLast(entry => entry.percent !== undefined)?.percent ?? 0
}

export function goalThreads(goals: Goal[]) {
  const threads = new Map<string, Goal[]>()
  for (const goal of goals) {
    const entries = threads.get(goal.threadId) ?? []
    entries.push(goal)
    threads.set(goal.threadId, entries)
  }

  return Array.from(threads, ([id, entries]) => {
    const days = entries.sort((a, b) => a.dateKey.localeCompare(b.dateKey))
    return { id, days, first: days[0], latest: days[days.length - 1], carried: days.length - 1 }
  }).sort((a, b) => b.latest.dateKey.localeCompare(a.latest.dateKey) || a.first.title.localeCompare(b.first.title))
}
