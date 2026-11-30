import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import { formatDate } from '../domain/dates'
import { heatLevels, heatmap } from '../domain/stats'
import type { DateKey, Goal } from '../domain/types'

export function Heatmap({ today, weeks, goals, onSelect, selected, compact = false }: {
  today: DateKey; weeks: number; goals: Goal[]; onSelect: (key: DateKey) => void
  selected?: DateKey; compact?: boolean
}) {
  const cells = heatmap(today, weeks, goals)
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const scroll = useRef<HTMLDivElement>(null)
  const selectedIndex = cells.findIndex(cell => cell.key === selected && !cell.future)
  const active = selectedIndex < 0 ? cells.findIndex(cell => cell.key === today) : selectedIndex

  useEffect(() => {
    const container = scroll.current
    const cell = refs.current[active]
    if (!container || !cell) return
    const viewport = container.getBoundingClientRect()
    const bounds = cell.getBoundingClientRect()
    if (bounds.right > viewport.right - 4) container.scrollLeft += bounds.right - viewport.right + 4
    if (bounds.left < viewport.left + 4) container.scrollLeft += bounds.left - viewport.left - 4
  }, [active])
  const months = cells.filter((_, index) => index % 7 === 0).map((cell, index, columns) => {
    if (index && columns[index - 1].key.slice(0, 7) === cell.key.slice(0, 7)) return null
    if (columns[index + 1]?.key.slice(0, 7) !== cell.key.slice(0, 7)) return null
    return formatDate(cell.key, { month: 'short' })
  })

  return <div className={`heatmap ${compact ? 'heatmap-mini' : ''}`}>
    <div className="heat-scroll" ref={scroll}>
      <div className="heat-body" style={{ '--weeks': weeks } as CSSProperties}>
        {!compact && <div className="heat-months" aria-hidden="true">
          {months.map((month, index) => <span key={index} style={{ gridColumn: index + 1 }}>{month}</span>)}
        </div>}
        <div className="heat-days" aria-hidden="true">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, index) =>
            <span key={day}>{index % 2 === 0 ? day : ''}</span>)}
        </div>
        <div className="heat-cells" role="group" aria-label={`Daily completion over ${weeks} weeks`}>
          {cells.map((cell, index) => {
            const label = `${formatDate(cell.key, { weekday: 'short', day: 'numeric', month: 'short' })}: ${cell.future ? 'Upcoming' : cell.total ? `${cell.done} of ${cell.total} done` : 'No goals'}`
            return <button key={cell.key} ref={element => { refs.current[index] = element }}
              type="button" className={`heat-cell heat-${cell.level}`}
              title={label} aria-label={label}
              aria-current={cell.key === today ? 'date' : undefined}
              aria-pressed={selected ? cell.key === selected : undefined}
              disabled={cell.future} tabIndex={index === active ? 0 : -1}
              onClick={() => onSelect(cell.key)}
              onKeyDown={event => {
                const offset = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[event.key]
                if (offset === undefined) return
                event.preventDefault()
                if ((offset === -1 && index % 7 === 0) || (offset === 1 && index % 7 === 6)) return
                const target = refs.current[index + offset]
                if (target && !target.disabled) {
                  event.currentTarget.tabIndex = -1
                  target.tabIndex = 0
                  target.focus()
                }
              }} />
          })}
        </div>
      </div>
    </div>
    <div className="heat-legend" aria-label="Heatmap legend">
      <span>Less</span>
      {heatLevels.map((label, level) => <span key={label} role="img" aria-label={label} title={label} className={`heat-swatch heat-${level}`} />)}
      <span>More</span>
    </div>
  </div>
}
