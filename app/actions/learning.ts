'use server'

import { revalidatePath } from 'next/cache'
import { assertUser } from '@/lib/auth/session'
import { saveReview, setLectureComplete } from '@/lib/services/learning'
import { runAction, type ActionResult } from '@/lib/services/errors'
import { markNotificationsRead } from '@/lib/services/notifications'

export async function setLectureCompleteAction(courseId: string, lectureId: string, complete: boolean): Promise<ActionResult<Awaited<ReturnType<typeof setLectureComplete>>>> {
  return runAction(async () => {
    const user = await assertUser()
    const data = await setLectureComplete(user.id, courseId, lectureId, complete)
    revalidatePath('/dashboard')
    return { ok: true, data }
  })
}

export async function saveReviewAction(courseId: string, slug: string, rating: number, comment: string): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser()
    await saveReview(user.id, courseId, { rating, comment })
    revalidatePath(`/courses/${slug}`)
    return { ok: true, message: 'Thanks — your review is live.' }
  })
}

export async function markNotificationsReadAction(id?: string): Promise<void> {
  const user = await assertUser()
  await markNotificationsRead(user.id, id)
  revalidatePath('/notifications')
}
