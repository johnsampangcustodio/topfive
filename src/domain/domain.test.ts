import { describe, expect, it } from 'vitest'
import { addDays, dateKey, defaultWeek, millisecondsToMidnight, weeklyPrompt, weekStart } from './dates'
import { carryGoal, currentProgress, dueReview, goalThreads, nextPosition } from './goals'
import { heatLevel, heatmap, weeklyStats } from './stats'
import type { Goal } from './types'

function goal(id: string, dateKey: string, changes: Partial<Goal> = {}): Goal {
  return { id, dateKey, position: 0, title: id, expansion: null, status: 'open', progress: [], threadId: id, ...changes }
}

describe('local dates', () => {
  it('uses the local calendar and crosses years and leap days', () => {
    expect(dateKey(new Date(2026, 0, 1, 0, 2))).toBe('2026-01-01')
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(millisecondsToMidnight(new Date(2026, 0, 1, 23, 59, 59, 800))).toBe(200)
  })

  it('starts on Monday and defaults to the completed week on Monday', () => {
    expect(weekStart('2026-01-04')).toBe('2025-12-29')
    expect(weekStart('2026-01-05')).toBe('2026-01-05')
    expect(defaultWeek('2026-01-05')).toBe('2025-12-29')
    expect(defaultWeek('2026-01-06')).toBe('2026-01-05')
    expect(weeklyPrompt('2026-01-04')).toBe('2025-12-29')
    expect(weeklyPrompt('2026-01-05')).toBe('2025-12-29')
    expect(weeklyPrompt('2026-01-06')).toBeUndefined()
  })
})

describe('goals and rollover', () => {
  const origin = goal('origin', '2026-01-01', {
    expansion: { why: 'A', firstStep: 'B', obstacle: 'C', doneWhen: 'D' },
    progress: [{ timestamp: 1, percent: 50 }],
  })
  const full = Array.from({ length: 5 }, (_, position) => goal(String(position), '2026-01-06', { position }))

  it('reserves only positions 0–4', () => {
    expect(nextPosition(full.slice(0, 4))).toBe(4)
    expect(() => nextPosition(full)).toThrow('five goals')
  })

  it('preserves expansion and thread lineage across a carry chain', () => {
    const next = carryGoal(origin, '2026-01-03', [], 'next')
    const last = carryGoal(next, '2026-01-06', full.slice(0, 4), 'last')
    expect(last).toMatchObject({
      id: 'last', position: 4, title: origin.title, expansion: origin.expansion,
      carriedFromId: next.id, threadId: origin.id, status: 'open', progress: [],
    })
    expect(() => carryGoal(next, '2026-01-06', full, 'blocked')).toThrow('five goals')
    expect(() => carryGoal({ ...origin, status: 'done' }, '2026-01-06', [], 'blocked')).toThrow('no longer available')
    expect(goalThreads([next, last, origin])[0]).toMatchObject({ first: origin, latest: last, carried: 2 })
  })

  it('detects reviews across gaps and retains postponed or partly resolved reviews', () => {
    const today = '2026-01-06'
    const newer = goal('newer', '2026-01-05', { status: 'done' })
    expect(dueReview(today, [origin, goal('today', today)], [])).toBe(origin.dateKey)
    expect(dueReview(today, [origin, newer], [])).toBeUndefined()
    expect(dueReview(today, [{ ...origin, status: 'moved' }, newer], [
      { reviewedDateKey: origin.dateKey, pending: true, createdAt: 1 },
    ])).toBe(origin.dateKey)
    expect(dueReview(today, [origin], [{ reviewedDateKey: origin.dateKey, createdAt: 1 }])).toBeUndefined()
  })

  it('shows 100% when completed and restores previous progress when reopened', () => {
    const progress = [...origin.progress, { timestamp: 2, note: 'Another update' }]
    expect(currentProgress({ ...origin, progress })).toBe(50)
    expect(currentProgress({ ...origin, progress, status: 'done' })).toBe(100)
  })
})

describe('history and weekly stats', () => {
  it('distinguishes all five intensity levels and preserves Monday–Sunday columns', () => {
    expect([[0, 0], [0, 3], [1, 3], [1, 2], [2, 2]].map(([done, total]) => heatLevel(done, total))).toEqual([0, 1, 2, 3, 4])
    const cells = heatmap('2026-01-07', 26, [goal('a', '2026-01-07', { status: 'done' })])
    expect(cells).toHaveLength(182)
    expect(cells.at(-7)?.key).toBe('2026-01-05')
    expect(cells.at(-5)).toMatchObject({ key: '2026-01-07', done: 1, total: 1, level: 4, future: false })
    expect(cells.at(-1)?.future).toBe(true)
  })

  it('counts weekly outcomes with the originating goal date and ranks completion and carries', () => {
    const result = weeklyStats('2026-01-05', [
      goal('a', '2026-01-04'),
      goal('b', '2026-01-05', { status: 'done' }),
      goal('c', '2026-01-05', { status: 'dropped' }),
      goal('d', '2026-01-06', { status: 'done' }),
      goal('e', '2026-01-07', { status: 'moved', threadId: 'root', title: 'Workshop' }),
      goal('f', '2026-01-11', { status: 'moved', threadId: 'root', title: 'Workshop' }),
      goal('g', '2026-01-12', { status: 'done' }),
    ])
    expect(result).toEqual({
      set: 5, done: 2, carried: 2, dropped: 1, rate: 40,
      bestDay: { key: '2026-01-06', total: 1, done: 1 },
      mostCarried: [{ title: 'Workshop', count: 2 }],
    })
    expect(weeklyStats('2026-01-05', [])).toMatchObject({ rate: 0, bestDay: undefined, mostCarried: [] })
  })
})
