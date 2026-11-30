import { Check, Circle, CornerUpRight, X } from 'lucide-react'
import type { ButtonHTMLAttributes, HTMLAttributes } from 'react'
import type { Status } from '../domain/types'

export function Tile({ className = '', ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={`glass tile ${className}`} {...props} />
}

export function Button({ variant = 'secondary', className = '', ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' }) {
  return <button type="button" className={`button button-${variant} ${className}`} {...props} />
}

const statusIcons = { open: Circle, done: Check, moved: CornerUpRight, dropped: X }

export function Chip({ status }: { status: Status }) {
  const Icon = statusIcons[status]
  return <span className={`chip status-${status}`}><Icon size={13} />{status}</span>
}
