// Status, always as an icon, a word and a color, so it never depends on the color alone.
import { CalendarClock, CircleAlert, CircleCheck, CircleDashed, CircleX, Clock, LoaderCircle, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../lib'

export type Tone = 'neutral' | 'good' | 'soon' | 'late' | 'info' | 'accent' | 'strong'
const TONE: Record<Tone, string> = {
  neutral: 'bg-side text-ink', good: 'bg-good-bg text-good', soon: 'bg-soon-bg text-soon', late: 'bg-late-bg text-late', info: 'bg-info-bg text-info', accent: 'bg-accent-bg text-accent', strong: 'bg-ink text-white',
}
const STATUS: Record<string, [Tone, LucideIcon?]> = {
  Completed: ['good', CircleCheck], Approved: ['good', CircleCheck], Paid: ['good', CircleCheck], 'On Track': ['good', CircleCheck], Healthy: ['good', CircleCheck],
  'Under Budget': ['info', CircleCheck], Checked: ['info', CircleCheck], 'In Progress': ['info', LoaderCircle], Sent: ['info', LoaderCircle],
  'Pending Endorsement': ['soon', Clock], 'Pending Approval': ['soon', Clock], Pending: ['soon', Clock], Submitted: ['soon', Clock], 'Partially Paid': ['soon', Clock], 'At risk': ['soon', TriangleAlert],
  'Over Budget': ['late', CircleAlert], Critical: ['late', CircleAlert], Returned: ['late', CircleAlert], Unpaid: ['late', CircleAlert], Late: ['late', TriangleAlert], Rejected: ['late', CircleX], Cancelled: ['neutral', CircleX],
  Planned: ['neutral', CalendarClock], Draft: ['neutral', CircleDashed], 'Not Started': ['neutral', CircleDashed], High: ['late'], Medium: ['soon'], Low: ['neutral'],
}

export function Chip({ children, tone = 'neutral', title }: { children: ReactNode; tone?: Tone; title?: string }) {
  return <span title={title} className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium', TONE[tone])}>{children}</span>
}
export function Status({ s }: { s: string }) {
  const [tone, Icon] = STATUS[s] ?? ['neutral']
  return <Chip tone={tone}>{Icon && <Icon size={12} aria-hidden className="-ml-1 shrink-0" />}{s}</Chip>
}
