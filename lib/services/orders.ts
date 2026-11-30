import { and, desc, eq, gt, inArray, lt, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { courses, enrollments, orderItems, orders, paymentEvents, users } from '@/lib/db/schema'
import { env } from '@/lib/env'
import { randomToken } from '@/lib/auth/crypto'
import { ServiceError } from './errors'
import { splitAmount, sumSplits } from './fees'
import { initializeTransaction, isPaystackConfigured, verifyTransaction, type PaystackTransaction } from './paystack'
import { notify } from './notifications'

const courseIdsSchema = z.array(z.uuid()).min(1, 'Your cart is empty.').max(20, 'You can buy up to 20 courses at once.')

export type CheckoutResult = { kind: 'enrolled'; courseIds: string[] } | { kind: 'redirect'; url: string; reference: string }

/**
 * Starts checkout for the given courses. Prices, ownership and enrolment are all resolved here on
 * the server; the client only sends course ids.
 */
export async function startCheckout(userId: string, rawCourseIds: unknown): Promise<CheckoutResult> {
  const parsed = courseIdsSchema.safeParse(Array.isArray(rawCourseIds) ? [...new Set(rawCourseIds)] : rawCourseIds)
  if (!parsed.success) throw new ServiceError(parsed.error.issues[0].message)
  const ids = parsed.data

  const [buyer] = await db.select({ email: users.email }).from(users).where(eq(users.id, userId))
  if (!buyer) throw new ServiceError('Sign in again to continue.')

  const available = await db
    .select({ id: courses.id, title: courses.title, priceAmount: courses.priceAmount, currency: courses.currency, instructorId: courses.instructorId })
    .from(courses)
    .where(and(inArray(courses.id, ids), eq(courses.status, 'published')))
  const owned = new Set(
    (await db.select({ courseId: enrollments.courseId }).from(enrollments).where(and(eq(enrollments.userId, userId), inArray(enrollments.courseId, ids)))).map((r) => r.courseId),
  )
  const purchasable = available.filter((c) => !owned.has(c.id) && c.instructorId !== userId)
  if (purchasable.length === 0) throw new ServiceError('You already have access to everything in your cart.', 'nothing_to_buy')

  const free = purchasable.filter((c) => c.priceAmount === 0)
  const paid = purchasable.filter((c) => c.priceAmount > 0)

  if (free.length) {
    await db
      .insert(enrollments)
      .values(free.map((c) => ({ userId, courseId: c.id, source: 'free' as const })))
      .onConflictDoNothing()
  }
  if (paid.length === 0) return { kind: 'enrolled', courseIds: free.map((c) => c.id) }

  // Don't leave a failed order behind for every attempt while payments are switched off.
  if (!isPaystackConfigured()) throw new ServiceError('Payments are not configured yet. Please try again later.', 'payments_unconfigured')

  const currencies = new Set(paid.map((c) => c.currency))
  if (currencies.size > 1) throw new ServiceError('Courses priced in different currencies must be bought separately.')
  const currency = paid[0].currency

  const feeBps = env.platformFeeBps
  const lines = paid.map((c) => ({ course: c, split: splitAmount(c.priceAmount, feeBps) }))
  const totals = sumSplits(lines.map((l) => l.split))
  const reference = `GC-${randomToken(12)}`

  const order = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(orders)
      .values({
        userId,
        reference,
        currency,
        totalAmount: totals.gross,
        platformFeeAmount: totals.platformFee,
        instructorAmount: totals.instructorAmount,
        feeBps,
      })
      .returning()
    await tx.insert(orderItems).values(
      lines.map((l) => ({
        orderId: created.id,
        courseId: l.course.id,
        instructorId: l.course.instructorId,
        title: l.course.title,
        unitAmount: l.split.gross,
        platformFeeAmount: l.split.platformFee,
        instructorAmount: l.split.instructorAmount,
      })),
    )
    return created
  })

  try {
    const init = await initializeTransaction({
      email: buyer.email,
      amount: order.totalAmount,
      currency,
      reference,
      callbackUrl: `${env.appUrl}/checkout/complete`,
      metadata: { order_id: order.id, course_ids: paid.map((c) => c.id) },
    })
    return { kind: 'redirect', url: init.authorization_url, reference }
  } catch (error) {
    await db.update(orders).set({ status: 'failed', failureReason: 'initialization_failed' }).where(eq(orders.id, order.id))
    throw error
  }
}

export type FulfilmentOutcome = 'paid' | 'already_paid' | 'failed' | 'pending' | 'not_found'

/**
 * Confirms a payment with Paystack and grants access. Safe to call any number of times, from the
 * browser callback and from webhooks concurrently: the pending→paid transition is a single
 * conditional UPDATE, so only one caller fulfils.
 */
