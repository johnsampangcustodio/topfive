import { ArrowDown, ArrowUp, CalendarDays, Check, ChevronRight, Clock3, ListChecks, Pencil, Plus, SlidersHorizontal, Target } from 'lucide-react'
import { formatDate } from '../../domain/dates'
import { currentProgress, GOAL_LIMIT } from '../../domain/goals'
import type { DateKey, Goal } from '../../domain/types'
import { GoalDetails } from '../../ui/GoalDetails'
import { Heatmap } from '../../ui/Heatmap'
import { Button, Chip, Tile } from '../../ui/Primitives'
import type { EditorMode } from './GoalEditor'

export interface TodayProps {
  today: DateKey
  goals: Goal[]
  allGoals: Goal[]
  review?: DateKey
  week?: DateKey
  loading: boolean
  onEditor: (mode: EditorMode, id?: string) => void
  onToggle: (id: string) => void
  onReorder: (id: string, step: -1 | 1) => void
  onReview: () => void
  onWeek: (key: DateKey) => void
  onHistory: (key?: DateKey) => void
}

export function Today({ today, goals, allGoals, review, week, loading, onEditor, onToggle, onReorder, onReview, onWeek, onHistory }: TodayProps) {
  const done = goals.filter(goal => goal.status === 'done').length
  const ratio = goals.length ? done / goals.length : 0
  const full = goals.length === GOAL_LIMIT

  return <>
    <header className="page-heading today-heading">
      <div><p className="eyebrow"><CalendarDays size={15} />{formatDate(today, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        <h1>Today</h1></div>
      <Button variant="primary" onClick={() => onEditor('add')} disabled={full || loading}><Plus size={18} />Add goal <kbd>N</kbd></Button>
    </header>

    <div className="bento">
      <Tile className="summary-tile">
        <div className="tile-heading"><span className="tile-icon"><Target size={18} /></span><h2>Daily progress</h2></div>
        <div className="summary-body">
          <div className="summary-copy">
            <div className="summary-count"><strong>{done}</strong><span> / {goals.length}</span></div>
            <p className="muted">Goals completed</p>
          </div>
          <div className="ring" role="img" aria-label={`${Math.round(ratio * 100)}% complete`}>
            <svg width="104" height="104" viewBox="0 0 104 104" aria-hidden="true">
              <circle cx="52" cy="52" r="44" className="ring-track" />
              <circle cx="52" cy="52" r="44" pathLength="100" className="ring-fill"
                strokeDasharray={`${ratio * 100} 100`} transform="rotate(-90 52 52)" />
            </svg>
            <span>{Math.round(ratio * 100)}%</span>
          </div>
        </div>
        <div className="summary-footer"><span className="slots" aria-hidden="true">{Array.from({ length: GOAL_LIMIT }, (_, index) =>
          <span key={index} className={index < done ? 'slot-done' : index < goals.length ? 'slot-open' : ''} />)}</span>
          <span>{goals.length} of {GOAL_LIMIT} slots used</span>
        </div>
      </Tile>

      <Tile className="activity-tile">
        <div className="tile-heading"><span className="tile-icon"><CalendarDays size={18} /></span>
          <div><h2>Recent activity</h2><p className="small muted">Last 8 weeks</p></div>
          <Button className="activity-link" variant="ghost" onClick={() => onHistory()}>History <ChevronRight size={15} /></Button></div>
        <Heatmap today={today} weeks={8} goals={allGoals} compact onSelect={onHistory} />
      </Tile>

      {review && <Tile className="prompt-tile">
        <span className="tile-icon"><Clock3 size={18} /></span>
        <div><h2>Review unfinished goals</h2><p className="muted">{formatDate(review, { weekday: 'long', month: 'short', day: 'numeric' })}</p></div>
        <Button onClick={onReview}>Start review <ChevronRight size={16} /></Button>
      </Tile>}
      {week && <Tile className="prompt-tile">
        <span className="tile-icon"><CalendarDays size={18} /></span>
        <div><h2>Take a moment to review your week</h2></div>
        <Button onClick={() => onWeek(week)}>Weekly review <ChevronRight size={16} /></Button>
      </Tile>}

      <div className="section-heading"><h2>Your goals</h2><span className="count-label">{goals.length} / {GOAL_LIMIT}</span></div>
      {!loading && !goals.length && <Tile className="empty-goals">
        <span className="tile-icon"><ListChecks size={20} /></span>
        <p>Nothing set yet. Add up to five goals for today.</p>
        <Button onClick={() => onEditor('add')}><Plus size={17} />Add a goal</Button>
      </Tile>}
      {goals.map((goal, index) => {
        const complete = goal.status === 'done'
        const editable = goal.status === 'open' || complete
        const progress = currentProgress(goal)
        return <Tile className={`goal-tile ${complete ? 'goal-complete' : ''}`} key={goal.id}>
          <div className="goal-top">
            <button type="button" id={`goal-${goal.id}`} className="check-control" data-goal-focus={goal.id} aria-pressed={complete}
              aria-label={`${complete ? 'Reopen' : 'Complete'} ${goal.title}`} disabled={!editable}
              onClick={() => onToggle(goal.id)}><Check size={17} /></button>
            <h3>{goal.title}</h3>
            <Chip status={goal.status} />
          </div>
          <div className="goal-progress">
            <progress value={progress} max="100" aria-label={`Progress for ${goal.title}`} />
            <span>{progress}%</span>
          </div>
          <div className="goal-toolbar">
            <div className="goal-actions">
              <Button variant="ghost" onClick={() => onEditor('expand', goal.id)}><ListChecks size={15} />{goal.expansion ? 'Edit expansion' : 'Expand'}</Button>
              <Button variant="ghost" disabled={!editable} onClick={() => onEditor('progress', goal.id)}><SlidersHorizontal size={15} />Log progress</Button>
              <Button variant="ghost" className="icon-button" aria-label={`Edit ${goal.title}`} onClick={() => onEditor('edit', goal.id)}><Pencil size={15} /></Button>
            </div>
            {goals.length > 1 && <div className="reorder">
              <Button variant="ghost" className="icon-button" aria-label={`Move ${goal.title} up`}
                disabled={index === 0} onClick={() => onReorder(goal.id, -1)}><ArrowUp size={16} /></Button>
              <Button variant="ghost" className="icon-button" aria-label={`Move ${goal.title} down`}
                disabled={index === goals.length - 1} onClick={() => onReorder(goal.id, 1)}><ArrowDown size={16} /></Button>
            </div>}
          </div>
          {(goal.expansion || goal.progress.length > 0 || goal.completedAt !== undefined) &&
            <details className="goal-disclosure"><summary>Goal details</summary><GoalDetails goal={goal} /></details>}
        </Tile>
      })}
    </div>

    <div className="today-shortcuts" aria-label="Today keyboard shortcuts">
      <span><kbd>N</kbd> New goal</span><span><kbd>J</kbd> <kbd>K</kbd> Move focus</span>
      <span><kbd>E</kbd> Expand</span><span><kbd>P</kbd> Log progress</span><span><kbd>X</kbd> Toggle done</span>
    </div>
  </>
}
