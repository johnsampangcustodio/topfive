import { expansionPrompts } from '../domain/types'
import type { Expansion, Goal } from '../domain/types'

export const promptEntries = Object.entries(expansionPrompts) as [keyof Expansion, string][]

export function GoalDetails({ goal }: { goal: Goal }) {
  return <div className="goal-details">
    {goal.expansion && <dl className="expansion-details">
      {promptEntries.filter(([key]) => goal.expansion?.[key]).map(([key, label]) =>
        <div key={key}><dt>{label}</dt><dd>{goal.expansion?.[key]}</dd></div>)}
    </dl>}
    {goal.progress.length > 0 && <ul className="progress-log" aria-label="Progress entries">
      {goal.progress.map((entry, index) => <li key={`${entry.timestamp}-${index}`}>
        <time dateTime={new Date(entry.timestamp).toISOString()}>{new Date(entry.timestamp).toLocaleString(undefined, {
          month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
        })}</time>
        {entry.percent !== undefined && <strong>{entry.percent}%</strong>}
        {entry.note && <span>{entry.note}</span>}
      </li>)}
    </ul>}
    {goal.completedAt !== undefined && <p className="muted"><time dateTime={new Date(goal.completedAt).toISOString()}>
      Completed {new Date(goal.completedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
    </time></p>}
    {goal.dropReason && <p className="muted">Drop reason · {goal.dropReason}</p>}
  </div>
}
