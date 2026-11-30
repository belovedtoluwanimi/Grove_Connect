'use client'

import { useFormStatus } from 'react-dom'
import { Loader2 } from 'lucide-react'
import type { ComponentProps } from 'react'
import { buttonClass, type ButtonSize, type ButtonVariant } from './button'
import { Notice } from './notice'
import type { ActionResult } from '@/lib/services/errors'

export function SubmitButton({ children, pendingText, variant, size, className, ...props }: ComponentProps<'button'> & { pendingText?: string; variant?: ButtonVariant; size?: ButtonSize }) {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending || props.disabled} aria-disabled={pending} className={buttonClass(variant, size, className)} {...props}>
      {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
      {pending ? (pendingText ?? children) : children}
    </button>
  )
}

export function FormResult({ state }: { state: ActionResult<unknown> | null | undefined }) {
  if (!state) return null
  if (state.ok) return state.message ? <Notice tone="success">{state.message}</Notice> : null
  return <Notice tone="error">{state.error}</Notice>
}
