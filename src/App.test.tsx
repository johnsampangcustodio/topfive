// @vitest-environment jsdom

import 'fake-indexeddb/auto'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from './App'
import { db, repository } from './db/repository'
import { addDays, dateKey } from './domain/dates'

const today = () => dateKey(new Date())

beforeEach(async () => {
  location.hash = ''
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
  await Promise.all([db.goals.clear(), db.dayReviews.clear(), db.weeklyReviews.clear()])
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function press(key: string, target: Window | HTMLElement = window) {
  fireEvent.keyDown(target, { key })
}

it('adds, expands, logs progress, completes, reopens and reloads goals', async () => {
  const app = render(<App />)
  await screen.findByText('Nothing set yet. Add up to five goals for today.')
  for (let index = 1; index <= 5; index++) {
    press('n')
    const dialog = screen.getByRole('dialog')
    const title = within(dialog).getByLabelText('Goal title')
    expect(document.activeElement).toBe(title)
    fireEvent.change(title, { target: { value: `Goal ${index}` } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add goal' }))
    await screen.findByRole('heading', { name: `Goal ${index}` })
  }

  press('n')
  expect(await screen.findByText('Today already has five goals.', { selector: '.toast' })).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()

  press('j')
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Complete Goal 1' }))
  press('j')
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Complete Goal 2' }))
  press('k')
  press('e')
  const expansion = screen.getByRole('dialog')
  const fields = within(expansion).getAllByRole('textbox')
  expect(fields).toHaveLength(4)
  for (const [index, field] of fields.entries()) {
    fireEvent.change(field, { target: { value: `Answer ${index + 1}` } })
  }
  fireEvent.click(within(expansion).getByRole('button', { name: 'Save changes' }))
  await screen.findByRole('button', { name: 'Edit expansion' })

  press('p')
  const progress = screen.getByRole('dialog')
  fireEvent.click(within(progress).getByRole('radio', { name: '50%' }))
  fireEvent.change(within(progress).getByRole('textbox'), { target: { value: 'Halfway there' } })
  fireEvent.click(within(progress).getByRole('button', { name: 'Save progress' }))
  await waitFor(() => expect(screen.getByRole<HTMLProgressElement>('progressbar', { name: 'Progress for Goal 1' }).value).toBe(50))

  press('x')
  await screen.findByRole('button', { name: 'Reopen Goal 1' })
  expect(screen.getByRole<HTMLProgressElement>('progressbar', { name: 'Progress for Goal 1' }).value).toBe(100)
  press('x')
  await screen.findByRole('button', { name: 'Complete Goal 1' })

  app.unmount()
  render(<App />)
  await screen.findByRole('heading', { name: 'Goal 5' })
  expect(screen.getByRole<HTMLProgressElement>('progressbar', { name: 'Progress for Goal 1' }).value).toBe(50)
  expect(await repository.byDate(today())).toHaveLength(5)
  expect((await repository.byDate(today()))[0]).toMatchObject({
    expansion: { why: 'Answer 1', firstStep: 'Answer 2', obstacle: 'Answer 3', doneWhen: 'Answer 4' },
    progress: [{ percent: 50, note: 'Halfway there' }],
  })
})

it('asks before deleting a specific goal and frees a slot when confirmed', async () => {
  const day = today()
  await Promise.all(['Keep reading', 'Delete this goal', 'Take a walk', 'Send feedback', 'Draft a note']
    .map(title => repository.add(day, title)))
  render(<App />)
  const edit = await screen.findByRole('button', { name: 'Edit Delete this goal' })
  edit.focus()
  fireEvent.click(edit)

  const dialog = screen.getByRole('dialog', { name: 'Edit goal' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete goal' }))
  expect(screen.getByRole('dialog', { name: 'Delete goal?' })).toBe(dialog)
  expect(within(dialog).getByText('Delete this goal')).toBeTruthy()
  const keep = within(dialog).getByRole('button', { name: 'Keep goal' })
  expect(document.activeElement).toBe(keep)
  fireEvent.click(keep)
  expect(await repository.byDate(day)).toHaveLength(5)

  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete goal' }))
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete goal' }))
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Delete this goal' })).toBeNull()
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /Add goal/ }).disabled).toBe(false)
  })
  expect(await repository.byDate(day)).toHaveLength(4)
  expect(screen.getByRole('heading', { name: 'Keep reading' })).toBeTruthy()
  expect(await screen.findByText('Goal deleted.', { selector: '.toast' })).toBeTruthy()
})

it('rolls over on focus and verifies review, history, goal threads and weekly review', async () => {
  const clock = new Date()
  const next = new Date(clock)
  next.setDate(next.getDate() + 1)
  const day = dateKey(clock)
  const tomorrow = dateKey(next)
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(clock)
  try {
    render(<App />)
    await screen.findByText('Nothing set yet. Add up to five goals for today.')
    fireEvent.keyDown(window, { ctrlKey: true, key: 'k' })
    const search = screen.getByRole('combobox', { name: 'Search commands' })
    fireEvent.change(search, { target: { value: 'lddm' } })
    press('Enter', search)
    await screen.findByRole('heading', { name: 'Draft the project proposal' })
    await waitFor(async () => expect((await repository.byDate(day)).filter(goal => goal.status === 'open')).toHaveLength(2))
    const late = await repository.add(day, 'Finish the notes')

    vi.setSystemTime(next)
    fireEvent.focus(window)
    const reviewButton = await screen.findByRole('button', { name: 'Start review' })
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Read 20 pages' })).toBeNull()
      expect(screen.getByText('Nothing set yet. Add up to five goals for today.')).toBeTruthy()
    })
    fireEvent.click(reviewButton)
    let review = await screen.findByRole('dialog')
    await waitFor(() => expect(within(review).getByRole('heading', { name: 'Finish the notes' })).toBeTruthy())
    fireEvent.click(within(review).getByRole('button', { name: 'Postpone' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(await screen.findByRole('button', { name: 'Start review' }))
    review = await screen.findByRole('dialog')

    fireEvent.click(within(within(review).getByRole('heading', { name: 'Read 20 pages' }).parentElement!)
      .getByRole('button', { name: 'Carry to today' }))
    await waitFor(() => expect(within(review).queryByRole('heading', { name: 'Read 20 pages' })).toBeNull())
    fireEvent.click(within(within(review).getByRole('heading', { name: 'Go for a 30-minute walk' }).parentElement!)
      .getByRole('button', { name: 'Drop' }))
    fireEvent.change(within(review).getByRole('textbox', { name: /Drop reason/ }), { target: { value: 'Weather' } })
    fireEvent.click(within(review).getByRole('button', { name: 'Drop goal' }))
    await waitFor(() => expect(within(review).queryByRole('heading', { name: 'Go for a 30-minute walk' })).toBeNull())
    fireEvent.click(within(review).getByRole('button', { name: 'Done' }))
    const obstacle = await within(review).findByRole('textbox', { name: /What got in the way/ })
    fireEvent.change(obstacle, { target: { value: 'Plans changed' } })
    fireEvent.click(within(review).getByRole('button', { name: 'Save review' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    expect(await db.goals.get(late)).toMatchObject({ status: 'done', completedAt: next.getTime() })
    const prior = await repository.byDate(day)
    expect(prior.find(goal => goal.title === 'Read 20 pages')?.status).toBe('moved')
    expect(prior.find(goal => goal.title === 'Go for a 30-minute walk')).toMatchObject({ status: 'dropped', dropReason: 'Weather' })
    expect(await repository.byDate(tomorrow)).toMatchObject([{ title: 'Read 20 pages', carriedFromId: prior[1].id, threadId: prior[1].id }])

    function command(query: string) {
      fireEvent.keyDown(window, { ctrlKey: true, key: 'k' })
      const input = screen.getByRole('combobox', { name: 'Search commands' })
      fireEvent.change(input, { target: { value: query } })
      press('Enter', input)
    }

    command('gthist')
    await screen.findByRole('heading', { name: 'History' })
    const dayLabel = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(clock)
    fireEvent.click(screen.getByRole('button', { name: `${dayLabel}: 2 of 4 done` }))
    expect(await screen.findByText('Plans changed')).toBeTruthy()
    for (const label of ['No goals', '0% done', '1–49% done', '50–99% done', '100% done']) {
      expect(screen.getByRole('img', { name: label })).toBeTruthy()
    }

    command('gtgoal')
    await screen.findByRole('heading', { name: 'Goals' })
    fireEvent.change(screen.getByRole('textbox', { name: 'Search goal threads' }), { target: { value: 'Read 20 pages' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter by status' }), { target: { value: 'open' } })
    expect(screen.getByText(/Carried 1 day/)).toBeTruthy()

    command('gtweek')
    await screen.findByRole('heading', { name: 'Weekly' })
    fireEvent.change(screen.getByRole('textbox', { name: 'What worked?' }), { target: { value: 'Walking breaks' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save review' }))
    await screen.findByText('Saved')
    expect((await db.weeklyReviews.toArray())[0]).toMatchObject({ whatWorked: 'Walking breaks' })
  } finally {
    vi.useRealTimers()
  }
})

it('exposes the capacity explanation and disables carry during review', async () => {
  const day = today()
  await repository.add(addDays(day, -3), 'Unfinished task')
  await Promise.all(Array.from({ length: 5 }, (_, index) => repository.add(day, `Today’s goal ${index + 1}`)))
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Start review' }))
  const review = await screen.findByRole('dialog')
  expect(within(review).getByText(/already has five goals/)).toBeTruthy()
  expect(within(review).getByRole<HTMLButtonElement>('button', { name: 'Carry to today' }).disabled).toBe(true)
  expect(within(review).getByRole<HTMLButtonElement>('button', { name: 'Drop' }).disabled).toBe(false)
})