export async function confirmPayment(reference: string, verify: (ref: string) => Promise<PaystackTransaction> = verifyTransaction): Promise<FulfilmentOutcome> {
  const [order] = await db.select().from(orders).where(eq(orders.reference, reference))
  if (!order) return 'not_found'
  if (order.status === 'paid') return 'already_paid'
  if (order.status === 'refunded') return 'failed'

  const tx = await verify(reference)
  if (tx.reference !== reference) throw new ServiceError('Payment reference mismatch.')

  if (tx.status === 'success') {
    if (tx.amount !== order.totalAmount || tx.currency.toUpperCase() !== order.currency) {
      await db
        .update(orders)
        .set({ status: 'failed', failureReason: `amount_mismatch: expected ${order.totalAmount} ${order.currency}, got ${tx.amount} ${tx.currency}` })
        .where(and(eq(orders.id, order.id), inArray(orders.status, ['pending', 'failed'])))
      console.error('Payment amount mismatch', { reference })
      return 'failed'
    }
    return fulfilOrder(order.id, String(tx.id), tx.paid_at ? new Date(tx.paid_at) : new Date())
  }
  if (tx.status === 'failed' || tx.status === 'abandoned' || tx.status === 'reversed') {
    await db
      .update(orders)
      .set({ status: 'failed', failureReason: tx.gateway_response?.slice(0, 200) ?? tx.status })
      .where(and(eq(orders.id, order.id), eq(orders.status, 'pending')))
    return 'failed'
  }
  return 'pending'
}

// ---------------------------------------------------------------------------
// Backup check for missed confirmations
// ---------------------------------------------------------------------------
// Normally an order is confirmed when the buyer returns to /checkout/complete, or by the Paystack
// webhook. When the Paystack account is shared with another site, the webhook may point elsewhere,
// so a buyer who pays and closes the tab before the redirect would be left without access. These
// functions re-ask Paystack about pending orders.

/** Don't ask Paystack about the same order more often than this. */
const RECHECK_INTERVAL_MS = 60_000
/** Paystack reports in-progress payments as "abandoned", so only give up on an order after this. */
const GIVE_UP_AFTER_MS = 24 * 60 * 60 * 1000
/** Orders older than this are no longer checked automatically. */
const RECHECK_WINDOW_MS = 7 * 24 * 60 * 60 * 1000

/**
 * Re-checks one pending order with Paystack. Grants access only on a confirmed success (with the
 * usual amount checks); marks the order failed only once it is more than a day old.
 */
export async function recheckOrder(reference: string, verify: (ref: string) => Promise<PaystackTransaction> = verifyTransaction): Promise<FulfilmentOutcome> {
  const [order] = await db.select().from(orders).where(eq(orders.reference, reference))
  if (!order) return 'not_found'
  if (order.status === 'paid') return 'already_paid'
  if (order.status !== 'pending') return 'failed'
  try {
    const tx = await verify(reference)
    if (tx.status === 'success') return await confirmPayment(reference, async () => tx)
    const stale = Date.now() - order.createdAt.getTime() > GIVE_UP_AFTER_MS
    if (stale && (tx.status === 'failed' || tx.status === 'abandoned' || tx.status === 'reversed')) return await confirmPayment(reference, async () => tx)
    return 'pending'
  } finally {
    // Record the check (also when Paystack errors) so page loads don't hammer the API.
    await db.update(orders).set({ updatedAt: new Date() }).where(and(eq(orders.id, order.id), eq(orders.status, 'pending')))
  }
}

/**
 * Re-checks a buyer's recent pending orders. Called when they open their dashboard or cart, so a
 * payment whose confirmation was missed still unlocks the course. Never throws.
 */
export async function recheckPendingOrders(userId: string, verify?: (ref: string) => Promise<PaystackTransaction>): Promise<FulfilmentOutcome[]> {
  if (!verify && !isPaystackConfigured()) return []
  const now = Date.now()
  const due = await db
    .select({ reference: orders.reference })
    .from(orders)
    .where(
      and(
        eq(orders.userId, userId),
        eq(orders.status, 'pending'),
        lt(orders.updatedAt, new Date(now - RECHECK_INTERVAL_MS)),
        gt(orders.createdAt, new Date(now - RECHECK_WINDOW_MS)),
      ),
    )
    .orderBy(desc(orders.createdAt))
    .limit(5)
  const outcomes: FulfilmentOutcome[] = []
  for (const { reference } of due) {
    try {
      outcomes.push(await recheckOrder(reference, verify))
    } catch (error) {
      console.error('Pending order re-check failed', reference, error instanceof Error ? error.message : error)
    }
  }
  return outcomes
}

