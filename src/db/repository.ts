import Dexie, { type EntityTable } from 'dexie'
import { carryGoal, nextPosition } from '../domain/goals'
import type { DateKey, DayReview, Expansion, Goal, ProgressEntry, WeeklyReview } from '../domain/types'

export class DailyFiveDatabase extends Dexie {
  goals!: EntityTable<Goal, 'id'>
  dayReviews!: EntityTable<DayReview, 'reviewedDateKey'>
  weeklyReviews!: EntityTable<WeeklyReview, 'weekStartKey'>

  constructor(name = 'daily-five') {
    super(name)
    this.version(1).stores({
      goals: 'id,dateKey,threadId',
      dayReviews: 'reviewedDateKey',
      weeklyReviews: 'weekStartKey',
    })
  }
}

export const db = new DailyFiveDatabase()

function cleanTitle(title: string): string {
  const value = title.trim()
  if (!value || value.length > 120) throw new Error('Enter a goal between 1 and 120 characters.')
  return value
}

export function createRepository(database: DailyFiveDatabase) {
  const { goals, dayReviews, weeklyReviews } = database
  const byDate = (day: DateKey) => goals.where('dateKey').equals(day).sortBy('position')

  async function requireGoal(id: string) {
    const goal = await goals.get(id)
    if (!goal) throw new Error('This goal is no longer available.')
    return goal
  }

  return {
    byDate,
    add: (today: DateKey, title: string) => database.transaction('rw', goals, async () => {
      const id = crypto.randomUUID()
      await goals.add({
        id, threadId: id, dateKey: today, position: nextPosition(await byDate(today)),
        title: cleanTitle(title), expansion: null, status: 'open', progress: [],
      })
      return id
    }),
    rename: async (id: string, title: string) => {
      if (!await goals.update(id, { title: cleanTitle(title) })) throw new Error('This goal is no longer available.')
    },
    remove: (id: string, day: DateKey) => database.transaction('rw', goals, async () => {
      const goal = await requireGoal(id)
      if (goal.dateKey !== day) throw new Error('This goal is from another day.')
      await goals.delete(id)
      const remaining = await byDate(day)
      for (const [position, entry] of remaining.entries()) {
        if (entry.position !== position) await goals.update(entry.id, { position })
      }
    }),
    expand: async (id: string, expansion: Expansion | null) => {
      if (!await goals.update(id, { expansion })) throw new Error('This goal is no longer available.')
    },
    log: (id: string, entry: ProgressEntry) => database.transaction('rw', goals, async () => {
      const goal = await requireGoal(id)
      if (goal.status !== 'open' && goal.status !== 'done') throw new Error('This goal has already been reviewed.')
      await goals.update(id, { progress: [...goal.progress, entry] })
    }),
    toggleDone: (id: string, timestamp: number) => database.transaction('rw', goals, async () => {
      const goal = await requireGoal(id)
      if (goal.status === 'open') {
        await goals.update(id, { status: 'done', completedAt: timestamp })
        return true
      }
      if (goal.status === 'done') {
        await goals.update(id, { status: 'open', completedAt: undefined })
        return false
      }
      throw new Error('This goal has already been reviewed.')
    }),
    reorder: (id: string, step: -1 | 1) => database.transaction('rw', goals, async () => {
      const goal = await requireGoal(id)
      const day = await byDate(goal.dateKey)
      const neighbor = day[day.findIndex(entry => entry.id === id) + step]
      if (!neighbor) return
      await goals.update(id, { position: neighbor.position })
      await goals.update(neighbor.id, { position: goal.position })
    }),
    startReview: (day: DateKey, timestamp: number) => database.transaction('rw', dayReviews, async () => {
      if (!await dayReviews.get(day)) {
        await dayReviews.add({ reviewedDateKey: day, pending: true, createdAt: timestamp })
      }
    }),
    carry: (id: string, today: DateKey) => database.transaction('rw', goals, async () => {
      const source = await requireGoal(id)
      const next = carryGoal(source, today, await byDate(today), crypto.randomUUID())
      await goals.add(next)
      await goals.update(id, { status: 'moved' })
      return next.id
    }),
    resolve: (id: string, today: DateKey, action: 'done' | 'dropped', timestamp: number, reason?: string) =>
      database.transaction('rw', goals, async () => {
        const goal = await requireGoal(id)
        if (goal.status !== 'open' || goal.dateKey >= today) throw new Error('This goal has already been reviewed.')
        await goals.update(id, action === 'done'
          ? { status: 'done', completedAt: timestamp }
          : { status: 'dropped', dropReason: reason?.trim() || undefined })
      }),
    finishReview: (day: DateKey, obstacle: string, timestamp: number) =>
      database.transaction('rw', goals, dayReviews, async () => {
        if ((await byDate(day)).some(goal => goal.status === 'open')) {
          throw new Error('Choose an outcome for each open goal first.')
        }
        await dayReviews.put({ reviewedDateKey: day, obstacle: obstacle.trim() || undefined, createdAt: timestamp })
      }),
    saveWeek: (review: WeeklyReview) => weeklyReviews.put(review),
  }
}

export const repository = createRepository(db)
