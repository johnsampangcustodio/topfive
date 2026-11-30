import { useState } from 'react'
import { ChevronDown, Search } from 'lucide-react'
import { formatDate } from '../../domain/dates'
import { goalThreads } from '../../domain/goals'
import type { Goal, Status } from '../../domain/types'
import { GoalDetails } from '../../ui/GoalDetails'
import { Button, Chip, Tile } from '../../ui/Primitives'

export function Goals({ goals, onAdd }: { goals: Goal[]; onAdd: () => void }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<Status | ''>('')
  const term = query.trim().toLowerCase()
  const threads = goalThreads(goals).filter(thread =>
    (!status || thread.latest.status === status) && thread.days.some(goal =>
      [goal.title, goal.dropReason, ...Object.values(goal.expansion ?? {}), ...goal.progress.map(entry => entry.note)]
        .some(value => value?.toLowerCase().includes(term))))

  return <>
    <header className="page-heading"><div><h1>Goals</h1></div></header>
    <div className="filter-bar">
      <label className="search-field"><Search size={18} />
        <input aria-label="Search goal threads" placeholder="Search goals…" value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      <label className="select-field"><span className="sr-only">Filter by status</span>
        <select value={status} onChange={event => setStatus(event.target.value as Status | '')}>
          <option value="">All statuses</option><option value="open">Open</option><option value="done">Done</option>
          <option value="moved">Moved</option><option value="dropped">Dropped</option>
        </select><ChevronDown size={17} />
      </label>
    </div>
    <div className="stack">
      {threads.map(thread => <Tile className="thread-tile" key={thread.id}>
        <details>
          <summary>
            <div><h2>{thread.latest.title}</h2><p className="muted small">Started {formatDate(thread.first.dateKey)} · Carried {thread.carried} {thread.carried === 1 ? 'day' : 'days'}</p></div>
            <Chip status={thread.latest.status} /><ChevronDown size={18} className="thread-chevron" />
          </summary>
          <ol className="thread-days">{thread.days.map(goal => <li key={goal.id}>
            <div className="row-heading"><h3>{formatDate(goal.dateKey)}</h3><Chip status={goal.status} /></div>
            {goal.title !== thread.latest.title && <p>{goal.title}</p>}
            <GoalDetails goal={goal} />
          </li>)}</ol>
        </details>
      </Tile>)}
      {!threads.length && <Tile className="empty-state"><p className="muted">{goals.length ? 'No goals match your search and filters.' : 'Your goals will appear here after you add one.'}</p>
        {goals.length ? <Button onClick={() => { setQuery(''); setStatus('') }}>Clear filters</Button> : <Button onClick={onAdd}>Add a goal</Button>}
      </Tile>}
    </div>
  </>
}
