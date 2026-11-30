import { useState } from 'react'
import { currentProgress } from '../../domain/goals'
import { percentages } from '../../domain/types'
import type { Expansion, Goal, Percent } from '../../domain/types'
import { Dialog } from '../../ui/Dialog'
import { promptEntries } from '../../ui/GoalDetails'
import { Button } from '../../ui/Primitives'

export type EditorMode = 'add' | 'edit' | 'expand' | 'progress'

export interface EditorValues {
  title: string
  expansion: Expansion
  note: string
  percent: Percent
}

export function GoalEditor({ mode, goal, onClose, onSubmit, onDelete }: {
  mode: EditorMode; goal?: Goal; onClose: () => void; onSubmit: (data: EditorValues) => Promise<void>
  onDelete?: () => Promise<void>
}) {
  const [title, setTitle] = useState(goal?.title ?? '')
  const [expansion, setExpansion] = useState<Expansion>(goal?.expansion ?? {
    why: '', firstStep: '', obstacle: '', doneWhen: '',
  })
  const [note, setNote] = useState('')
  const [percent, setPercent] = useState<Percent>(() => goal ? currentProgress(goal) : 0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const heading = { add: 'Add a goal', edit: 'Edit goal', expand: 'Expand goal', progress: 'Log progress' }[mode]

  async function run(action: () => Promise<void>, fallback: string) {
    if (busy) return
    setBusy(true)
    setError('')
    try { await action() }
    catch (error) { setError(error instanceof Error ? error.message : fallback) }
    finally { setBusy(false) }
  }

  function close() {
    if (busy) return
    if (confirmingDelete) {
      setConfirmingDelete(false)
      setError('')
    } else onClose()
  }

  if (confirmingDelete) return <Dialog title="Delete goal?" onClose={close}>
    <div className="form-stack">
      <p className="dialog-context">Delete <strong>{goal?.title}</strong> and its notes and progress from today? This action is permanent.</p>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="form-actions">
        <Button autoFocus onClick={close} disabled={busy}>Keep goal</Button>
        <Button variant="secondary" className="delete-goal" disabled={busy || !onDelete}
          onClick={() => { if (onDelete) void run(onDelete, 'The goal could not be deleted.') }}>Delete goal</Button>
      </div>
    </div>
  </Dialog>

  return <Dialog title={heading} onClose={close}>
    {goal && mode !== 'edit' && <p className="dialog-context">{goal.title}</p>}
    <form className="form-stack" onSubmit={event => {
      event.preventDefault()
      void run(() => onSubmit({ title, expansion, note, percent }), 'The goal could not be saved.')
    }}>
      {(mode === 'add' || mode === 'edit') && <label>Goal title
        <input data-dialog-focus autoFocus value={title} onChange={event => setTitle(event.target.value)}
          maxLength={120} required placeholder="What do you want to do?" />
      </label>}
      {mode === 'expand' && promptEntries.map(([key, label], index) => <label key={key}>{label}
        <textarea data-dialog-focus={index === 0 ? true : undefined} rows={2} maxLength={500} value={expansion[key]}
          onChange={event => setExpansion({ ...expansion, [key]: event.target.value })} />
      </label>)}
      {mode === 'progress' && <>
        <fieldset>
          <legend>Progress</legend>
          <div className="percent-options">{percentages.map(value => <label key={value}>
            <input type="radio" name="percent" value={value} checked={percent === value}
              onChange={() => setPercent(value)} /><span>{value}%</span>
          </label>)}</div>
        </fieldset>
        <label>Note <span className="muted">(optional)</span>
          <textarea data-dialog-focus value={note} onChange={event => setNote(event.target.value)} maxLength={240} rows={3} />
        </label>
      </>}
      {error && <p role="alert" className="error">{error}</p>}
      <div className="form-actions">
        {mode === 'edit' && goal && onDelete &&
          <Button variant="ghost" className="delete-goal edit-delete" disabled={busy}
            onClick={() => { setError(''); setConfirmingDelete(true) }}>Delete goal</Button>}
        <Button onClick={close} disabled={busy}>Cancel</Button>
        <Button variant="primary" type="submit" disabled={busy}>{mode === 'add' ? 'Add goal' : mode === 'progress' ? 'Save progress' : 'Save changes'}</Button>
      </div>
    </form>
  </Dialog>
}
