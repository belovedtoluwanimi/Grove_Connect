import { afterEach, describe, expect, it, vi } from 'vitest'
import { and, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { affiliateCommissions, coupons, courses, enrollments, gifts, lectureProgress, orderItems, orders, subscriptionEarnings } from '@/lib/db/schema'
import { confirmPayment, markRefunded, redeemGift, startCheckout, startSubscriptionCheckout } from '@/lib/services/orders'
import { createCoupon, discountedPrice, priceCourses } from '@/lib/services/coupons'
import { getOrCreateReferralCode, commissionFor } from '@/lib/services/affiliates'
import { getEarnings } from '@/lib/services/payouts'
import {
  acceptInvite,
  createOrganization,
  distributeSubscriptionPool,
  enrollWithPlan,
  getActivePlan,
  getEntitledEnrollment,
  inviteMembers,
  listMyTeamInvites,
  splitPool,
} from '@/lib/services/subscriptions'
import type { PaystackTransaction } from '@/lib/services/paystack'
import { makeCourse, makeUser } from './factories'

function mockPaystack() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(String(init.body)) : {}
      return new Response(JSON.stringify({ status: true, data: { authorization_url: 'https://checkout.paystack.com/abc', access_code: 'abc', reference: body.reference } }), { status: 200 })
    }),
  )
}

const success = (reference: string, amount: number) => async (): Promise<PaystackTransaction> => ({ id: 7, status: 'success', reference, amount, currency: 'NGN', paid_at: new Date().toISOString() }) as PaystackTransaction

async function payLatestOrder(userId: string) {
  const [order] = await db.select().from(orders).where(eq(orders.userId, userId)).orderBy(orders.createdAt)
  expect(await confirmPayment(order.reference, success(order.reference, order.totalAmount))).toBe('paid')
  return order
}

afterEach(() => vi.unstubAllGlobals())

describe('coupons', () => {
  it('rounds discounts down in the buyer’s favour', () => {
    expect(discountedPrice(1_000_000, 25)).toBe(750_000)
    expect(discountedPrice(999_999, 33)).toBe(669_999)
    expect(discountedPrice(500_000, 100)).toBe(0)
  })

  it('applies a course coupon at checkout, splits the discounted price and counts the redemption', async () => {
    const tutor = await makeUser('tutor')
    const buyer = await makeUser()
    const course = await makeCourse(tutor.id, { priceAmount: 1_000_000 })
    const coupon = await createCoupon(tutor, { code: 'launch-50', courseId: course.id, percentOff: 50 })
    expect(coupon.code).toBe('LAUNCH-50')
    mockPaystack()
    await startCheckout(buyer.id, [course.id], { couponCodes: ['launch-50'] })
    const order = await payLatestOrder(buyer.id)
    expect(order).toMatchObject({ totalAmount: 500_000, platformFeeAmount: 100_000, instructorAmount: 400_000 })
    const [item] = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id))
    expect(item).toMatchObject({ unitAmount: 500_000, listAmount: 1_000_000, couponId: coupon.id })
    const [after] = await db.select().from(coupons).where(eq(coupons.id, coupon.id))
    expect(after.redemptionCount).toBe(1)
  })

  it('ignores codes for other courses, expired codes and exhausted codes', async () => {
    const tutor = await makeUser('tutor')
    const a = await makeCourse(tutor.id)
    const b = await makeCourse(tutor.id)
    await createCoupon(tutor, { code: 'ONLYA', courseId: a.id, percentOff: 40 })
    const capped = await createCoupon(tutor, { code: 'ONCE', courseId: b.id, percentOff: 90, maxRedemptions: 1 })
    await db.update(coupons).set({ redemptionCount: 1 }).where(eq(coupons.id, capped.id))
    const prices = await priceCourses([{ id: b.id, priceAmount: 1_000_000 }], ['ONLYA', 'ONCE'])
    expect(prices[0]).toMatchObject({ amount: 1_000_000, couponId: null })
  })

  it('only lets admins run site-wide sales, which then apply automatically', async () => {
    const tutor = await makeUser('tutor')
    const admin = await makeUser('admin')
    const course = await makeCourse(tutor.id)
    await expect(createCoupon(tutor, { code: 'EVERYTHING', courseId: 'all', percentOff: 20 })).rejects.toThrow(/admins/)
    await createCoupon(admin, { code: 'BLACKFRIDAY', courseId: 'all', percentOff: 30, autoApply: 'on' })
    const [price] = await priceCourses([{ id: course.id, priceAmount: 1_000_000 }])
    expect(price).toMatchObject({ amount: 700_000, percentOff: 30 })
  })

  it('stops instructors creating coupons for someone else’s course', async () => {
    const tutor = await makeUser('tutor')
    const other = await makeUser('tutor')
    const course = await makeCourse(other.id)
    await expect(createCoupon(tutor, { code: 'STEAL', courseId: course.id, percentOff: 100 })).rejects.toThrow(/not found/)
  })

  it('enrols directly when a 100% coupon makes the course free', async () => {
    const tutor = await makeUser('tutor')
    const buyer = await makeUser()
    const course = await makeCourse(tutor.id)
    await createCoupon(tutor, { code: 'FREEBIE', courseId: course.id, percentOff: 100 })
    expect(await startCheckout(buyer.id, [course.id], { couponCodes: ['FREEBIE'] })).toEqual({ kind: 'enrolled', courseIds: [course.id] })
  })
})

