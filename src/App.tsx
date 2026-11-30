import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarDays, ChartNoAxesColumnIncreasing, Command as CommandIcon, History as HistoryIcon, ListChecks, LockKeyhole, Plus, Target } from 'lucide-react'
import { db, repository } from './db/repository'
import { defaultWeek, weeklyPrompt } from './domain/dates'
import { dueReview, goalLimitMessage, GOAL_LIMIT } from './domain/goals'
import type { DateKey, Goal } from './domain/types'
import { Goals } from './features/goals/Goals'
import { History } from './features/history/History'
import { Review } from './features/review/Review'
import { GoalEditor } from './features/today/GoalEditor'
import type { EditorMode, EditorValues } from './features/today/GoalEditor'
import { Today } from './features/today/Today'
import { Weekly } from './features/weekly/Weekly'
import { CommandPalette } from './ui/CommandPalette'
import type { Command } from './ui/CommandPalette'
import { Button } from './ui/Primitives'
import { useToday } from './useToday'

const navigation = [
  { route: 'today', label: 'Today', icon: Target },
  { route: 'history', label: 'History', icon: HistoryIcon },
  { route: 'goals', label: 'Goals', icon: ListChecks },
  { route: 'weekly', label: 'Weekly', icon: ChartNoAxesColumnIncreasing },
] as const

type Route = typeof navigation[number]['route']
const noGoals: Goal[] = []

function focusMain() {
  document.getElementById('main')?.focus()
}

function readRoute(): Route {
  const route = location.hash.slice(1)
  return navigation.find(item => item.route === route)?.route ?? 'today'
}

