import { useState } from 'react'
import { Search } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Dialog } from './Dialog'

export interface Command {
  name: string
  icon: LucideIcon
  run: () => void
  disabled?: boolean
  shortcut?: string
}

function matches(label: string, query: string) {
  let index = 0
  for (const letter of label.toLowerCase()) {
    if (letter === query[index]) index++
  }
  return index === query.length
}

export function CommandPalette({ commands, onClose }: { commands: Command[]; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const results = commands.filter(command => matches(command.name, query.toLowerCase().trim()))
  const selected = results[active]

  function run(command: Command) {
    if (command.disabled) return
    onClose()
    command.run()
  }

  return <Dialog title="Command palette" onClose={onClose} className="palette">
    <div className="search-field">
      <Search size={18} />
      <input aria-label="Search commands" role="combobox" aria-expanded="true" aria-controls="command-list"
        aria-activedescendant={selected ? `command-${active}` : undefined}
        placeholder="Search commands…" data-dialog-focus value={query}
        onChange={event => { setQuery(event.target.value); setActive(0) }}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            if (results.length) setActive(index =>
              (index + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length)
          }
          if (event.key === 'Enter' && selected) { event.preventDefault(); run(selected) }
        }} />
    </div>
    <ul id="command-list" role="listbox" aria-label="Commands" className="command-list">
      {results.map(({ name, icon: Icon, ...command }, index) =>
        <li key={name} id={`command-${index}`} role="option" aria-selected={index === active}
          aria-disabled={command.disabled || undefined} onMouseMove={() => setActive(index)}
          onClick={() => run({ name, icon: Icon, ...command })}>
          <Icon size={17} /><span>{name}</span>{command.shortcut && <kbd>{command.shortcut}</kbd>}
        </li>)}
    </ul>
    {!results.length && <p className="muted">No matching commands.</p>}
    <div className="palette-hints"><span><kbd>↑</kbd> <kbd>↓</kbd> Navigate</span><span><kbd>Enter</kbd> Run</span><span><kbd>Esc</kbd> Close</span></div>
  </Dialog>
}
