'use server'

import { revalidatePath } from 'next/cache'
import { and, eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { courses, enrollments, users } from '@/lib/db/schema'
import { getCurrentUser, assertUser } from '@/lib/auth/session'
import { startCheckout } from '@/lib/services/orders'
import { runAction, type ActionResult } from '@/lib/services/errors'
import { rateLimit } from '@/lib/rate-limit'
import { ServiceError } from '@/lib/services/errors'

export type CartCourse = { id: string; slug: string; title: string; instructorName: string; thumbnailUrl: string | null; priceAmount: number; currency: string; owned: boolean }

/** Resolves cart ids to live course data and prices. Unknown or unpublished ids are dropped. */
export async function getCartCourses(ids: unknown): Promise<CartCourse[]> {
  const parsed = z.array(z.uuid()).max(20).safeParse(ids)
  if (!parsed.success || parsed.data.length === 0) return []
  const rows = await db
    .select({ id: courses.id, slug: courses.slug, title: courses.title, instructorId: courses.instructorId, instructorName: users.fullName, thumbnailUrl: courses.thumbnailUrl, priceAmount: courses.priceAmount, currency: courses.currency })
    .from(courses)
    .innerJoin(users, eq(users.id, courses.instructorId))
    .where(and(inArray(courses.id, parsed.data), eq(courses.status, 'published')))
  const user = await getCurrentUser()
  const owned = new Set<string>()
  if (user) {
    const mine = await db.select({ courseId: enrollments.courseId }).from(enrollments).where(and(eq(enrollments.userId, user.id), inArray(enrollments.courseId, parsed.data)))
    mine.forEach((m) => owned.add(m.courseId))
    rows.filter((r) => r.instructorId === user.id).forEach((r) => owned.add(r.id))
  }
  return rows.map((r) => ({ id: r.id, slug: r.slug, title: r.title, instructorName: r.instructorName, thumbnailUrl: r.thumbnailUrl, priceAmount: r.priceAmount, currency: r.currency, owned: owned.has(r.id) }))
}

/** Starts checkout. Returns a Paystack URL to redirect to, or confirms free enrolment. */
export async function checkoutAction(courseIds: string[]): Promise<ActionResult<{ url?: string; enrolled?: string[] }>> {
  return runAction<{ url?: string; enrolled?: string[] }>(async () => {
    const user = await assertUser()
    if (!(await rateLimit(`checkout:${user.id}`, 20, 3600))) throw new ServiceError('Too many checkout attempts. Please wait a little and try again.')
    const result = await startCheckout(user.id, courseIds)
    revalidatePath('/dashboard')
    return result.kind === 'redirect' ? { ok: true, data: { url: result.url } } : { ok: true, data: { enrolled: result.courseIds } }
  })
}
