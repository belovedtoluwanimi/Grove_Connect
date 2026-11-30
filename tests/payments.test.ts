import { afterEach, describe, expect, it, vi } from 'vitest'
import { createHmac } from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { enrollments, orderItems, orders } from '@/lib/db/schema'
import { startCheckout, confirmPayment, handlePaystackEvent, recheckPendingOrders, adminRecheckOrder } from '@/lib/services/orders'
import { isValidWebhookSignature, type PaystackTransaction } from '@/lib/services/paystack'
import { makeCourse, makeUser } from './factories'

function mockPaystackInit() {
  const calls: { url: string; body: Record<string, unknown> }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(String(init.body)) : {}
      calls.push({ url, body })
      return new Response(JSON.stringify({ status: true, data: { authorization_url: 'https://checkout.paystack.com/abc', access_code: 'abc', reference: body.reference } }), { status: 200 })
    }),
  )
  return calls
}

const verified = (reference: string, amount: number, status: PaystackTransaction['status'] = 'success', currency = 'NGN') => async () => ({ id: 42, status, reference, amount, currency, paid_at: new Date().toISOString() })

afterEach(() => vi.unstubAllGlobals())

describe('checkout', () => {
  it('charges the server-side price and records the fee split', async () => {
    const tutor = await makeUser('tutor')
    const buyer = await makeUser()
    const course = await makeCourse(tutor.id, { priceAmount: 1_000_000 })
    const calls = mockPaystackInit()
    const result = await startCheckout(buyer.id, [course.id])
    expect(result.kind).toBe('redirect')
    expect(calls[0].body.amount).toBe(1_000_000)
    const [order] = await db.select().from(orders).where(eq(orders.userId, buyer.id))
    expect(order).toMatchObject({ status: 'pending', totalAmount: 1_000_000, platformFeeAmount: 200_000, instructorAmount: 800_000, feeBps: 2000 })
    const [item] = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id))
    expect(item).toMatchObject({ instructorId: tutor.id, unitAmount: 1_000_000, instructorAmount: 800_000 })
  })

  it('enrols free courses directly and never charges for them', async () => {
    const tutor = await makeUser('tutor')
    const buyer = await makeUser()
    const free = await makeCourse(tutor.id, { priceAmount: 0 })
    const calls = mockPaystackInit()
    expect(await startCheckout(buyer.id, [free.id])).toEqual({ kind: 'enrolled', courseIds: [free.id] })
    expect(calls).toHaveLength(0)
  })

  it('refuses drafts, own courses and already-owned courses', async () => {
    const tutor = await makeUser('tutor')
    const draft = await makeCourse(tutor.id, { status: 'draft' })
    mockPaystackInit()
    await expect(startCheckout(tutor.id, [draft.id])).rejects.toThrow(/already have access/)
    const own = await makeCourse(tutor.id)
    await expect(startCheckout(tutor.id, [own.id])).rejects.toThrow(/already have access/)
  })

  it('rejects malformed input', async () => {
    const buyer = await makeUser()
    await expect(startCheckout(buyer.id, [])).rejects.toThrow(/empty/)
    await expect(startCheckout(buyer.id, ['not-a-uuid'])).rejects.toThrow()
  })
})

