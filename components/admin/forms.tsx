'use client'

import { useActionState, useState, type ReactNode } from 'react'
import { useFormStatus } from 'react-dom'
import { usePathname } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { buttonClass, type ButtonVariant } from '@/components/ui/button'
import { FormResult } from '@/components/ui/form-bits'
import { TextAreaField, SelectField } from '@/components/ui/field'
import { SubNav } from '@/components/app/page-header'
import type { ActionResult } from '@/lib/services/errors'
import { approveCourseAction, markHandledAction, recheckOrderAction, rejectCourseAction, reviewKycAction, setRoleAction, unpublishCourseAction, updatePayoutAction } from '@/app/actions/admin'

type Action = (prev: ActionResult | null, form: FormData) => Promise<ActionResult>

export function AdminNav({ counts }: { counts: { review: number; payouts: number; kyc: number; inbox: number } }) {
  const pathname = usePathname()
  const items = [
    { href: '/admin', label: 'Overview' },
    { href: '/admin/review', label: 'Review', count: counts.review },
    { href: '/admin/users', label: 'Users', count: counts.kyc },
    { href: '/admin/payouts', label: 'Payouts', count: counts.payouts },
    { href: '/admin/orders', label: 'Orders' },
    { href: '/admin/subscriptions', label: 'Grove Plus' },
    { href: '/studio/coupons', label: 'Coupons & sales' },
    { href: '/admin/inbox', label: 'Inbox', count: counts.inbox },
  ]
  const current = items.filter((i) => i.href === '/admin' ? pathname === '/admin' : pathname.startsWith(i.href)).at(-1)?.href ?? '/admin'
  return <SubNav items={items} current={current} label="Admin sections" />
}

function Pending({ children, variant = 'primary', className, disabled }: { children: ReactNode; variant?: ButtonVariant; className?: string; disabled?: boolean }) {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending || disabled} className={buttonClass(variant, 'sm', className)}>
      {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
      {children}
    </button>
  )
}

/** Two-step submit: first click arms, second click submits. */
function ConfirmSubmit({ label, confirmLabel, variant = 'danger' }: { label: string; confirmLabel?: string; variant?: ButtonVariant }) {
  const [armed, setArmed] = useState(false)
  const { pending } = useFormStatus()
  if (!armed)
    return (
      <button type="button" onClick={() => setArmed(true)} className={buttonClass('outline', 'sm')}>
        {label}
      </button>
    )
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="submit" disabled={pending} className={buttonClass(variant, 'sm')}>
        {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
        {confirmLabel ?? `Confirm ${label.toLowerCase()}`}
      </button>
      <button type="button" onClick={() => setArmed(false)} className={buttonClass('ghost', 'sm')}>
        Cancel
      </button>
    </span>
  )
}

function useAction(action: Action) {
  return useActionState<ActionResult | null, FormData>(action, null)
}

export function CourseDecision({ courseId }: { courseId: string }) {
  const [approveState, approve] = useAction(approveCourseAction)
  const [rejectState, reject] = useAction(rejectCourseAction)
  const done = approveState?.ok || rejectState?.ok
  return (
    <div className="space-y-6">
      <FormResult state={approveState} />
      <FormResult state={rejectState} />
      {!done && (
        <>
          <form action={approve} className="space-y-3">
            <input type="hidden" name="id" value={courseId} />
            <p className="text-sm text-mute">Approving publishes the course to the catalog immediately and notifies the tutor.</p>
            <ConfirmSubmit label="Approve & publish" confirmLabel="Yes, publish it" variant="primary" />
          </form>
          <form action={reject} className="space-y-3 border-t hairline pt-6">
            <input type="hidden" name="id" value={courseId} />
            <TextAreaField name="reason" label="Request changes" hint="The tutor sees this message. Be specific about what to fix." required minLength={5} maxLength={2000} error={rejectState && !rejectState.ok ? rejectState.fieldErrors?.reason : undefined} />
            <Pending variant="outline">Send back to tutor</Pending>
          </form>
        </>
      )}
    </div>
  )
}

export function UnpublishForm({ courseId }: { courseId: string }) {
  const [state, action] = useAction(unpublishCourseAction)
  const [open, setOpen] = useState(false)
  if (state?.ok) return <FormResult state={state} />
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className={buttonClass('outline', 'sm')}>
        Unpublish
      </button>
    )
  return (
    <form action={action} className="w-full space-y-3">
      <input type="hidden" name="id" value={courseId} />
      <TextAreaField name="reason" label="Reason (sent to the tutor)" required minLength={5} maxLength={2000} className="[&_textarea]:min-h-20" />
      <FormResult state={state} />
      <div className="flex flex-wrap gap-2">
        <ConfirmSubmit label="Unpublish course" />
        <button type="button" onClick={() => setOpen(false)} className={buttonClass('ghost', 'sm')}>
          Close
        </button>
      </div>
    </form>
  )
}

