import { and, desc, eq, gt, inArray, isNull, lte, or, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db, type Executor } from '@/lib/db'
import { auditLogs, coupons, courses, users, wishlistItems, type Coupon, type Role } from '@/lib/db/schema'
import { env } from '@/lib/env'
import { sendEmail } from '@/lib/email'
import { ServiceError } from './errors'
import { notify } from './notifications'

export function normalizeCode(code: string) {
  return code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 40)
}

/** Price after a percentage discount, in whole kobo (rounded down in the buyer's favour). */
export function discountedPrice(priceMinor: number, percentOff: number) {
  if (percentOff <= 0) return priceMinor
  if (percentOff >= 100) return 0
  return Math.floor((priceMinor * (100 - percentOff)) / 100)
}

function isLive(c: Pick<Coupon, 'active' | 'startsAt' | 'expiresAt' | 'maxRedemptions' | 'redemptionCount'>, now = new Date()) {
  return c.active && c.startsAt <= now && (!c.expiresAt || c.expiresAt > now) && (c.maxRedemptions === null || c.redemptionCount < c.maxRedemptions)
}

export type AppliedPrice = { courseId: string; listAmount: number; amount: number; percentOff: number; couponId: string | null; couponCode: string | null }

/**
 * Best price for each course given the codes the buyer entered plus any running site-wide sale.
 * Codes that don't apply are ignored (the cart shows which ones matched).
 */
export async function priceCourses(items: { id: string; priceAmount: number }[], rawCodes: string[] = [], executor: Executor = db): Promise<AppliedPrice[]> {
  const codes = [...new Set(rawCodes.map(normalizeCode).filter(Boolean))].slice(0, 5)
  const now = new Date()
  const ids = items.map((i) => i.id)
  const candidates = ids.length
    ? await executor
        .select()
        .from(coupons)
        .where(
          and(
            eq(coupons.active, true),
            lte(coupons.startsAt, now),
            or(isNull(coupons.expiresAt), gt(coupons.expiresAt, now)),
            or(
              // Codes the buyer typed, for these courses or site-wide.
              codes.length ? and(inArray(sql`upper(${coupons.code})`, codes), or(isNull(coupons.courseId), inArray(coupons.courseId, ids))) : sql`false`,
              // Site-wide sales marked auto-apply need no code.
              and(isNull(coupons.courseId), eq(coupons.autoApply, true)),
            ),
          ),
        )
    : []
  const live = candidates.filter((c) => isLive(c, now))
  return items.map((item) => {
    const best = live.filter((c) => c.courseId === null || c.courseId === item.id).sort((a, b) => b.percentOff - a.percentOff)[0]
    if (!best || item.priceAmount === 0) return { courseId: item.id, listAmount: item.priceAmount, amount: item.priceAmount, percentOff: 0, couponId: null, couponCode: null }
    return { courseId: item.id, listAmount: item.priceAmount, amount: discountedPrice(item.priceAmount, best.percentOff), percentOff: best.percentOff, couponId: best.id, couponCode: best.code }
  })
}

/** Counts redemptions once a payment is confirmed. Over-use from parallel checkouts is tolerated. */
export async function recordRedemptions(executor: Executor, couponIds: (string | null)[]) {
  const counts = new Map<string, number>()
  for (const id of couponIds) if (id) counts.set(id, (counts.get(id) ?? 0) + 1)
  for (const [id, n] of counts) await executor.update(coupons).set({ redemptionCount: sql`${coupons.redemptionCount} + ${n}` }).where(eq(coupons.id, id))
}

// ---------------------------------------------------------------------------
// Managing coupons (instructors for their own courses, admins for anything)
// ---------------------------------------------------------------------------

const couponSchema = z.object({
  code: z
    .string()
    .transform(normalizeCode)
    .pipe(z.string().min(4, 'Codes need at least 4 letters or numbers').max(40)),
  courseId: z.union([z.uuid(), z.literal('all')]),
  percentOff: z.coerce.number().int().min(1, 'Discount must be 1–100%').max(100, 'Discount must be 1–100%'),
  maxRedemptions: z.union([z.literal('').transform(() => null), z.coerce.number().int().min(1).max(1_000_000)]).nullable().default(null),
  expiresAt: z.union([z.literal('').transform(() => null), z.coerce.date()]).nullable().default(null),
  notifyWishlist: z.coerce.boolean().default(false),
  autoApply: z.coerce.boolean().default(false),
})

