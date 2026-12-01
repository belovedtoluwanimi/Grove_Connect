'use server'

import { revalidatePath } from 'next/cache'
import { assertUser } from '@/lib/auth/session'
import { runAction, type ActionResult } from '@/lib/services/errors'
import { createCoupon, setCouponActive } from '@/lib/services/coupons'
import { answerQuestion, giveFeedback, postAnnouncement } from '@/lib/services/discussions'

export async function createCouponAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser(['tutor'])
    const coupon = await createCoupon(user, {
      code: form.get('code') ?? '',
      courseId: form.get('courseId') ?? '',
      percentOff: form.get('percentOff') ?? '',
      maxRedemptions: form.get('maxRedemptions') ?? '',
      expiresAt: form.get('expiresAt') ?? '',
      notifyWishlist: form.get('notifyWishlist') === 'on',
      autoApply: form.get('autoApply') === 'on',
    })
    revalidatePath('/studio/coupons')
    return { ok: true, message: `Coupon ${coupon.code} is live — ${coupon.percentOff}% off.` }
  })
}

export async function setCouponActiveAction(couponId: string, active: boolean): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser(['tutor'])
    await setCouponActive(user, couponId, active)
    revalidatePath('/studio/coupons')
    return { ok: true, message: active ? 'Coupon re-activated.' : 'Coupon switched off.' }
  })
}

export async function answerQuestionAction(questionId: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser()
    await answerQuestion(user, questionId, form.get('body'))
    revalidatePath('/studio/questions')
    return { ok: true, message: 'Answer posted. The learner has been notified.' }
  })
}

export async function postAnnouncementAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser(['tutor'])
    const count = await postAnnouncement(user, { courseId: form.get('courseId'), title: form.get('title'), body: form.get('body'), sendEmail: form.get('sendEmail') === 'on' })
    revalidatePath('/studio/announcements')
    return { ok: true, message: `Announcement sent to ${count} learner${count === 1 ? '' : 's'}.` }
  })
}

export async function giveFeedbackAction(submissionId: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser(['tutor'])
    await giveFeedback(user, submissionId, form.get('feedback'))
    revalidatePath('/studio/assignments')
    return { ok: true, message: 'Feedback sent.' }
  })
}