describe('payment confirmation', () => {
  async function pendingOrder() {
    const tutor = await makeUser('tutor')
    const buyer = await makeUser()
    const course = await makeCourse(tutor.id, { priceAmount: 500_000 })
    mockPaystackInit()
    const res = await startCheckout(buyer.id, [course.id])
    if (res.kind !== 'redirect') throw new Error('expected redirect')
    return { buyer, course, reference: res.reference }
  }

  it('grants access once payment is verified, and is idempotent', async () => {
    const { buyer, course, reference } = await pendingOrder()
    expect(await confirmPayment(reference, verified(reference, 500_000))).toBe('paid')
    expect(await confirmPayment(reference, verified(reference, 500_000))).toBe('already_paid')
    const rows = await db.select().from(enrollments).where(and(eq(enrollments.userId, buyer.id), eq(enrollments.courseId, course.id)))
    expect(rows).toHaveLength(1)
    expect(rows[0].source).toBe('purchase')
  })

  it('fulfils exactly once under concurrent callbacks and webhooks', async () => {
    const { reference } = await pendingOrder()
    const outcomes = await Promise.all(Array.from({ length: 6 }, () => confirmPayment(reference, verified(reference, 500_000))))
    expect(outcomes.filter((o) => o === 'paid')).toHaveLength(1)
  })

  it('does not grant access when the paid amount or currency differs', async () => {
    const { buyer, reference } = await pendingOrder()
    expect(await confirmPayment(reference, verified(reference, 100))).toBe('failed')
    expect(await confirmPayment(reference, verified(reference, 500_000, 'success', 'USD'))).toBe('failed')
    expect(await db.select().from(enrollments).where(eq(enrollments.userId, buyer.id))).toHaveLength(0)
  })

  it('marks failed and abandoned payments without enrolling', async () => {
    const { buyer, reference } = await pendingOrder()
    expect(await confirmPayment(reference, verified(reference, 500_000, 'abandoned'))).toBe('failed')
    expect(await db.select().from(enrollments).where(eq(enrollments.userId, buyer.id))).toHaveLength(0)
    // An abandoned checkout that is later completed still succeeds.
    expect(await confirmPayment(reference, verified(reference, 500_000))).toBe('paid')
  })

  it('leaves in-progress payments pending', async () => {
    const { reference } = await pendingOrder()
    expect(await confirmPayment(reference, verified(reference, 500_000, 'ongoing'))).toBe('pending')
  })

  it('returns not_found for unknown references', async () => {
    expect(await confirmPayment('GC-unknown', verified('GC-unknown', 1))).toBe('not_found')
  })
})

describe('webhooks', () => {
  it('verifies the Paystack HMAC signature', () => {
    const body = JSON.stringify({ event: 'charge.success', data: { reference: 'GC-x' } })
    const good = createHmac('sha512', 'sk_test_grove_unit').update(body).digest('hex')
    expect(isValidWebhookSignature(body, good)).toBe(true)
    expect(isValidWebhookSignature(body, good.replace(/.$/, '0'))).toBe(false)
    expect(isValidWebhookSignature(body + ' ', good)).toBe(false)
    expect(isValidWebhookSignature(body, null)).toBe(false)
  })

  it('processes a delivery once and acknowledges duplicates', async () => {
    const tutor = await makeUser('tutor')
    const buyer = await makeUser()
    const course = await makeCourse(tutor.id, { priceAmount: 250_000 })
    mockPaystackInit()
    const res = await startCheckout(buyer.id, [course.id])
    if (res.kind !== 'redirect') throw new Error('expected redirect')
    const event = { event: 'charge.success', data: { id: 99, reference: res.reference } }
    expect(await handlePaystackEvent(event, verified(res.reference, 250_000))).toBe('processed')
    expect(await handlePaystackEvent(event, verified(res.reference, 250_000))).toBe('duplicate')
    expect(await db.select().from(enrollments).where(eq(enrollments.userId, buyer.id))).toHaveLength(1)
  })

  it('ignores references that are not Grove orders', async () => {
    expect(await handlePaystackEvent({ event: 'charge.success', data: { reference: 'other-app-123' } })).toBe('ignored')
  })

  it('revokes access when a refund is processed', async () => {
    const tutor = await makeUser('tutor')
    const buyer = await makeUser()
    const course = await makeCourse(tutor.id)
    mockPaystackInit()
    const res = await startCheckout(buyer.id, [course.id])
    if (res.kind !== 'redirect') throw new Error('expected redirect')
    await confirmPayment(res.reference, verified(res.reference, course.priceAmount))
    expect(await handlePaystackEvent({ event: 'refund.processed', data: { id: 7, transaction_reference: res.reference } })).toBe('processed')
    expect(await db.select().from(enrollments).where(eq(enrollments.userId, buyer.id))).toHaveLength(0)
    const [order] = await db.select().from(orders).where(eq(orders.reference, res.reference))
    expect(order.status).toBe('refunded')
  })

  it('allows retry when processing fails', async () => {
    const tutor = await makeUser('tutor')
    const buyer = await makeUser()
    const course = await makeCourse(tutor.id)
    mockPaystackInit()
    const res = await startCheckout(buyer.id, [course.id])
    if (res.kind !== 'redirect') throw new Error('expected redirect')
    const event = { event: 'charge.success', data: { id: 5, reference: res.reference } }
    await expect(handlePaystackEvent(event, async () => { throw new Error('network down') })).rejects.toThrow('network down')
    expect(await handlePaystackEvent(event, verified(res.reference, course.priceAmount))).toBe('processed')
  })
})