describe('gifts', () => {
  it('sends the course to the recipient instead of enrolling the buyer, and the recipient can redeem it once', async () => {
    const tutor = await makeUser('tutor')
    const buyer = await makeUser()
    const friend = await makeUser()
    const course = await makeCourse(tutor.id)
    mockPaystack()
    await startCheckout(buyer.id, [course.id], { gift: { email: friend.email, name: 'Ada', message: 'Enjoy!' } })
    vi.unstubAllGlobals()
    const order = await payLatestOrder(buyer.id)
    expect(await db.select().from(enrollments).where(eq(enrollments.userId, buyer.id))).toHaveLength(0)
    const [gift] = await db.select().from(gifts).where(eq(gifts.orderId, order.id))
    expect(gift.recipientEmail).toBe(friend.email.toLowerCase())
    await redeemGift(friend.id, gift.code)
    expect(await getEntitledEnrollment(friend.id, course.id)).toMatchObject({ source: 'gift', orderId: order.id })
    const stranger = await makeUser()
    await expect(redeemGift(stranger.id, gift.code)).rejects.toThrow(/already been redeemed/)
  })

  it('refunding a gift removes the recipient’s access', async () => {
    const tutor = await makeUser('tutor')
    const buyer = await makeUser()
    const friend = await makeUser()
    const course = await makeCourse(tutor.id)
    mockPaystack()
    await startCheckout(buyer.id, [course.id], { gift: { email: friend.email } })
    vi.unstubAllGlobals()
    const order = await payLatestOrder(buyer.id)
    const [gift] = await db.select().from(gifts).where(eq(gifts.orderId, order.id))
    await redeemGift(friend.id, gift.code)
    await markRefunded(order.reference)
    expect(await getEntitledEnrollment(friend.id, course.id)).toBeNull()
  })

  it('refuses gifting to yourself and gifting free courses', async () => {
    const tutor = await makeUser('tutor')
    const buyer = await makeUser()
    const paid = await makeCourse(tutor.id)
    const free = await makeCourse(tutor.id, { priceAmount: 0 })
    await expect(startCheckout(buyer.id, [paid.id], { gift: { email: buyer.email } })).rejects.toThrow(/your own email/)
    await expect(startCheckout(buyer.id, [free.id], { gift: { email: 'friend@example.com' } })).rejects.toThrow(/Free courses/)
  })
})

