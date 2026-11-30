export type DateKey = string
export type Status = 'open' | 'done' | 'moved' | 'dropped'
export const percentages = [0, 25, 50, 75, 100] as const
export type Percent = typeof percentages[number]

export const expansionPrompts = {
  why: 'Why does this matter?',
  firstStep: 'What’s the smallest first step?',
  obstacle: 'What’s most likely to get in the way?',
  doneWhen: 'How will I know it’s done?',
} as const

export type Expansion = Record<keyof typeof expansionPrompts, string>

export interface ProgressEntry {
  timestamp: number
  note?: string
  percent?: Percent
}

export interface Goal {
  id: string
  dateKey: DateKey
  position: number
  title: string
  expansion: Expansion | null
  status: Status
  progress: ProgressEntry[]
  carriedFromId?: string
  threadId: string
  dropReason?: string
  completedAt?: number
}

export interface DayReview {
  reviewedDateKey: DateKey
  obstacle?: string
  createdAt: number
  pending?: true
}

export interface WeeklyReview {
  weekStartKey: DateKey
  whatWorked: string
  whatGotInTheWay: string
  nextFocus: string
  createdAt: number
}