describe('backup check for missed confirmations', () => {
  const HOUR = 60 * 60 * 1000
  async function pendingOrder(price = 1_000_000) {
    const tutor = await makeUser('tutor')
    const buyer = await makeUser()
    const course = await makeCourse(tutor.id, { priceAmount: price })
    mockPaystackInit()
    await startCheckout(buyer.id, [course.id])
    vi.unstubAllGlobals()
    const [order] = await db.select().from(orders).where(eq(orders.userId, buyer.id))
    return { buyer, course, order }
  }
  /** Pretend the order was created / last checked some time ago. */
  async function age(orderId: string, { created = 0, checked = 0 }) {
    await db.update(orders).set({ createdAt: new Date(Date.now() - created), updatedAt: new Date(Date.now() - checked) }).where(eq(orders.id, orderId))
  }
  const hasAccess = async (userId: string, courseId: string) =>
    (await db.select().from(enrollments).where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)))).length === 1

  it('unlocks the course when Paystack has confirmed a payment the site missed', async () => {
    const { buyer, course, order } = await pendingOrder()
    await age(order.id, { created: 10 * 60_000, checked: 10 * 60_000 })
    expect(await recheckPendingOrders(buyer.id, verified(order.reference, 1_000_000))).toEqual(['paid'])
    expect(await hasAccess(buyer.id, course.id)).toBe(true)
  })

  it('leaves a recent unfinished payment pending (the buyer may still be paying)', async () => {
    const { buyer, course, order } = await pendingOrder()
    await age(order.id, { created: 5 * 60_000, checked: 5 * 60_000 })
    expect(await recheckPendingOrders(buyer.id, verified(order.reference, 1_000_000, 'abandoned'))).toEqual(['pending'])
    const [after] = await db.select().from(orders).where(eq(orders.id, order.id))
    expect(after.status).toBe('pending')
    expect(await hasAccess(buyer.id, course.id)).toBe(false)
  })

  it('gives up on abandoned payments after a day', async () => {
    const { buyer, order } = await pendingOrder()
    await age(order.id, { created: 25 * HOUR, checked: HOUR })
    expect(await recheckPendingOrders(buyer.id, verified(order.reference, 1_000_000, 'abandoned'))).toEqual(['failed'])
    const [after] = await db.select().from(orders).where(eq(orders.id, order.id))
    expect(after.status).toBe('failed')
  })

  it('does not ask Paystack again within a minute of the last check', async () => {
    const { buyer, order } = await pendingOrder()
    await age(order.id, { created: 10 * 60_000, checked: 5_000 })
    const verify = vi.fn(verified(order.reference, 1_000_000))
    expect(await recheckPendingOrders(buyer.id, verify)).toEqual([])
    expect(verify).not.toHaveBeenCalled()
  })

  it('still refuses a payment for the wrong amount', async () => {
    const { buyer, course, order } = await pendingOrder()
    await age(order.id, { created: 10 * 60_000, checked: 10 * 60_000 })
    expect(await recheckPendingOrders(buyer.id, verified(order.reference, 100))).toEqual(['failed'])
    expect(await hasAccess(buyer.id, course.id)).toBe(false)
  })

  it('lets an admin rescue a failed order that Paystack now reports as paid', async () => {
    const { buyer, course, order } = await pendingOrder()
    await db.update(orders).set({ status: 'failed', failureReason: 'abandoned' }).where(eq(orders.id, order.id))
    expect(await adminRecheckOrder(order.reference, verified(order.reference, 1_000_000))).toBe('paid')
    expect(await hasAccess(buyer.id, course.id)).toBe(true)
  })
})
