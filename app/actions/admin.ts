'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { assertUser, AuthError } from '@/lib/auth/session'
import { runAction, ServiceError, type ActionResult } from '@/lib/services/errors'
import { adminUnpublish, decideCourse } from '@/lib/services/courses'
import { adminReviewKyc, adminUpdatePayout } from '@/lib/services/payouts'
import { markContactHandled, setUserRole } from '@/lib/services/admin'
import { adminRecheckOrder } from '@/lib/services/orders'

/** assertUser lets admins pass any role list, so check the role explicitly as well. */
async function assertAdmin() {
  const user = await assertUser(['admin'])
  if (user.role !== 'admin') throw new AuthError('You do not have permission to do that.')
  return user
}

function id(form: FormData, key = 'id') {
  const value = String(form.get(key) ?? '')
  if (!z.uuid().safeParse(value).success) throw new ServiceError('Invalid request.')
  return value
}

export async function approveCourseAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const admin = await assertAdmin()
    const courseId = id(form)
    await decideCourse(admin.id, courseId, 'approve')
    revalidatePath('/admin', 'layout')
    revalidatePath('/courses')
    return { ok: true, message: 'Approved — the course is now live in the catalog.' }
  })
}

export async function rejectCourseAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const admin = await assertAdmin()
    const courseId = id(form)
    await decideCourse(admin.id, courseId, 'reject', String(form.get('reason') ?? ''))
    revalidatePath('/admin', 'layout')
    return { ok: true, message: 'Changes requested. The tutor has been notified.' }
  })
}

export async function unpublishCourseAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const admin = await assertAdmin()
    const reason = String(form.get('reason') ?? '').trim()
    if (reason.length < 5) throw new ServiceError('Give the tutor a reason (at least 5 characters).', 'invalid', { reason: ['Required'] })
    await adminUnpublish(admin.id, id(form), reason.slice(0, 2000))
    revalidatePath('/admin', 'layout')
    revalidatePath('/courses')
    return { ok: true, message: 'Course unpublished.' }
  })
}

export async function setRoleAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const admin = await assertAdmin()
    await setUserRole(admin.id, id(form), form.get('role'))
    revalidatePath('/admin/users')
    return { ok: true, message: 'Role updated.' }
  })
}

export async function reviewKycAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const admin = await assertAdmin()
    const approve = form.get('decision') === 'approve'
    const note = String(form.get('note') ?? '').trim()
    if (!approve && note.length < 5) throw new ServiceError('Tell the tutor why verification failed.', 'invalid', { note: ['Required'] })
    await adminReviewKyc(admin.id, id(form), approve, note.slice(0, 1000) || undefined)
    revalidatePath('/admin', 'layout')
    return { ok: true, message: approve ? 'Identity verified.' : 'Verification rejected.' }
  })
}

const payoutStatus = z.enum(['processing', 'paid', 'failed', 'cancelled'])

export async function updatePayoutAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const admin = await assertAdmin()
    const status = payoutStatus.safeParse(form.get('status'))
    if (!status.success) throw new ServiceError('Invalid status.')
    const note = String(form.get('note') ?? '').trim().slice(0, 1000)
    if (status.data === 'failed' && note.length < 3) throw new ServiceError('Add a note explaining the failure.', 'invalid', { note: ['Required'] })
    await adminUpdatePayout(admin.id, id(form), status.data, note || undefined)
    revalidatePath('/admin', 'layout')
    return { ok: true, message: `Payout marked ${status.data}.` }
  })
}

export async function markHandledAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const admin = await assertAdmin()
    await markContactHandled(admin.id, id(form))
    revalidatePath('/admin', 'layout')
    return { ok: true, message: 'Marked as handled.' }
  })
}

const RECHECK_MESSAGES = {
  paid: 'Paystack confirmed the payment. The buyer now has access.',
  already_paid: 'This order is already paid.',
  pending: 'Paystack hasn’t confirmed this payment yet. Try again later.',
  failed: 'Paystack reports this payment failed or was abandoned.',
  not_found: 'Order not found.',
} as const

export async function recheckOrderAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    await assertAdmin()
    const reference = String(form.get('reference') ?? '')
    if (!/^GC-[A-Za-z0-9_-]{6,40}$/.test(reference)) throw new ServiceError('Invalid order reference.')
    const outcome = await adminRecheckOrder(reference)
    revalidatePath('/admin/orders')
    if (outcome === 'failed' || outcome === 'not_found') throw new ServiceError(RECHECK_MESSAGES[outcome])
    return { ok: true, message: RECHECK_MESSAGES[outcome] }
  })
}
