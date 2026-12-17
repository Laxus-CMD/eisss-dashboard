// Small pieces the HRIS pages share.
import { Upload } from 'lucide-react'
import { useState } from 'react'
import { Avatar } from '../../../components/Avatar'
import { Meter } from '../../../components/Meter'
import { cn } from '../../../lib'
import { go } from '../../../nav'
import { checkFile, personName } from '../../hris/rules'
import type { Person } from '../../hris/types'
import { useSession } from '../../store'
import { Chip, NewButton } from '../../ui'
import { ImportSheet } from './Import'

/** The ID photo, or initials when there is none. */
export function Photo({ p, className = 'size-10' }: { p: Pick<Person, 'e' | 'f'>; className?: string }) {
  const name = personName(p)
  return p.f.photo ? <img src={p.f.photo} alt="" className={cn('shrink-0 rounded-full object-cover', className)} /> : <Avatar name={`${p.e.firstName} ${p.e.lastName}`.trim() || name} className={className} />
}

/** How much of the 201 file is there. The words say it, so the bar never stands alone. */
export function FileBar({ p }: { p: Person }) {
  const c = checkFile(p)
  const words = c.complete ? 'Complete' : `${c.missing.length} missing`
  return (
    <span className="block w-28" title={c.complete ? 'Nothing missing' : `Missing: ${c.missing.join(', ')}`}>
      <span className={cn('num mb-2 block text-xs', c.complete ? 'text-good' : 'text-mute')}>{words}</span>
      <Meter value={c.done / c.total} color={c.complete ? 'rgb(var(--good-mark))' : 'rgb(var(--ink))'} label={`201 file: ${c.done} of ${c.total} items`} />
    </span>
  )
}

export const StatusChip = ({ s }: { s: Person['f']['status'] }) => (s === 'Active' ? null : <Chip tone={s === 'On leave' ? 'soon' : 'neutral'}>{s}</Chip>)

export const openPerson = (id: string) => go('employee-records', { open: id })

/** Import and New employee, the two ways a record gets in. Both HRIS pages that list people show them. */
export function AddButtons({ onNew }: { onNew: () => void }) {
  const { can } = useSession()
  const [importing, setImporting] = useState(false)
  if (!can('hris.create')) return null
  return (
    <>
      <button type="button" className="btn" onClick={() => setImporting(true)}><Upload size={15} aria-hidden />Import</button>
      <NewButton onClick={onNew}>New employee</NewButton>
      {importing && <ImportSheet onClose={() => setImporting(false)} />}
    </>
  )
}
