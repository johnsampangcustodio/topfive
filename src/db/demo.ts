import { db } from './repository'
import { addDays, localDate } from '../domain/dates'
import type { DateKey, Expansion, Goal, Percent } from '../domain/types'

const titles = [
  'Draft the project proposal', 'Read 20 pages', 'Go for a 30-minute walk', 'Sketch ideas for the homepage',
  'Clear out the inbox', 'Write the first page', 'Plan dinners for the week', 'Practice guitar for 15 minutes',
  'Organize notes from the workshop', 'Pick up groceries', 'Send feedback on the draft', 'Review the monthly budget',
  'Outline Friday’s presentation', 'Make a batch of soup', 'Tidy the desk', 'Call a friend',
  'Finish the portfolio case study', 'Prepare questions for the team', 'Back up photos', 'Go for an easy run',
  'Revise the project timeline', 'Water the plants', 'Book a dentist appointment', 'Sort the reading list',
]

const proposal: Expansion = {
  why: 'Give the team something concrete to react to.',
  firstStep: 'Open the notes and list the three decisions we need to make.',
  obstacle: 'Getting caught up in polishing the introduction.',
  doneWhen: 'A rough draft is ready to share with the team.',
}

export async function loadDemo(today: DateKey) {
  return db.transaction('rw', db.goals, async () => {
    const existing = await db.goals.toArray()
    if (existing.some(goal => goal.id.startsWith('demo-'))) return false
    const occupied = new Set(existing.map(goal => goal.dateKey))
    const sample: Goal[] = []
    for (let offset = -55; offset <= 0; offset++) {
      const day = addDays(today, offset)
      const index = offset + 55
      if (occupied.has(day) || (offset < -1 && [1, 8, 13].includes(index % 15))) continue
      const morning = localDate(day)
      morning.setHours(10, 30)
      const count = offset >= -1 ? 3 : 1 + (index * 13 % 5)
      const completed = offset === 0 ? 1 : offset === -1 ? count : ((index + index % 7) % (count + 1))

      for (let position = 0; position < count; position++) {
        const id = `demo-${day}-${position}`
        const done = position < completed
        const percent: Percent = done ? 75 : position === 0 ? 50 : 25
        const notes = ['Put together a first pass.', 'Made a little time for this after lunch.', 'Started with the smallest step.']
        sample.push({
          id, threadId: id, dateKey: day, position,
          title: offset === 0 ? titles[position] : titles[(index * 7 + position * 5) % titles.length],
          status: done ? 'done' : offset < -1 && position % 3 === 2 ? 'dropped' : 'open',
          expansion: offset === 0 && position === 0 ? proposal : null,
          progress: (index + position) % 3 === 1 ? [{ timestamp: morning.getTime(), percent, note: notes[position % notes.length] }] : [],
          completedAt: done ? morning.getTime() + 3600000 : undefined,
        })
      }
    }
    for (const origin of [-50, -38, -27, -16, -10, -6]) {
      let previous = sample.find(goal => goal.dateKey === addDays(today, origin) && goal.position === 0)
      for (let offset = origin + 1; previous && offset <= origin + 2; offset++) {
        const next = sample.find(goal => goal.dateKey === addDays(today, offset) && goal.position === 0)
        if (!next) break
        const title = titles[(origin + 55) % titles.length]
        previous.title = title
        previous.status = 'moved'
        previous.completedAt = undefined
        Object.assign(next, { title, carriedFromId: previous.id, threadId: previous.threadId })
        previous = next
      }
    }
    await db.goals.bulkAdd(sample)
    return true
  })
}
