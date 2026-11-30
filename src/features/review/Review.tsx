import { useState } from 'react'
import { Check, CornerUpRight, X } from 'lucide-react'
import { repository } from '../../db/repository'
import { formatDate } from '../../domain/dates'
import { goalLimitMessage } from '../../domain/goals'
import type { DateKey, Goal } from '../../domain/types'
import { Dialog } from '../../ui/Dialog'
import { Button } from '../../ui/Primitives'

export function Review({ today, day, goals, full, onClose, onFinish, announce, message }: {
  today: DateKey; day: DateKey; goals: Goal[]; full: boolean
  onClose: () => void; onFinish: () => void; announce: (message: string) => void; message?: string
}) {
  const [dropId, setDropId] = useState<string>()
  const [reason, setReason] = useState('')
  const [obstacle, setObstacle] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const open = goals.filter(goal => goal.status === 'open')

  async function run(action: () => Promise<unknown>, message: string, finish = false) {
    setBusy(true)
    setError('')
    try {
      await action()
      announce(message)
      if (finish) onFinish()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Your review could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  return <Dialog title="Review unfinished goals" onClose={onClose}>
    <p className="dialog-context">{formatDate(day, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
    {open.length ? <div className="review-list">
      {full && <p className="notice">{goalLimitMessage} You can drop an unfinished goal or mark it done.</p>}
      {open.map(goal => <section className="review-item" key={goal.id}>
        <h3>{goal.title}</h3>
        {dropId === goal.id ? <form className="form-stack" onSubmit={event => {
          event.preventDefault()
          void run(async () => {
            await repository.resolve(goal.id, today, 'dropped', Date.now(), reason)
            setDropId(undefined)
          }, 'Goal dropped.')
        }}>
          <label>Drop reason <span className="muted">(optional)</span>
            <input autoFocus value={reason} onChange={event => setReason(event.target.value)} maxLength={120} />
          </label>
          <div className="review-actions">
            <Button onClick={() => setDropId(undefined)} disabled={busy}>Cancel</Button>
            <Button type="submit" disabled={busy}>Drop goal</Button>
          </div>
        </form> : <div className="review-actions">
          <Button disabled={full || busy} onClick={() => void run(() => repository.carry(goal.id, today), 'Goal carried to today.')}><CornerUpRight size={16} />Carry to today</Button>
          <Button disabled={busy || dropId !== undefined} onClick={() => { setReason(''); setDropId(goal.id) }}><X size={16} />Drop</Button>
          <Button disabled={busy} onClick={() => void run(() => repository.resolve(goal.id, today, 'done', Date.now()), 'Goal marked done.')}><Check size={16} />Done</Button>
        </div>}
      </section>)}
      <div className="form-actions"><Button onClick={onClose} disabled={busy}>Postpone</Button></div>
    </div> : <form className="form-stack" onSubmit={event => {
      event.preventDefault()
      void run(() => repository.finishReview(day, obstacle, Date.now()), 'Day review saved.', true)
    }}>
      <label>What got in the way? <span className="muted">(optional)</span>
        <input autoFocus value={obstacle} onChange={event => setObstacle(event.target.value)} maxLength={120} />
      </label>
      <div className="form-actions">
        <Button onClick={onClose} disabled={busy}>Postpone</Button>
        <Button variant="primary" type="submit" disabled={busy}>Save review</Button>
      </div>
    </form>}
    <div className="sr-only" role="status" aria-live="polite">{message}</div>
    {error && <p className="error" role="alert">{error}</p>}
  </Dialog>
}
