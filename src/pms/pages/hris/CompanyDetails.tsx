// What the forms say about the company: its name or logo, the document control box, who attests and the house rules.
import { ImagePlus, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { saveForms } from '../../hris/actions'
import { smallPicture } from '../../hris/files'
import type { HrForms } from '../../hris/types'
import { toast, useSession } from '../../store'
import { Field, IconBtn, Sheet } from '../../ui'
import { Group } from '../projects/Steps'

export function CompanyDetails({ onClose }: { onClose: () => void }) {
  const { db } = useSession()
  const [d, setD] = useState<HrForms>(() => structuredClone(db.hrForms))
  const [err, setErr] = useState('')
  const set = (c: Partial<HrForms>) => setD((x) => ({ ...x, ...c }))
  const logo = async (f?: File) => { if (!f) return; try { set({ logo: await smallPicture(f, 400, false) }) } catch (e) { toast((e as Error).message) } }
  const save = () => {
    if (!d.company.trim()) { setErr('Company name is required.'); return }
    saveForms({ ...d, company: d.company.trim(), docNumber: d.docNumber.trim(), revision: d.revision.trim(), officer: d.officer.trim(), rules: d.rules.map((r) => r.trim()).filter(Boolean) })
    toast('Company details saved')
    onClose()
  }
  const text = (label: string, k: 'docNumber' | 'revision' | 'officer' | 'effectivity', more: { type?: string; hint?: string } = {}) => <Field label={label} hint={more.hint}>{(p) => <input {...p} type={more.type ?? 'text'} value={d[k]} onChange={(e) => set({ [k]: e.target.value })} className="input" />}</Field>
  return (
    <Sheet open title="Company details" sub="Printed on every form" onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn-main" onClick={save}>Save</button></>}>
      <div className="grid gap-8">
        <Group title="Company">
          <Field label="Company name" required error={err}>{(p) => <input {...p} value={d.company} onChange={(e) => { set({ company: e.target.value }); setErr('') }} className="input" />}</Field>
          <div className="mt-5 flex items-center gap-5">
            {d.logo && <img src={d.logo} alt="Logo" className="size-20 rounded-box border border-line object-contain" />}
            <div>
              <div className="flex flex-wrap gap-2">
                <label className="btn cursor-pointer focus-within:border-ink focus-within:ring-2 focus-within:ring-ink"><ImagePlus size={15} aria-hidden />{d.logo ? 'Change logo' : 'Add logo'}<input type="file" accept="image/*" aria-label="Logo" className="sr-only" onChange={(e) => { void logo(e.target.files?.[0]); e.target.value = '' }} /></label>
                {d.logo && <button type="button" className="btn" onClick={() => set({ logo: '' })}>Remove</button>}
              </div>
              <p className="mt-2 text-xs text-mute">Without a logo, the Employee Information Sheet shows the company name.</p>
            </div>
          </div>
        </Group>
        <Group title="Document control">
          <div className="grid gap-x-4 gap-y-5 sm:grid-cols-3">{text('Document number', 'docNumber')}{text('Revision', 'revision')}{text('Effectivity', 'effectivity', { type: 'date' })}</div>
        </Group>
        <Group title="Form A">{text('Administrative Officer', 'officer', { hint: 'Printed above the "Attested by" line' })}</Group>
        <Group title="House rules" note="The second page of Form A" action={<button type="button" className="btn" onClick={() => set({ rules: [...d.rules, ''] })}><Plus size={15} aria-hidden />Add rule</button>}>
          {d.rules.length === 0 ? <p className="text-mute">None added.</p> : (
            <ol className="grid gap-4">
              {d.rules.map((r, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="num w-5 shrink-0 pt-2 text-mute">{i + 1}.</span>
                  <textarea aria-label={`Rule ${i + 1}`} rows={r.length > 200 ? 8 : 3} value={r} onChange={(e) => set({ rules: d.rules.map((x, k) => (k === i ? e.target.value : x)) })} className="input py-2" />
                  <IconBtn label={`Remove rule ${i + 1}`} onClick={() => set({ rules: d.rules.filter((_, k) => k !== i) })}><X size={16} /></IconBtn>
                </li>
              ))}
            </ol>
          )}
        </Group>
      </div>
    </Sheet>
  )
}
