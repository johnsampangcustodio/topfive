import { CalendarDays } from 'lucide-react'
import { formatDate } from '../../domain/dates'
import type { DateKey, DayReview, Goal } from '../../domain/types'
import { GoalDetails } from '../../ui/GoalDetails'
import { Heatmap } from '../../ui/Heatmap'
import { Chip, Tile } from '../../ui/Primitives'

export function History({ today, selected, goals, reviews, onSelect }: {
  today: DateKey; selected: DateKey; goals: Goal[]; reviews: DayReview[]; onSelect: (day: DateKey) => void
}) {
  const entries = goals.filter(goal => goal.dateKey === selected).sort((a, b) => a.position - b.position)
  const review = reviews.find(entry => entry.reviewedDateKey === selected && !entry.pending)
  const done = entries.filter(goal => goal.status === 'done').length

  return <>
    <header className="page-heading"><div><h1>History</h1></div></header>
    <Tile className="history-map">
      <div className="tile-heading"><span className="tile-icon"><CalendarDays size={18} /></span>
        <div><h2>Daily activity</h2><p className="small muted">Last 26 weeks</p></div>
      </div>
      <Heatmap today={today} weeks={26} goals={goals} selected={selected} onSelect={onSelect} />
    </Tile>
    <div className="section-heading">
      <h2>{formatDate(selected, { weekday: 'long', month: 'long', day: 'numeric' })}</h2>
      <span className="count-label">{done} / {entries.length} done</span>
    </div>
    <div className="stack" aria-live="polite">
      {entries.length ? entries.map(goal => <Tile key={goal.id} className="history-goal">
        <div className="row-heading"><h3>{goal.title}</h3><Chip status={goal.status} /></div>
        <GoalDetails goal={goal} />
      </Tile>) : <Tile><p className="muted">No goals were set for this day.</p></Tile>}
      {review && <Tile><h3>Day review</h3>
        {review.obstacle ? <dl className="expansion-details"><div><dt>What got in the way?</dt><dd>{review.obstacle}</dd></div></dl>
          : <p className="muted">Review completed.</p>}
      </Tile>}
    </div>
  </>
}