export default function App() {
  const today = useToday()
  const [route, setRoute] = useState<Route>(readRoute)
  const [historyDate, setHistoryDate] = useState<DateKey>()
  const [week, setWeek] = useState<DateKey>()
  const [editor, setEditor] = useState<{ mode: EditorMode; id?: string; day: DateKey }>()
  const [reviewDay, setReviewDay] = useState<DateKey>()
  const [palette, setPalette] = useState(false)
  const [notice, setNotice] = useState<{ message: string; error: boolean }>()
  const [readError, setReadError] = useState(false)
  const data = useLiveQuery(() =>
    db.transaction('r', db.goals, db.dayReviews, db.weeklyReviews, async () => {
      const [goals, dayReviews, weeklyReviews] = await Promise.all([
        db.goals.toArray(), db.dayReviews.toArray(), db.weeklyReviews.toArray(),
      ])
      return { goals, dayReviews, weeklyReviews }
    }).catch(() => {
      setReadError(true)
      return undefined
    }), [])

  const loading = data === undefined
  const goals = data?.goals ?? noGoals
  const todaysGoals = goals.filter(goal => goal.dateKey === today).sort((a, b) => a.position - b.position)
  const full = todaysGoals.length >= GOAL_LIMIT
  const review = data ? dueReview(today, data.goals, data.dayReviews) : undefined
  const tipWeek = weeklyPrompt(today)
  const selectedWeek = week ?? defaultWeek(today)
  const modalOpen = Boolean(editor || reviewDay || palette)
  const modifier = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'

  useEffect(() => {
    if (review) void repository.startReview(review, Date.now()).catch(() =>
      setNotice({ message: 'The day review could not be opened. Try again.', error: true }))
  }, [review])

  useEffect(() => {
    function onHashChange() {
      setRoute(readRoute())
      focusMain()
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    if (!notice || notice.error) return
    const timer = setTimeout(() => setNotice(undefined), 3200)
    return () => clearTimeout(timer)
  }, [notice])

  function announce(message: string) {
    setNotice({ message, error: false })
  }

  function failure(error: unknown) {
    setNotice({ message: error instanceof Error ? error.message : 'Your change could not be saved.', error: true })
  }

  function navigate(next: Route, fromPalette = false) {
    if (next === route) {
      if (fromPalette) requestAnimationFrame(focusMain)
      return
    }
    const update = () => {
      location.hash = next
      setRoute(next)
    }
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      void document.startViewTransition(update).finished.catch(() => undefined)
    } else update()
  }

  function showHistory(day?: DateKey) {
    setHistoryDate(day)
    navigate('history')
  }

  function openEditor(mode: EditorMode, id?: string) {
    if (loading || readError) return
    if (mode === 'add' && full) {
      failure(new Error(goalLimitMessage))
      return
    }
    setEditor({ mode, id, day: today })
  }

  function toggleGoal(id: string) {
    void repository.toggleDone(id, Date.now()).then(done =>
      announce(done ? 'Goal marked done.' : 'Goal reopened.'), failure)
  }

  async function saveGoal(values: EditorValues) {
    if (!editor) return
    if (editor.mode === 'add') {
      if (editor.day !== today) throw new Error('The day has changed. Reopen this form to add a goal for today.')
      await repository.add(today, values.title)
      announce('Goal added.')
    } else if (editor.id) {
      if (editor.mode === 'edit') await repository.rename(editor.id, values.title)
      if (editor.mode === 'expand') {
        const { expansion } = values
        const trimmed = {
          why: expansion.why.trim(), firstStep: expansion.firstStep.trim(),
          obstacle: expansion.obstacle.trim(), doneWhen: expansion.doneWhen.trim(),
        }
        await repository.expand(editor.id, Object.values(trimmed).some(Boolean) ? trimmed : null)
      }
      if (editor.mode === 'progress') {
        await repository.log(editor.id, {
          timestamp: Date.now(), note: values.note.trim() || undefined, percent: values.percent,
        })
      }
      announce(editor.mode === 'progress' ? 'Progress saved.' : 'Goal updated.')
    }
    setEditor(undefined)
  }

  async function deleteGoal() {
    if (editor?.mode !== 'edit' || !editor.id) return
    if (editor.day !== today) throw new Error('The day has changed. Reopen the edit dialog for a goal from today.')
    const index = todaysGoals.findIndex(goal => goal.id === editor.id)
    const next = todaysGoals[index + 1] ?? todaysGoals[index - 1]
    await repository.remove(editor.id, today)
    setEditor(undefined)
    announce('Goal deleted.')
    requestAnimationFrame(() => {
      const target = next && document.getElementById(`goal-${next.id}`)
      if (target instanceof HTMLButtonElement && !target.disabled) target.focus()
      else focusMain()
    })
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const key = event.key.toLowerCase()
      if ((event.metaKey || event.ctrlKey) && key === 'k' && !event.altKey && !event.shiftKey) {
        if (editor || reviewDay) return
        event.preventDefault()
        if (!event.repeat) setPalette(open => !open)
        return
      }
      if (modalOpen || route !== 'today' || loading || readError || event.repeat || event.isComposing ||
        event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
        (event.target instanceof HTMLElement &&
          event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])'))) return
      if (!['n', 'j', 'k', 'e', 'p', 'x'].includes(key)) return
      event.preventDefault()
      if (key === 'n') { openEditor('add'); return }
      const focused = document.activeElement?.closest('.goal-tile')?.querySelector<HTMLButtonElement>('[data-goal-focus]')
      const index = todaysGoals.findIndex(goal => goal.id === focused?.dataset.goalFocus)
      if (key === 'j' || key === 'k') {
        const direction = key === 'j' ? 1 : -1
        const target = index < 0 ? (key === 'j' ? 0 : todaysGoals.length - 1)
          : Math.min(todaysGoals.length - 1, Math.max(0, index + direction))
        const goal = todaysGoals[target]
        if (goal) document.getElementById(`goal-${goal.id}`)?.focus()
        return
      }
      const goal = todaysGoals[Math.max(index, 0)]
      if (!goal) return
      if (key === 'e') openEditor('expand', goal.id)
      if (key === 'p' && (goal.status === 'open' || goal.status === 'done')) openEditor('progress', goal.id)
      if (key === 'x' && (goal.status === 'open' || goal.status === 'done')) toggleGoal(goal.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const commands: Command[] = navigation.map(({ label, icon, route }) =>
    ({ name: `Go to ${label}`, icon, run: () => navigate(route, true) }))
  commands.push({ name: 'Add a goal', icon: Plus, shortcut: 'N', disabled: full || loading || readError,
    run: () => { navigate('today'); openEditor('add') } })
  if (import.meta.env.DEV) {
    commands.push({ name: 'Load demo data', icon: CalendarDays, run: () => {
      void import('./db/demo').then(({ loadDemo }) => loadDemo(today)).then(loaded =>
        announce(loaded ? 'Demo data loaded.' : 'Demo data is already loaded.'), failure)
    } })
  }

  return <div className="app-shell">
    <a className="skip-link" href="#main" onClick={event => { event.preventDefault(); focusMain() }}>Skip to content</a>
    <aside className="sidebar">
      <a className="brand" href="#today" onClick={event => { event.preventDefault(); navigate('today') }}>
        <span className="brand-icon"><ChartNoAxesColumnIncreasing size={20} strokeWidth={2.5} /></span><span>Daily Five</span>
      </a>
      <nav className="navigation" aria-label="Main navigation">
        {navigation.map(({ route: item, icon: Icon, label }) => <a href={`#${item}`} key={item}
          aria-current={route === item ? 'page' : undefined}
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            navigate(item)
          }}>
          <Icon size={19} strokeWidth={1.75} /><span>{label}</span>
        </a>)}
      </nav>
      <div className="sidebar-bottom">
        <Button variant="ghost" className="sidebar-command" onClick={() => setPalette(true)} aria-label={`Open command palette, ${modifier}+K`}>
          <CommandIcon size={17} /><span>Commands</span><kbd>{modifier} K</kbd>
        </Button>
        <p className="local-note"><LockKeyhole size={14} />Stored on this device</p>
      </div>
    </aside>

    <div className="mobile-top"><a href="#today" className="brand"><span className="brand-icon">
      <ChartNoAxesColumnIncreasing size={18} strokeWidth={2.5} /></span>Daily Five</a>
      <Button variant="ghost" className="icon-button" aria-label="Open command palette" onClick={() => setPalette(true)}><CommandIcon size={19} /></Button>
    </div>

    <main id="main" tabIndex={-1} className="main">
      {readError && <p role="alert" className="error">Browser storage is unavailable. Reload after enabling site storage.</p>}
      {route === 'today' && <Today today={today} goals={todaysGoals} allGoals={goals} loading={loading || readError}
        review={review} week={data && tipWeek && !data.weeklyReviews.some(entry => entry.weekStartKey === tipWeek) ? tipWeek : undefined}
        onEditor={openEditor} onToggle={toggleGoal} onHistory={showHistory}
        onReorder={(id, step) => { void repository.reorder(id, step).then(() => announce('Goal order updated.'), failure) }}
        onReview={() => {
          if (!review) return
          void repository.startReview(review, Date.now()).then(() => setReviewDay(review), failure)
        }}
        onWeek={key => { setWeek(key); navigate('weekly') }} />}
      {route === 'history' && <History today={today} selected={historyDate ?? today} goals={goals} reviews={data?.dayReviews ?? []} onSelect={setHistoryDate} />}
      {route === 'goals' && <Goals goals={goals} onAdd={() => { navigate('today'); openEditor('add') }} />}
      {route === 'weekly' && data && <Weekly today={today} start={selectedWeek} goals={goals}
        review={data.weeklyReviews.find(entry => entry.weekStartKey === selectedWeek)} onSelect={setWeek} announce={announce} />}
    </main>

    <div className="sr-only" role="status" aria-live="polite">{modalOpen ? '' : notice?.message}</div>
    {notice && <div className={`toast ${notice.error ? 'toast-error' : ''}`} aria-hidden="true"
      onClick={() => setNotice(undefined)}>{notice.message}</div>}
    {palette && <CommandPalette commands={commands} onClose={() => setPalette(false)} />}
    {editor && <GoalEditor mode={editor.mode} goal={goals.find(goal => goal.id === editor.id)}
      onClose={() => setEditor(undefined)} onSubmit={saveGoal} onDelete={editor.mode === 'edit' ? deleteGoal : undefined} />}
    {reviewDay && <Review key={reviewDay} today={today} day={reviewDay}
      goals={goals.filter(goal => goal.dateKey === reviewDay).sort((a, b) => a.position - b.position)}
      full={full} announce={announce} message={notice?.message}
      onClose={() => setReviewDay(undefined)} onFinish={() => setReviewDay(undefined)} />}
  </div>
}
