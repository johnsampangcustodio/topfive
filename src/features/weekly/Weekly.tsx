import { useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, ChartNoAxesColumnIncreasing } from 'lucide-react'
import { addDays, formatDate, weekLabel, weekStart } from '../../domain/dates'
import { weeklyStats } from '../../domain/stats'
import { repository } from '../../db/repository'
import type { DateKey, Goal, WeeklyReview } from '../../domain/types'
import { Button, Tile } from '../../ui/Primitives'

function WeeklyForm({ start, review, announce }: { start: DateKey; review?: WeeklyReview; announce: (message: string) => void }) {
  const [whatWorked, setWhatWorked] = useState(review?.whatWorked ?? '')
  const [whatGotInTheWay, setWhatGotInTheWay] = useState(review?.whatGotInTheWay ?? '')
  const [nextFocus, setNextFocus] = useState(review?.nextFocus ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  return <form className="form-stack" onSubmit={async event => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await repository.saveWeek({
        weekStartKey: start, whatWorked: whatWorked.trim(), whatGotInTheWay: whatGotInTheWay.trim(),
        nextFocus: nextFocus.trim(), createdAt: review?.createdAt ?? Date.now(),
      })
      announce('Weekly review saved.')
    } catch {
      setError('Your weekly review could not be saved.')
    } finally {
      setBusy(false)
    }
  }}>
    <label>What worked?<textarea value={whatWorked} rows={3} maxLength={1000} onChange={event => setWhatWorked(event.target.value)} /></label>
    <label>What got in the way?<textarea value={whatGotInTheWay} rows={3} maxLength={1000} onChange={event => setWhatGotInTheWay(event.target.value)} /></label>
    <label>What’s my one focus for next week?<textarea value={nextFocus} rows={2} maxLength={1000} onChange={event => setNextFocus(event.target.value)} /></label>
    {error && <p role="alert" className="error">{error}</p>}
    <div className="form-actions"><Button variant="primary" type="submit" disabled={busy}>Save review</Button></div>
  </form>
}

export function Weekly({ today, start, goals, review, onSelect, announce }: {
  today: DateKey; start: DateKey; goals: Goal[]; review?: WeeklyReview; onSelect: (week: DateKey) => void
  announce: (message: string) => void
}) {
  const stats = weeklyStats(start, goals)
  return <>
    <header className="page-heading"><div><h1>Weekly</h1></div></header>
    <div className="week-picker">
      <Button className="icon-button" aria-label="Previous week" onClick={() => onSelect(addDays(start, -7))}><ArrowLeft size={18} /></Button>
      <div><CalendarDays size={17} /><span>{weekLabel(start)}</span></div>
      <Button className="icon-button" aria-label="Next week" disabled={start >= weekStart(today)} onClick={() => onSelect(addDays(start, 7))}><ArrowRight size={18} /></Button>
    </div>
    <div className="weekly-grid">
      <Tile className="week-stats">
        <div className="tile-heading"><span className="tile-icon"><ChartNoAxesColumnIncreasing size={18} /></span><h2>Week at a glance</h2></div>
        <dl className="stats-list">
          {[['Goals set', stats.set], ['Done', stats.done], ['Carried', stats.carried], ['Dropped', stats.dropped],
            ['Completion rate', `${stats.rate}%`], ['Best day', stats.bestDay
              ? formatDate(stats.bestDay.key, { weekday: 'short', month: 'short', day: 'numeric' }) : '—']]
            .map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        <h3>Most-carried goals</h3>
        {stats.mostCarried.length ? <ol className="carried-list">{stats.mostCarried.slice(0, 5).map((goal, index) =>
          <li key={index}><span>{goal.title}</span><strong>{goal.count}</strong></li>)}</ol>
          : <p className="muted">No goals were carried this week.</p>}
      </Tile>
      <Tile className="weekly-review">
        <div className="tile-heading"><h2>Weekly review</h2>{review && <span className="saved-label">Saved</span>}</div>
        <WeeklyForm key={start} start={start} review={review} announce={announce} />
      </Tile>
    </div>
  </>
}
