'use client'

import { Plus, X } from 'lucide-react'
import { inputClass } from '@/components/ui/field'

/** Editable list of short strings (objectives, prerequisites). */
export function ListEditor({ label, values, onChange, min = 0, max = 20, placeholder, disabled }: { label: string; values: string[]; onChange: (v: string[]) => void; min?: number; max?: number; placeholder?: (i: number) => string; disabled?: boolean }) {
  return (
    <fieldset disabled={disabled} className="space-y-2">
      <legend className="sr-only">{label}</legend>
      {values.map((value, i) => (
        <div key={i} className="flex gap-2">
          <label className="sr-only" htmlFor={`${label}-${i}`}>{`${label} ${i + 1}`}</label>
          <input id={`${label}-${i}`} value={value} maxLength={160} placeholder={placeholder?.(i)} onChange={(e) => onChange(values.map((v, j) => (j === i ? e.target.value : v)))} className={inputClass} />
          <button type="button" aria-label={`Remove ${label.toLowerCase()} ${i + 1}`} disabled={values.length <= Math.max(1, min)} onClick={() => onChange(values.filter((_, j) => j !== i))} className="inline-flex size-11 shrink-0 items-center justify-center border border-current/20 text-mute hover:text-paper disabled:opacity-30">
            <X aria-hidden className="size-4" />
          </button>
        </div>
      ))}
      {values.length < max && (
        <button type="button" onClick={() => onChange([...values, ''])} className="inline-flex min-h-10 items-center gap-1.5 text-sm text-grove-300 hover:text-grove-400">
          <Plus aria-hidden className="size-4" /> Add another
        </button>
      )}
    </fieldset>
  )
}