export function RoleForm({ userId, role, disabled }: { userId: string; role: string; disabled?: boolean }) {
  const [state, action] = useAction(setRoleAction)
  if (disabled) return <span className="text-xs text-mute">Your account</span>
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="id" value={userId} />
      <SelectField name="role" label={<span className="sr-only">Role</span>} defaultValue={role} className="w-32 [&_select]:h-9 [&_select]:text-sm">
        <option value="student">Student</option>
        <option value="tutor">Tutor</option>
        <option value="admin">Admin</option>
      </SelectField>
      <ConfirmSubmit label="Save" confirmLabel="Confirm role" variant="primary" />
      {state && <div className="w-full"><FormResult state={state} /></div>}
    </form>
  )
}

export function KycDecision({ submissionId }: { submissionId: string }) {
  const [state, action] = useAction(reviewKycAction)
  if (state?.ok) return <FormResult state={state} />
  return (
    <div className="space-y-3">
      <form action={action}>
        <input type="hidden" name="id" value={submissionId} />
        <input type="hidden" name="decision" value="approve" />
        <ConfirmSubmit label="Approve" confirmLabel="Confirm verified" variant="primary" />
      </form>
      <form action={action} className="space-y-2">
        <input type="hidden" name="id" value={submissionId} />
        <input type="hidden" name="decision" value="reject" />
        <TextAreaField name="note" label="Rejection note" hint="Shown to the tutor." required minLength={5} maxLength={1000} className="[&_textarea]:min-h-16" />
        <Pending variant="outline">Reject</Pending>
      </form>
      <FormResult state={state} />
    </div>
  )
}

export function PayoutActions({ payoutId, status }: { payoutId: string; status: string }) {
  const [state, action] = useAction(updatePayoutAction)
  const [failing, setFailing] = useState(false)
  if (state?.ok) return <FormResult state={state} />
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {status === 'pending' && (
          <form action={action}>
            <input type="hidden" name="id" value={payoutId} />
            <input type="hidden" name="status" value="processing" />
            <Pending variant="outline">Mark processing</Pending>
          </form>
        )}
        <form action={action}>
          <input type="hidden" name="id" value={payoutId} />
          <input type="hidden" name="status" value="paid" />
          <ConfirmSubmit label="Mark paid" confirmLabel="Confirm money sent" variant="primary" />
        </form>
        {status === 'pending' && (
          <form action={action}>
            <input type="hidden" name="id" value={payoutId} />
            <input type="hidden" name="status" value="cancelled" />
            <ConfirmSubmit label="Cancel" confirmLabel="Confirm cancel" />
          </form>
        )}
        {!failing && (
          <button type="button" onClick={() => setFailing(true)} className={buttonClass('ghost', 'sm')}>
            Mark failed…
          </button>
        )}
      </div>
      {failing && (
        <form action={action} className="space-y-2">
          <input type="hidden" name="id" value={payoutId} />
          <input type="hidden" name="status" value="failed" />
          <TextAreaField name="note" label="What went wrong?" hint="Shown to the tutor. The amount returns to their balance." required minLength={3} maxLength={1000} className="[&_textarea]:min-h-16" />
          <div className="flex gap-2">
            <ConfirmSubmit label="Mark failed" />
            <button type="button" onClick={() => setFailing(false)} className={buttonClass('ghost', 'sm')}>
              Close
            </button>
          </div>
        </form>
      )}
      <FormResult state={state} />
    </div>
  )
}

export function HandledButton({ messageId }: { messageId: string }) {
  const [state, action] = useAction(markHandledAction)
  if (state?.ok) return <span className="text-xs text-grove-300">Handled</span>
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="id" value={messageId} />
      <Pending variant="outline">Mark handled</Pending>
      <FormResult state={state} />
    </form>
  )
}

export function RecheckOrderButton({ reference }: { reference: string }) {
  const [state, action] = useAction(recheckOrderAction)
  return (
    <form action={action} className="mt-2 space-y-2">
      <input type="hidden" name="reference" value={reference} />
      {!state?.ok && <Pending variant="outline">Check with Paystack</Pending>}
      <FormResult state={state} />
    </form>
  )
}
