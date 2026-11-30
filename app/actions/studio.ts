'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { assertUser } from '@/lib/auth/session'
import { runAction, ServiceError, type ActionResult } from '@/lib/services/errors'
import { createDraft, deleteCourse, saveDraft, setArchived, submitForReview, withdrawFromReview } from '@/lib/services/courses'
import { requestPayout, savePayoutAccount, submitKyc } from '@/lib/services/payouts'
import { toMinor } from '@/lib/money'

export async function createCourseAction() {
  const user = await assertUser(['tutor'])
  const id = await createDraft(user.id)
  redirect(`/studio/courses/${id}/edit`)
}

export async function saveCourseAction(courseId: string, data: unknown): Promise<ActionResult<{ savedAt: string; status: string }>> {
  return runAction(async () => {
    const user = await assertUser(['tutor'])
    const updated = await saveDraft(user, courseId, data)
    revalidatePath('/studio/courses')
    return { ok: true, data: { savedAt: updated.updatedAt.toISOString(), status: updated.status } }
  })
}

export async function submitCourseAction(courseId: string): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser(['tutor'])
    await submitForReview(user, courseId)
    revalidatePath('/studio', 'layout')
    return { ok: true, message: 'Submitted for review. We’ll notify you when a reviewer has looked at it.' }
  })
}

export async function withdrawCourseAction(courseId: string): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser(['tutor'])
    await withdrawFromReview(user, courseId)
    revalidatePath('/studio', 'layout')
    return { ok: true, message: 'Withdrawn from review. You can edit the course again.' }
  })
}

export async function archiveCourseAction(courseId: string, archived: boolean): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser(['tutor'])
    await setArchived(user, courseId, archived)
    revalidatePath('/studio', 'layout')
    revalidatePath('/courses')
    return { ok: true, message: archived ? 'Course unpublished. Enrolled students keep access.' : 'Course restored to draft. Submit it for review to publish again.' }
  })
}

export async function deleteCourseAction(courseId: string): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser(['tutor'])
    await deleteCourse(user, courseId)
    revalidatePath('/studio', 'layout')
    return { ok: true, message: 'Course deleted.' }
  })
}

export async function submitKycAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser(['tutor'])
    await submitKyc(user.id, { legalName: form.get('legalName'), idType: form.get('idType'), idNumber: form.get('idNumber') })
    revalidatePath('/studio', 'layout')
    return { ok: true, message: 'Thanks — a Grove admin will review your details, usually within two working days.' }
  })
}

export async function savePayoutAccountAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser(['tutor'])
    const method = String(form.get('method') ?? '')
    const input =
      method === 'bank'
        ? { method, bankCode: form.get('bankCode'), bankName: form.get('bankName'), accountNumber: form.get('accountNumber') }
        : method === 'paypal'
          ? { method, paypalEmail: form.get('paypalEmail') }
          : { method, walletAddress: form.get('walletAddress'), walletNetwork: form.get('walletNetwork') }
    const details = await savePayoutAccount(user.id, input)
    revalidatePath('/studio', 'layout')
    return { ok: true, message: details.accountName ? `Saved. Payouts will go to ${details.accountName}.` : 'Payout account saved.' }
  })
}

export async function requestPayoutAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser(['tutor'])
    const naira = Number(String(form.get('amount') ?? '').replace(/[,\s₦]/g, ''))
    if (!Number.isFinite(naira) || naira <= 0) throw new ServiceError('Enter an amount in naira.')
    await requestPayout(user.id, toMinor(naira))
    revalidatePath('/studio', 'layout')
    return { ok: true, message: 'Payout requested. You’ll get a notification when it’s sent.' }
  })
}