export async function createCoupon(user: { id: string; role: Role }, input: unknown) {
  const parsed = couponSchema.safeParse(input)
  if (!parsed.success) throw new ServiceError(parsed.error.issues[0].message, 'invalid')
  const data = parsed.data
  if (data.expiresAt && data.expiresAt <= new Date()) throw new ServiceError('The expiry date must be in the future.')
  let courseId: string | null = null
  let courseTitle = 'every course'
  if (data.courseId === 'all') {
    if (user.role !== 'admin') throw new ServiceError('Only admins can run site-wide sales.', 'forbidden')
  } else {
    const [course] = await db.select({ id: courses.id, instructorId: courses.instructorId, title: courses.title, slug: courses.slug, priceAmount: courses.priceAmount }).from(courses).where(eq(courses.id, data.courseId))
    if (!course || (course.instructorId !== user.id && user.role !== 'admin')) throw new ServiceError('Course not found.', 'not_found')
    if (course.priceAmount === 0) throw new ServiceError('This course is already free.')
    courseId = course.id
    courseTitle = `“${course.title}”`
  }
  const code = data.code
  const [created] = await db
    .insert(coupons)
    .values({ code, courseId, createdBy: user.id, percentOff: data.percentOff, maxRedemptions: data.maxRedemptions, expiresAt: data.expiresAt, autoApply: courseId === null && data.autoApply })
    .onConflictDoNothing()
    .returning()
  if (!created) throw new ServiceError('That code is already in use. Try another.')
  await db.insert(auditLogs).values({ actorId: user.id, action: 'coupon.create', targetType: 'coupon', targetId: created.id, metadata: { code, courseId, percentOff: data.percentOff } })
  if (data.notifyWishlist) await notifyWishlisters(created, courseTitle)
  return created
}

/** Tells people who saved the course(s) that there's a discount. Respects email preferences. */
async function notifyWishlisters(coupon: Coupon, courseTitle: string) {
  const rows = await db
    .select({ userId: users.id, email: users.email, prefs: users.preferences, slug: courses.slug, title: courses.title })
    .from(wishlistItems)
    .innerJoin(users, eq(users.id, wishlistItems.userId))
    .innerJoin(courses, eq(courses.id, wishlistItems.courseId))
    .where(and(eq(courses.status, 'published'), coupon.courseId ? eq(wishlistItems.courseId, coupon.courseId) : sql`true`))
    .limit(5000)
  // One message per person, even if several saved courses are on sale.
  const byUser = new Map<string, (typeof rows)[number]>()
  for (const r of rows) if (!byUser.has(r.userId)) byUser.set(r.userId, r)
  const url = (slug: string) => `${env.appUrl}/courses/${slug}?couponCode=${encodeURIComponent(coupon.code)}`
  await notify(
    [...byUser.values()].map((r) => ({
      userId: r.userId,
      title: `${coupon.percentOff}% off ${coupon.courseId ? r.title : 'courses on your wishlist'}`,
      message: `A course you saved is on sale. Use code ${coupon.code}.`,
      link: `/courses/${r.slug}?couponCode=${encodeURIComponent(coupon.code)}`,
    })),
  )
  for (const r of byUser.values()) {
    if (r.prefs?.emailCourseUpdates === false) continue
    await sendEmail({
      to: r.email,
      subject: `${coupon.percentOff}% off a course on your wishlist`,
      title: `${courseTitle === 'every course' ? 'Your wishlist' : courseTitle} is on sale`,
      paragraphs: [`Good news — ${coupon.courseId ? `“${r.title}”` : 'courses you saved'} ${coupon.courseId ? 'is' : 'are'} ${coupon.percentOff}% off with code ${coupon.code}${coupon.expiresAt ? ` until ${coupon.expiresAt.toLocaleDateString('en-NG', { day: 'numeric', month: 'long' })}` : ''}.`],
      action: { label: 'See the deal', url: url(r.slug) },
    })
  }
}

export async function listCoupons(user: { id: string; role: Role }) {
  return db
    .select({ coupon: coupons, courseTitle: courses.title, courseSlug: courses.slug })
    .from(coupons)
    .leftJoin(courses, eq(courses.id, coupons.courseId))
    .where(user.role === 'admin' ? sql`true` : eq(courses.instructorId, user.id))
    .orderBy(desc(coupons.createdAt))
    .limit(200)
}

export async function setCouponActive(user: { id: string; role: Role }, couponId: string, active: boolean) {
  if (!z.uuid().safeParse(couponId).success) throw new ServiceError('Coupon not found.')
  const [row] = await db.select({ coupon: coupons, instructorId: courses.instructorId }).from(coupons).leftJoin(courses, eq(courses.id, coupons.courseId)).where(eq(coupons.id, couponId))
  if (!row || (user.role !== 'admin' && row.instructorId !== user.id)) throw new ServiceError('Coupon not found.', 'not_found')
  await db.update(coupons).set({ active }).where(eq(coupons.id, couponId))
}

/** The best live discount on one course, for showing on its page. */
export async function coursePriceFor(course: { id: string; priceAmount: number }, code?: string | null) {
  const [price] = await priceCourses([course], code ? [code] : [])
  return price
}
