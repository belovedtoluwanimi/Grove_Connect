import { useId, type ComponentProps, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

export const inputClass =
  'w-full bg-transparent border border-current/20 px-3.5 h-11 text-[0.95rem] placeholder:text-current/40 transition-colors focus:border-grove-400 focus:outline-none aria-[invalid=true]:border-danger-400 disabled:opacity-60'

type FieldProps = { label: ReactNode; hint?: ReactNode; error?: string | string[]; className?: string; optional?: boolean }

function FieldShell({ id, label, hint, error, className, optional, children }: FieldProps & { id: string; children: ReactNode }) {
  const message = Array.isArray(error) ? error[0] : error
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {optional && <span className="ml-1.5 font-normal opacity-55">(optional)</span>}
      </label>
      {children}
      {hint && !message && (
        <p id={`${id}-hint`} className="text-xs opacity-60">
          {hint}
        </p>
      )}
      {message && (
        <p id={`${id}-error`} className="text-xs text-danger-400" role="alert">
          {message}
        </p>
      )}
    </div>
  )
}

function describedBy(id: string, hint?: ReactNode, error?: string | string[]) {
  return error ? `${id}-error` : hint ? `${id}-hint` : undefined
}

export function TextField({ label, hint, error, className, optional, id: idProp, ...props }: FieldProps & ComponentProps<'input'>) {
  const generated = useId()
  const id = idProp ?? generated
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} className={className} optional={optional}>
      <input id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)} className={inputClass} {...props} />
    </FieldShell>
  )
}

export function TextAreaField({ label, hint, error, className, optional, id: idProp, ...props }: FieldProps & ComponentProps<'textarea'>) {
  const generated = useId()
  const id = idProp ?? generated
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} className={className} optional={optional}>
      <textarea id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)} className={cn(inputClass, 'h-auto min-h-28 py-2.5 leading-relaxed')} {...props} />
    </FieldShell>
  )
}

export function SelectField({ label, hint, error, className, optional, id: idProp, children, ...props }: FieldProps & ComponentProps<'select'>) {
  const generated = useId()
  const id = idProp ?? generated
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} className={className} optional={optional}>
      <select id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)} className={cn(inputClass, 'appearance-none bg-[length:12px] bg-[right_0.9rem_center] bg-no-repeat pr-9 [&>option]:bg-coal [&>option]:text-paper')} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' stroke='%23a3a69f' stroke-width='1.6' fill='none'/%3E%3C/svg%3E\")" }} {...props}>
        {children}
      </select>
    </FieldShell>
  )
}