/** Admin "Check with Paystack": re-checks a pending or failed order on demand. */
export async function adminRecheckOrder(reference: string, verify: (ref: string) => Promise<PaystackTransaction> = verifyTransaction): Promise<FulfilmentOutcome> {
  if (!isPaystackConfigured() && verify === verifyTransaction) throw new ServiceError('Payments are not configured yet.', 'payments_unconfigured')
  const [order] = await db.select({ status: orders.status }).from(orders).where(eq(orders.reference, reference))
  if (!order) return 'not_found'
  // A failed order can still be fulfilled if Paystack now reports success (e.g. a delayed bank transfer).
  return order.status === 'failed' ? confirmPayment(reference, verify) : recheckOrder(reference, verify)
}

async function fulfilOrder(orderId: string, providerTransactionId: string, paidAt: Date): Promise<FulfilmentOutcome> {
  return db.transaction(async (tx) => {
    const [order] = await tx
      .update(orders)
      .set({ status: 'paid', paidAt, providerTransactionId, failureReason: null })
      .where(and(eq(orders.id, orderId), inArray(orders.status, ['pending', 'failed'])))
      .returning()
    if (!order) return 'already_paid'
    const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id))
    await tx
      .insert(enrollments)
      .values(items.map((i) => ({ userId: order.userId, courseId: i.courseId, orderId: order.id, source: 'purchase' as const })))
      .onConflictDoNothing()
    await notify(
      [
        ...items.map((i) => ({
          userId: i.instructorId,
          type: 'success' as const,
          title: 'New enrolment',
          message: `Someone just enrolled in “${i.title}”.`,
          link: '/studio',
        })),
        { userId: order.userId, type: 'success' as const, title: 'Payment confirmed', message: `You now have access to ${items.length === 1 ? `“${items[0].title}”` : `${items.length} courses`}.`, link: '/dashboard' },
      ],
      tx,
    )
    return 'paid'
  })
}

/** Refunds revoke the access that the order granted. */
export async function markRefunded(reference: string) {
  await db.transaction(async (tx) => {
    const [order] = await tx.update(orders).set({ status: 'refunded' }).where(and(eq(orders.reference, reference), eq(orders.status, 'paid'))).returning()
    if (!order) return
    await tx.delete(enrollments).where(eq(enrollments.orderId, order.id))
    await notify({ userId: order.userId, type: 'warning', title: 'Refund processed', message: 'Your refund has been processed and access to the course(s) has been removed.' }, tx)
  })
}

type WebhookEvent = { event?: string; data?: { id?: number | string; reference?: string; transaction_reference?: string; transaction?: { reference?: string } } }

/**
 * Handles a signature-verified Paystack webhook. Duplicate deliveries are acknowledged without
 * reprocessing; if processing fails the dedupe record is removed so Paystack's retry is handled.
 */
export async function handlePaystackEvent(payload: WebhookEvent, verify?: (ref: string) => Promise<PaystackTransaction>): Promise<'processed' | 'duplicate' | 'ignored'> {
  const event = payload.event ?? 'unknown'
  const data = payload.data ?? {}
  const reference = data.reference ?? data.transaction_reference ?? data.transaction?.reference ?? null
  if (!reference || !reference.startsWith('GC-')) return 'ignored' // Not one of ours.
  const eventKey = `${event}:${data.id ?? reference}`
  const inserted = await db
    .insert(paymentEvents)
    .values({ provider: 'paystack', eventKey, eventType: event, reference, payload: payload as object })
    .onConflictDoNothing()
    .returning({ id: paymentEvents.id })
  if (inserted.length === 0) return 'duplicate'
  try {
    if (event === 'charge.success') await confirmPayment(reference, verify)
    else if (event === 'refund.processed') await markRefunded(reference)
    else return 'ignored'
    return 'processed'
  } catch (error) {
    await db.delete(paymentEvents).where(eq(paymentEvents.id, inserted[0].id))
    throw error
  }
}

export async function getOrderForUser(userId: string, reference: string) {
  const [order] = await db.select().from(orders).where(and(eq(orders.reference, reference), eq(orders.userId, userId)))
  if (!order) return null
  const items = await db
    .select({ courseId: orderItems.courseId, title: orderItems.title, unitAmount: orderItems.unitAmount, slug: courses.slug })
    .from(orderItems)
    .innerJoin(courses, eq(courses.id, orderItems.courseId))
    .where(eq(orderItems.orderId, order.id))
  return { ...order, items }
}

export async function listOrdersForUser(userId: string) {
  return db
    .select({ reference: orders.reference, status: orders.status, totalAmount: orders.totalAmount, currency: orders.currency, createdAt: orders.createdAt, itemCount: sql<number>`(select count(*)::int from order_items oi where oi.order_id = ${sql.raw('"orders"."id"')})` })
    .from(orders)
    .where(eq(orders.userId, userId))
    .orderBy(sql`${orders.createdAt} desc`)
    .limit(50)
}
