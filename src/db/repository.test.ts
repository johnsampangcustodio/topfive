import 'fake-indexeddb/auto'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { createRepository, DailyFiveDatabase } from './repository'

let database: DailyFiveDatabase
let repo: ReturnType<typeof createRepository>
const earlier = '2026-01-01'
const today = '2026-01-06'

beforeEach(() => {
  database = new DailyFiveDatabase(crypto.randomUUID())
  repo = createRepository(database)
})

afterEach(() => database.delete())

it('creates and updates goals, retaining notes through completion, undo, and reordering', async () => {
  const id = await repo.add(today, '  Draft the plan ')
  const second = await repo.add(today, 'Send the outline')
  const expansion = { why: 'Share priorities', firstStep: 'Open the notes', obstacle: '', doneWhen: 'Send it' }
  await repo.rename(id, 'Draft the outline')
  await repo.expand(id, expansion)
  await repo.log(id, { timestamp: 100, percent: 50, note: 'Halfway' })
  await expect(repo.toggleDone(id, 200)).resolves.toBe(true)
  expect(await database.goals.get(id)).toMatchObject({ status: 'done', completedAt: 200 })
  await expect(repo.toggleDone(id, 300)).resolves.toBe(false)
  await repo.reorder(second, -1)
  expect(await repo.byDate(today)).toMatchObject([
    { id: second, position: 0 },
    { id, position: 1, title: 'Draft the outline', expansion, status: 'open',
      progress: [{ timestamp: 100, percent: 50, note: 'Halfway' }] },
  ])
  expect((await database.goals.get(id))?.completedAt).toBeUndefined()
})

it('enforces the five-goal cap across concurrent writes and leaves a blocked carry unchanged', async () => {
  const id = await repo.add(earlier, 'Carry this')
  const outcomes = await Promise.allSettled(Array.from({ length: 6 }, (_, index) => repo.add(today, `Goal ${index + 1}`)))
  expect(outcomes.filter(outcome => outcome.status === 'fulfilled')).toHaveLength(5)
  await expect(repo.carry(id, today)).rejects.toThrow('five goals')
  expect((await database.goals.get(id))?.status).toBe('open')
  expect(await repo.byDate(today)).toHaveLength(5)
})

it('carries a goal atomically with the original thread and refuses duplicate resolution', async () => {
  const id = await repo.add(earlier, 'Proposal')
  const first = await repo.carry(id, today)
  const next = await repo.carry(first, '2026-01-07')
  expect(await database.goals.get(id)).toMatchObject({ status: 'moved' })
  expect(await database.goals.get(first)).toMatchObject({ status: 'moved', carriedFromId: id, threadId: id })
  expect(await database.goals.get(next)).toMatchObject({ status: 'open', carriedFromId: first, threadId: id })
  await expect(repo.carry(id, today)).rejects.toThrow('no longer available')
})

it('deletes only the selected daily goal and appends new goals after the remaining ones', async () => {
  const original = await repo.add(earlier, 'Proposal')
  await repo.log(original, { timestamp: 10, note: 'Original notes' })
  const first = await repo.add(today, 'Daily reading')
  const carried = await repo.carry(original, today)
  const last = await repo.add(today, 'Send feedback')
  await repo.log(carried, { timestamp: 20, percent: 50, note: 'Carried notes' })

  await expect(repo.remove(carried, earlier)).rejects.toThrow('another day')
  await repo.remove(carried, today)
  const added = await repo.add(today, 'Replacement goal')

  expect(await database.goals.get(carried)).toBeUndefined()
  expect(await database.goals.get(original)).toMatchObject({
    status: 'moved', progress: [{ timestamp: 10, note: 'Original notes' }],
  })
  expect((await repo.byDate(today)).map(({ id, position }) => [id, position])).toEqual([
    [first, 0], [last, 1], [added, 2],
  ])
})

it('drops with a reason, marks late completions, and saves the review after all goals are resolved', async () => {
  const id = await repo.add(earlier, 'Drop this')
  const second = await repo.add(earlier, 'Finished later')
  await repo.startReview(earlier, 100)
  await expect(repo.finishReview(earlier, '', 200)).rejects.toThrow('open goal')
  await repo.resolve(id, today, 'dropped', 300, '  Changed priorities  ')
  await repo.resolve(second, today, 'done', 400)
  expect(await database.goals.get(id)).toMatchObject({ status: 'dropped', dropReason: 'Changed priorities' })
  expect(await database.goals.get(second)).toMatchObject({ status: 'done', completedAt: 400 })
  await repo.finishReview(earlier, 'Too much scheduled', 500)
  expect(await database.dayReviews.get(earlier)).toEqual({
    reviewedDateKey: earlier, obstacle: 'Too much scheduled', createdAt: 500,
  })
})
