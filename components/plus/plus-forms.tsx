'use client'

import { useActionState, useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import {
  acceptInviteAction,
  buySeatsAction,
  cancelPlusAction,
  createTeamAction,
  distributePoolAction,
  inviteMembersAction,
  leaveTeamAction,
  removeMemberAction,
  subscribeAction,
} from '@/app/actions/plus'
import { FormResult, SubmitButton } from '@/components/ui/form-bits'
import { TextAreaField, TextField } from '@/components/ui/field'
import { buttonClass, type ButtonVariant } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import type { ActionResult } from '@/lib/services/errors'

export function SubscribeButton({ plan, label, signedIn, variant = 'primary', className }: { plan: 'monthly' | 'annual'; label: string; signedIn: boolean; variant?: ButtonVariant; className?: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  return (
    <div className={className}>
      <button
        type="button"
        disabled={pending}
        className={buttonClass(variant, 'lg', 'w-full')}
        onClick={() => {
          if (!signedIn) return router.push('/login?next=/plus')
          setError(null)
          start(async () => {
            const r = await subscribeAction(plan)
            if (!r.ok) return setError(r.error)
            if (r.data?.url) window.location.assign(r.data.url)
            else router.refresh()
          })
        }}
      >
        {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
        {label}
      </button>
      {error && <Notice tone="error" className="mt-3">{error}</Notice>}
    </div>
  )
}

/** Runs a no-form action (accept, leave, remove, cancel) with a result message. */
function ActionButton({ run, label, variant = 'outline', confirm }: { run: () => Promise<ActionResult>; label: string; variant?: ButtonVariant; confirm?: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [result, setResult] = useState<ActionResult | null>(null)
  return (
    <span className="inline-flex flex-col items-start gap-2">
      <button
        type="button"
        disabled={pending}
        className={buttonClass(variant, 'sm')}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return
          start(async () => {
            const r = await run()
            setResult(r)
            if (r.ok) router.refresh()
          })
        }}
      >
        {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
        {label}
      </button>
      {result && !result.ok && <span className="text-xs text-danger-400">{result.error}</span>}
    </span>
  )
}

export function CancelPlusButton() {
  return <ActionButton run={cancelPlusAction} label="Stop renewal reminders" confirm="You’ll keep access until the end of the period you paid for. Continue?" />
}

export function AcceptInviteButton({ memberId }: { memberId: string }) {
  return <ActionButton run={() => acceptInviteAction(memberId)} label="Accept invite" variant="primary" />
}

export function LeaveTeamButton({ memberId }: { memberId: string }) {
  return <ActionButton run={() => leaveTeamAction(memberId)} label="Leave team" confirm="Leave this team? You’ll lose access to Plus courses through it." />
}

export function RemoveMemberButton({ organizationId, memberId }: { organizationId: string; memberId: string }) {
  return <ActionButton run={() => removeMemberAction(organizationId, memberId)} label="Remove" confirm="Remove this person from the team?" />
}

export function CreateTeamForm() {
  const [state, action] = useActionState(createTeamAction, null)
  return (
    <form action={action} className="flex max-w-xl flex-col gap-3 sm:flex-row sm:items-end">
      <TextField name="name" label="Team or company name" required minLength={2} maxLength={80} className="flex-1" />
      <SubmitButton pendingText="Creating…">Create team</SubmitButton>
      <div className="sm:hidden"><FormResult state={state} /></div>
      <div className="hidden sm:block"><FormResult state={state} /></div>
    </form>
  )
}

export function SeatsForm({ organizationId, minSeats, defaultSeats, seatPriceLabel, seatPrice }: { organizationId: string; minSeats: number; defaultSeats: number; seatPriceLabel: string; seatPrice: number }) {
  const [state, action] = useActionState(buySeatsAction.bind(null, organizationId), null)
  const [seats, setSeats] = useState(defaultSeats)
  useEffect(() => {
    if (state?.ok && state.data?.url) window.location.assign(state.data.url)
  }, [state])
  const total = ((Math.max(0, seats || 0) * seatPrice) / 100).toLocaleString('en-NG')
  return (
    <form action={action} className="space-y-4">
      <TextField name="seats" label="Seats" type="number" min={Math.max(2, minSeats)} max={500} value={seats} onChange={(e) => setSeats(Number(e.target.value))} required hint={`${seatPriceLabel} per seat for one month`} />
      <p className="text-sm text-mute">Total today: <span className="font-semibold text-paper tabular">₦{total}</span> for one month</p>
      <FormResult state={state && !state.ok ? state : null} />
      <SubmitButton pendingText="Redirecting to Paystack…">Pay for a month</SubmitButton>
    </form>
  )
}

export function InviteForm({ organizationId }: { organizationId: string }) {
  const [state, action] = useActionState(inviteMembersAction.bind(null, organizationId), null)
  return (
    <form action={action} className="space-y-4">
      <TextAreaField name="emails" label="Email addresses" required rows={3} placeholder="ada@company.com, tunde@company.com" hint="Separate with commas, spaces or new lines." />
      <FormResult state={state} />
      <SubmitButton pendingText="Inviting…">Send invites</SubmitButton>
    </form>
  )
}

export function DistributeForm({ defaultMonth }: { defaultMonth: string }) {
  const [state, action] = useActionState(distributePoolAction, null)
  return (
    <form action={action} className="flex max-w-xl flex-col gap-3 sm:flex-row sm:items-end">
      <TextField name="month" label="Month" type="month" defaultValue={defaultMonth} required className="flex-1" />
      <SubmitButton pendingText="Distributing…" onClick={(e) => !window.confirm('Credit instructors for this month? This can only be done once.') && e.preventDefault()}>
        Distribute pool
      </SubmitButton>
      <div className="w-full sm:hidden"><FormResult state={state} /></div>
      <div className="hidden sm:block"><FormResult state={state} /></div>
    </form>
  )
}
