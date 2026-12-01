'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { and, eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { courses, users } from '@/lib/db/schema'
import { getCurrentUser, assertUser } from '@/lib/auth/session'
import { redeemGift, startCheckout } from '@/lib/services/orders'
import { enrollWithPlan, ownedCourseIds } from '@/lib/services/subscriptions'
import { normalizeCode, priceCourses } from '@/lib/services/coupons'
import { toggleWishlist } from '@/lib/services/wishlist'
import { REFERRAL_COOKIE } from '@/lib/services/affiliates'
import { runAction, type ActionResult } from '@/lib/services/errors'
import { rateLimit } from '@/lib/rate-limit'
import { ServiceError } from '@/lib/services/errors'

export type CartCourse = {
  id: string
  slug: string
  title: string
  instructorName: string
  thumbnailUrl: string | null
  /** Price after the best applicable coupon or sale. */
  priceAmount: number
  listAmount: number
  percentOff: number
  couponCode: string | null
  currency: string
  owned: boolean
}

const codesSchema = z.array(z.string().max(60)).max(5).catch([])

/** Resolves cart ids to live course data and prices (including coupons). Unknown or unpublished ids are dropped. */
export async function getCartCourses(ids: unknown, rawCodes: unknown = []): Promise<CartCourse[]> {
  const parsed = z.array(z.uuid()).max(20).safeParse(ids)
  if (!parsed.success || parsed.data.length === 0) return []
  const codes = codesSchema.parse(rawCodes)
  const rows = await db
    .select({ id: courses.id, slug: courses.slug, title: courses.title, instructorId: courses.instructorId, instructorName: users.fullName, thumbnailUrl: courses.thumbnailUrl, priceAmount: courses.priceAmount, currency: courses.currency })
    .from(courses)
    .innerJoin(users, eq(users.id, courses.instructorId))
    .where(and(inArray(courses.id, parsed.data), eq(courses.status, 'published')))
  const user = await getCurrentUser()
  const owned = new Set<string>()
  if (user) {
    ;(await ownedCourseIds(user.id, parsed.data)).forEach((id) => owned.add(id))
    rows.filter((r) => r.instructorId === user.id).forEach((r) => owned.add(r.id))
  }
  const prices = new Map((await priceCourses(rows, codes)).map((p) => [p.courseId, p]))
  return rows.map((r) => {
    const p = prices.get(r.id)!
    return { id: r.id, slug: r.slug, title: r.title, instructorName: r.instructorName, thumbnailUrl: r.thumbnailUrl, priceAmount: p.amount, listAmount: p.listAmount, percentOff: p.percentOff, couponCode: p.couponCode, currency: r.currency, owned: owned.has(r.id) }
  })
}

/** Checks a coupon code against the given courses. Tells the shopper whether it applies to any of them. */
export async function checkCouponAction(courseIds: string[], code: string): Promise<ActionResult<{ code: string; applied: boolean }>> {
  return runAction(async () => {
    const user = await getCurrentUser()
    if (!(await rateLimit(`coupon:${user?.id ?? 'anon'}`, 30, 600))) throw new ServiceError('Too many attempts. Please wait a few minutes.')
    const clean = normalizeCode(code)
    if (clean.length < 4) throw new ServiceError('Enter a valid coupon code.')
    const ids = z.array(z.uuid()).max(20).catch([]).parse(courseIds)
    if (ids.length === 0) throw new ServiceError('Add a course first.')
    const rows = await db.select({ id: courses.id, priceAmount: courses.priceAmount }).from(courses).where(and(inArray(courses.id, ids), eq(courses.status, 'published')))
    const prices = await priceCourses(rows, [clean])
    const applied = prices.some((p) => p.couponCode?.toUpperCase() === clean)
    if (!applied) throw new ServiceError('That code isn’t valid for these courses (it may have expired).')
    return { ok: true, data: { code: clean, applied } }
  })
}

type GiftInput = { email: string; name?: string; message?: string }

/** Starts checkout. Returns a Paystack URL to redirect to, or confirms free enrolment. */
export async function checkoutAction(courseIds: string[], couponCodes: string[] = [], gift: GiftInput | null = null): Promise<ActionResult<{ url?: string; enrolled?: string[] }>> {
  return runAction<{ url?: string; enrolled?: string[] }>(async () => {
    const user = await assertUser()
    if (!(await rateLimit(`checkout:${user.id}`, 20, 3600))) throw new ServiceError('Too many checkout attempts. Please wait a little and try again.')
    const referralCode = (await cookies()).get(REFERRAL_COOKIE)?.value ?? null
    const result = await startCheckout(user.id, courseIds, { couponCodes: codesSchema.parse(couponCodes), gift, referralCode })
    revalidatePath('/dashboard')
    return result.kind === 'redirect' ? { ok: true, data: { url: result.url } } : { ok: true, data: { enrolled: result.courseIds } }
  })
}

export async function toggleWishlistAction(courseId: string): Promise<ActionResult<{ saved: boolean }>> {
  return runAction(async () => {
    const user = await assertUser()
    if (!(await rateLimit(`wishlist:${user.id}`, 120, 600))) throw new ServiceError('Slow down a little and try again.')
    const saved = await toggleWishlist(user.id, courseId)
    revalidatePath('/wishlist')
    return { ok: true, data: { saved } }
  })
}

export async function enrollWithPlanAction(courseId: string): Promise<ActionResult<{ slug: string }>> {
  return runAction(async () => {
    const user = await assertUser()
    const slug = await enrollWithPlan(user.id, courseId)
    revalidatePath('/dashboard')
    return { ok: true, data: { slug } }
  })
}

export async function redeemGiftAction(code: string): Promise<ActionResult<{ slug: string }>> {
  return runAction(async () => {
    const user = await assertUser()
    if (!(await rateLimit(`gift:${user.id}`, 20, 3600))) throw new ServiceError('Too many attempts. Please try again later.')
    const slug = await redeemGift(user.id, code)
    revalidatePath('/dashboard')
    return { ok: true, data: { slug } }
  })
}