describe('affiliates', () => {
  it('pays commission out of the platform fee, never more than it', () => {
    expect(commissionFor({ totalAmount: 1_000_000, platformFeeAmount: 200_000 }, 1000)).toBe(100_000)
    expect(commissionFor({ totalAmount: 1_000_000, platformFeeAmount: 50_000 }, 1000)).toBe(50_000)
  })

  it('credits the referrer when a referred sale is paid, and takes it back on refund', async () => {
    const tutor = await makeUser('tutor')
    const affiliate = await makeUser()
    const buyer = await makeUser()
    const course = await makeCourse(tutor.id, { priceAmount: 1_000_000 })
    const code = await getOrCreateReferralCode(affiliate.id)
    expect(await getOrCreateReferralCode(affiliate.id)).toBe(code)
    mockPaystack()
    await startCheckout(buyer.id, [course.id], { referralCode: code })
    vi.unstubAllGlobals()
    const order = await payLatestOrder(buyer.id)
    const [commission] = await db.select().from(affiliateCommissions).where(eq(affiliateCommissions.orderId, order.id))
    expect(commission).toMatchObject({ affiliateId: affiliate.id, amount: 100_000 })
    expect((await getEarnings(affiliate.id)).available).toBe(100_000)
    // The instructor's share is untouched by the commission.
    expect((await getEarnings(tutor.id)).available).toBe(800_000)
    await markRefunded(order.reference)
    expect((await getEarnings(affiliate.id)).available).toBe(0)
  })

  it('ignores self-referrals', async () => {
    const tutor = await makeUser('tutor')
    const buyer = await makeUser()
    const course = await makeCourse(tutor.id)
    const code = await getOrCreateReferralCode(buyer.id)
    mockPaystack()
    await startCheckout(buyer.id, [course.id], { referralCode: code })
    const [order] = await db.select().from(orders).where(eq(orders.userId, buyer.id))
    expect(order.affiliateId).toBeNull()
  })
})

describe('Grove Plus', () => {
  it('gives access to opted-in courses only while the plan is active, then hands back on refund', async () => {
    const tutor = await makeUser('tutor')
    const learner = await makeUser()
    const plusCourse = await makeCourse(tutor.id, { inSubscription: true })
    const otherCourse = await makeCourse(tutor.id)
    await expect(enrollWithPlan(learner.id, plusCourse.id)).rejects.toThrow(/subscription/)
    mockPaystack()
    await startSubscriptionCheckout(learner.id, { plan: 'monthly' })
    vi.unstubAllGlobals()
    const order = await payLatestOrder(learner.id)
    expect(await getActivePlan(learner.id)).toMatchObject({ plan: 'monthly', source: 'personal' })
    await enrollWithPlan(learner.id, plusCourse.id)
    await expect(enrollWithPlan(learner.id, otherCourse.id)).rejects.toThrow(/isn’t included/)
    expect(await getEntitledEnrollment(learner.id, plusCourse.id)).toMatchObject({ source: 'subscription' })
    // Instructor leaves Plus: borrowed access stops.
    await db.update(courses).set({ inSubscription: false }).where(eq(courses.id, plusCourse.id))
    expect(await getEntitledEnrollment(learner.id, plusCourse.id)).toBeNull()
    await db.update(courses).set({ inSubscription: true }).where(eq(courses.id, plusCourse.id))
    await markRefunded(order.reference)
    expect(await getActivePlan(learner.id)).toBeNull()
    expect(await getEntitledEnrollment(learner.id, plusCourse.id)).toBeNull()
  })

  it('lets a subscriber buy a course they were borrowing, turning it into permanent access', async () => {
    const tutor = await makeUser('tutor')
    const learner = await makeUser()
    const course = await makeCourse(tutor.id, { inSubscription: true })
    mockPaystack()
    await startSubscriptionCheckout(learner.id, { plan: 'monthly' })
    vi.unstubAllGlobals()
    await payLatestOrder(learner.id)
    await enrollWithPlan(learner.id, course.id)
    mockPaystack()
    await startCheckout(learner.id, [course.id])
    vi.unstubAllGlobals()
    const [courseOrder] = await db.select().from(orders).where(and(eq(orders.userId, learner.id), eq(orders.kind, 'courses')))
    expect(await confirmPayment(courseOrder.reference, success(courseOrder.reference, courseOrder.totalAmount))).toBe('paid')
    expect(await getEntitledEnrollment(learner.id, course.id)).toMatchObject({ source: 'purchase', orderId: courseOrder.id })
  })

  it('gives team members access once they accept, within the seat limit', async () => {
    const owner = await makeUser()
    const member = await makeUser()
    const org = await createOrganization(owner.id, 'Acme Studio')
    mockPaystack()
    await startSubscriptionCheckout(owner.id, { plan: 'team', organizationId: org.id, seats: 2 })
    vi.unstubAllGlobals()
    const order = await payLatestOrder(owner.id)
    expect(order.totalAmount).toBe(1_200_000)
    expect(await inviteMembers(owner.id, org.id, member.email)).toBe(1)
    await expect(inviteMembers(owner.id, org.id, 'third@example.com')).rejects.toThrow(/2 seats/)
    expect(await getActivePlan(member.id)).toBeNull()
    const [invite] = await listMyTeamInvites(member)
    await acceptInvite(member, invite.id)
    expect(await getActivePlan(member.id)).toMatchObject({ source: 'team', organizationName: 'Acme Studio' })
  })

  it('splits the pool by whole kobo with nothing lost', () => {
    const shares = splitPool(1000, [
      { id: 'a', weight: 1 },
      { id: 'b', weight: 1 },
      { id: 'c', weight: 1 },
    ])
    expect([...shares.values()].reduce((n, v) => n + v, 0)).toBe(1000)
    expect(splitPool(0, [{ id: 'a', weight: 5 }]).size).toBe(0)
  })

  it('distributes a finished month’s pool to instructors by lessons completed, once', async () => {
    const admin = await makeUser('admin')
    const tutorA = await makeUser('tutor')
    const tutorB = await makeUser('tutor')
    const learner = await makeUser()
    const a = await makeCourse(tutorA.id, { inSubscription: true })
    const b = await makeCourse(tutorB.id, { inSubscription: true })
    // A monthly plan paid last month, and three lessons completed (2 on A, 1 on B).
    const lastMonth = new Date()
    lastMonth.setUTCDate(10)
    lastMonth.setUTCMonth(lastMonth.getUTCMonth() - 1)
    const month = lastMonth.toISOString().slice(0, 7)
    await db.insert(orders).values({ userId: learner.id, reference: 'GC-POOLTEST', currency: 'NGN', kind: 'subscription', subscriptionPlan: 'monthly', status: 'paid', paidAt: lastMonth, totalAmount: 500_000, platformFeeAmount: 100_000, instructorAmount: 400_000, feeBps: 2000 })
    await db.insert(enrollments).values([
      { userId: learner.id, courseId: a.id, source: 'subscription' },
      { userId: learner.id, courseId: b.id, source: 'subscription' },
    ])
    await db.insert(lectureProgress).values([
      { userId: learner.id, courseId: a.id, lectureId: 'l1', completedAt: lastMonth },
      { userId: learner.id, courseId: a.id, lectureId: 'l2', completedAt: lastMonth },
      { userId: learner.id, courseId: b.id, lectureId: 'l1', completedAt: lastMonth },
    ])
    expect(await distributeSubscriptionPool(admin.id, month)).toEqual({ pool: 400_000, instructors: 2 })
    const rows = await db.select().from(subscriptionEarnings)
    expect(rows.find((r) => r.instructorId === tutorA.id)?.amount).toBe(266_667)
    expect(rows.find((r) => r.instructorId === tutorB.id)?.amount).toBe(133_333)
    expect((await getEarnings(tutorA.id)).plusEarnings).toBe(266_667)
    await expect(distributeSubscriptionPool(admin.id, month)).rejects.toThrow(/already/)
    const thisMonth = new Date().toISOString().slice(0, 7)
    await expect(distributeSubscriptionPool(admin.id, thisMonth)).rejects.toThrow(/ended/)
  })
})
