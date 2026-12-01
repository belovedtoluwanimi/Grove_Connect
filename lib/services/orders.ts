import { and, desc, eq, gt, inArray, isNull, lt, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db, type Executor } from '@/lib/db'
import { courses, enrollments, gifts, orderItems, orders, organizationMembers, organizations, paymentEvents, users, type SubscriptionPlan } from '@/lib/db/schema'
import { env } from '@/lib/env'
import { randomToken } from '@/lib/auth/crypto'
import { sendEmail } from '@/lib/email'
import { ServiceError } from './errors'
import { splitAmount, sumSplits } from './fees'
import { initializeTransaction, isPaystackConfigured, verifyTransaction, type PaystackTransaction } from './paystack'
import { notify } from './notifications'
import { priceCourses, recordRedemptions } from './coupons'
import { recordCommission, resolveAffiliate } from './affiliates'
import { activateSubscription, MAX_TEAM_SEATS, ownedCourseIds, planPrice, PLUS_NAME, revokeSubscriptionPeriod } from './subscriptions'

const courseIdsSchema = z.array(z.uuid()).min(1, 'Your cart is empty.').max(20, 'You can buy up to 20 courses at once.')

const giftSchema = z.object({
  email: z.email('Enter the recipient’s email address').transform((e) => e.toLowerCase()),
  name: z.string().trim().max(80).optional().transform((v) => v || null),
  message: z.string().trim().max(500).optional().transform((v) => v || null),
})

export type CheckoutOptions = {
  /** Coupon codes the buyer entered. Site-wide auto-apply sales are added automatically. */
  couponCodes?: string[]
  /** Buy the courses for someone else. They receive a code to redeem. */
  gift?: { email: string; name?: string; message?: string } | null
  /** Affiliate referral code from the buyer's cookie. */
  referralCode?: string | null
}

export type CheckoutResult = { kind: 'enrolled'; courseIds: string[] } | { kind: 'redirect'; url: string; reference: string }

/** Enrols, upgrading a borrowed (subscription) enrolment to a permanent one. */
async function grantEnrollments(executor: Executor, rows: { userId: string; courseId: string; source: 'purchase' | 'free' | 'gift'; orderId?: string }[]) {
  if (rows.length === 0) return
  await executor
    .insert(enrollments)
    .values(rows)
    .onConflictDoUpdate({
      target: [enrollments.userId, enrollments.courseId],
      set: { source: sql`excluded.source`, orderId: sql`excluded.order_id` },
      setWhere: sql`${enrollments.source} = 'subscription'`,
    })
}

/**
 * Starts checkout for the given courses. Prices, discounts, ownership and enrolment are all resolved
 * here on the server; the client only sends course ids and the codes it was given.
 */
export async function startCheckout(userId: string, rawCourseIds: unknown, options: CheckoutOptions = {}): Promise<CheckoutResult> {
  const parsed = courseIdsSchema.safeParse(Array.isArray(rawCourseIds) ? [...new Set(rawCourseIds)] : rawCourseIds)
  if (!parsed.success) throw new ServiceError(parsed.error.issues[0].message)
  const ids = parsed.data

  const [buyer] = await db.select({ email: users.email, name: users.fullName }).from(users).where(eq(users.id, userId))
  if (!buyer) throw new ServiceError('Sign in again to continue.')

  let gift: z.infer<typeof giftSchema> | null = null
  if (options.gift) {
    const g = giftSchema.safeParse(options.gift)
    if (!g.success) throw new ServiceError(g.error.issues[0].message, 'invalid')
    if (g.data.email === buyer.email.toLowerCase()) throw new ServiceError('That’s your own email — buy the course for yourself instead.')
    gift = g.data
  }

  const available = await db
    .select({ id: courses.id, title: courses.title, priceAmount: courses.priceAmount, currency: courses.currency, instructorId: courses.instructorId })
    .from(courses)
    .where(and(inArray(courses.id, ids), eq(courses.status, 'published')))
  // A gift can be a course the buyer already owns; a purchase for yourself can't.
  const owned = gift ? new Set<string>() : await ownedCourseIds(userId, ids)
  const purchasable = available.filter((c) => !owned.has(c.id) && c.instructorId !== userId)
  if (purchasable.length === 0) throw new ServiceError(gift ? 'None of these courses can be gifted.' : 'You already have access to everything in your cart.', 'nothing_to_buy')

  const prices = new Map((await priceCourses(purchasable, options.couponCodes ?? [])).map((p) => [p.courseId, p]))
  const free = purchasable.filter((c) => prices.get(c.id)!.amount === 0)
  const paid = purchasable.filter((c) => prices.get(c.id)!.amount > 0)

  if (gift && free.length) throw new ServiceError('Free courses can’t be gifted — just share the link. Remove them to continue.')
  if (free.length) {
    await db.transaction(async (tx) => {
      await grantEnrollments(tx, free.map((c) => ({ userId, courseId: c.id, source: 'free' as const })))
      await recordRedemptions(tx, free.map((c) => prices.get(c.id)!.couponId))
    })
  }
  if (paid.length === 0) return { kind: 'enrolled', courseIds: free.map((c) => c.id) }

  // Don't leave a failed order behind for every attempt while payments are switched off.
  if (!isPaystackConfigured()) throw new ServiceError('Payments are not configured yet. Please try again later.', 'payments_unconfigured')

  const currencies = new Set(paid.map((c) => c.currency))
  if (currencies.size > 1) throw new ServiceError('Courses priced in different currencies must be bought separately.')
  const currency = paid[0].currency

  const feeBps = env.platformFeeBps
  const lines = paid.map((c) => ({ course: c, price: prices.get(c.id)!, split: splitAmount(prices.get(c.id)!.amount, feeBps) }))
  const totals = sumSplits(lines.map((l) => l.split))
  const reference = `GC-${randomToken(12)}`
  const affiliateId = await resolveAffiliate(options.referralCode, userId)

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
        affiliateId,
        giftRecipientEmail: gift?.email ?? null,
        giftRecipientName: gift?.name ?? null,
        giftMessage: gift?.message ?? null,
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
        listAmount: l.price.listAmount,
        couponId: l.price.couponId,
      })),
    )
    return created
  })

  return redirectToPaystack(order, buyer.email, { order_id: order.id, course_ids: paid.map((c) => c.id), gift: Boolean(gift) })
}

async function redirectToPaystack(order: { id: string; reference: string; totalAmount: number; currency: string }, email: string, metadata: Record<string, unknown>): Promise<CheckoutResult> {
  try {
    const init = await initializeTransaction({
      email,
      amount: order.totalAmount,
      currency: order.currency,
      reference: order.reference,
      callbackUrl: `${env.appUrl}/checkout/complete`,
      metadata,
    })
    return { kind: 'redirect', url: init.authorization_url, reference: order.reference }
  } catch (error) {
    await db.update(orders).set({ status: 'failed', failureReason: 'initialization_failed' }).where(eq(orders.id, order.id))
    throw error
  }
}

const subscriptionCheckoutSchema = z.discriminatedUnion('plan', [
  z.object({ plan: z.enum(['monthly', 'annual']) }),
  z.object({ plan: z.literal('team'), organizationId: z.uuid(), seats: z.coerce.number().int().min(2, 'Teams need at least 2 seats').max(MAX_TEAM_SEATS) }),
])

/** Starts a Grove Plus payment: a personal plan, or a month of team seats. */
export async function startSubscriptionCheckout(userId: string, input: unknown, referralCode?: string | null): Promise<CheckoutResult> {
  const parsed = subscriptionCheckoutSchema.safeParse(input)
  if (!parsed.success) throw new ServiceError(parsed.error.issues[0].message, 'invalid')
  const data = parsed.data
  const [buyer] = await db.select({ email: users.email }).from(users).where(eq(users.id, userId))
  if (!buyer) throw new ServiceError('Sign in again to continue.')
  if (!isPaystackConfigured()) throw new ServiceError('Payments are not configured yet. Please try again later.', 'payments_unconfigured')

  let seats = 1
  let organizationId: string | null = null
  if (data.plan === 'team') {
    const [org] = await db.select({ id: organizations.id, ownerId: organizations.ownerId }).from(organizations).where(eq(organizations.id, data.organizationId))
    if (!org || org.ownerId !== userId) throw new ServiceError('Team not found.', 'not_found')
    const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(organizationMembers).where(eq(organizationMembers.organizationId, org.id))
    if (data.seats < count) throw new ServiceError(`Your team already has ${count} people. Choose at least ${count} seats, or remove someone first.`)
    seats = data.seats
    organizationId = org.id
  }
  const plan: SubscriptionPlan = data.plan
  const split = splitAmount(planPrice(plan, seats), env.platformFeeBps)
  const [order] = await db
    .insert(orders)
    .values({
      userId,
      reference: `GC-${randomToken(12)}`,
      currency: 'NGN',
      kind: 'subscription',
      subscriptionPlan: plan,
      seats,
      organizationId,
      totalAmount: split.gross,
      platformFeeAmount: split.platformFee,
      instructorAmount: split.instructorAmount,
      feeBps: split.feeBps,
      affiliateId: await resolveAffiliate(referralCode, userId),
    })
    .returning()
  return redirectToPaystack(order, buyer.email, { order_id: order.id, subscription: plan, seats })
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
  const emails: Parameters<typeof sendEmail>[0][] = []
  const outcome = await db.transaction(async (tx): Promise<FulfilmentOutcome> => {
    const [order] = await tx
      .update(orders)
      .set({ status: 'paid', paidAt, providerTransactionId, failureReason: null })
      .where(and(eq(orders.id, orderId), inArray(orders.status, ['pending', 'failed'])))
      .returning()
    if (!order) return 'already_paid'
    await recordCommission(tx, order)

    if (order.kind === 'subscription') {
      const until = await activateSubscription(tx, order)
      const what = order.subscriptionPlan === 'team' ? `${order.seats} team seats` : `${PLUS_NAME} (${order.subscriptionPlan})`
      await notify({ userId: order.userId, type: 'success', title: `${PLUS_NAME} is active`, message: `Payment confirmed for ${what}. Access runs until ${until.toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })}.`, link: order.subscriptionPlan === 'team' ? '/teams' : '/plus' }, tx)
      return 'paid'
    }

    const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id))
    await recordRedemptions(tx, items.map((i) => i.couponId))
    const instructorNotes = items.map((i) => ({ userId: i.instructorId, type: 'success' as const, title: 'New enrolment', message: `Someone just ${order.giftRecipientEmail ? 'bought' : 'enrolled in'} “${i.title}”${order.giftRecipientEmail ? ' as a gift' : ''}.`, link: '/studio' }))

    if (order.giftRecipientEmail) {
      const created = await tx
        .insert(gifts)
        .values(items.map((i) => ({ orderId: order.id, courseId: i.courseId, senderId: order.userId, recipientEmail: order.giftRecipientEmail!, recipientName: order.giftRecipientName, message: order.giftMessage, code: randomToken(10).toUpperCase().replace(/[^A-Z0-9]/g, '9').slice(0, 12) })))
        .onConflictDoNothing()
        .returning({ code: gifts.code, courseId: gifts.courseId })
      const [sender] = await tx.select({ name: users.fullName, email: users.email }).from(users).where(eq(users.id, order.userId))
      const from = sender?.name || sender?.email || 'Someone'
      for (const g of created) {
        const title = items.find((i) => i.courseId === g.courseId)?.title ?? 'a course'
        emails.push({
          to: order.giftRecipientEmail,
          subject: `${from} sent you a course on Grove Connect`,
          title: `${order.giftRecipientName ? `${order.giftRecipientName}, you` : 'You'}’ve been gifted “${title}”`,
          paragraphs: [`${from} bought you lifetime access to “${title}”.`, ...(order.giftMessage ? [`Their message: “${order.giftMessage}”`] : []), 'Open the link below and sign in (or create a free account) to start learning.'],
          action: { label: 'Redeem your gift', url: `${env.appUrl}/gift/${g.code}` },
        })
      }
      await notify([...instructorNotes, { userId: order.userId, type: 'success' as const, title: 'Gift sent', message: `We emailed ${order.giftRecipientEmail} a link to redeem ${items.length === 1 ? `“${items[0].title}”` : `${items.length} courses`}.`, link: '/dashboard' }], tx)
      return 'paid'
    }

    await grantEnrollments(tx, items.map((i) => ({ userId: order.userId, courseId: i.courseId, orderId: order.id, source: 'purchase' as const })))
    await notify(
      [...instructorNotes, { userId: order.userId, type: 'success' as const, title: 'Payment confirmed', message: `You now have access to ${items.length === 1 ? `“${items[0].title}”` : `${items.length} courses`}.`, link: '/dashboard' }],
      tx,
    )
    return 'paid'
  })
  // Email only after the payment is committed, and never let a mail failure undo it.
  for (const mail of emails) await sendEmail(mail).catch((error) => console.error('Gift email failed', error instanceof Error ? error.message : error))
  return outcome
}

/** Refunds revoke what the order granted: course access, unredeemed gifts, or the subscription period. */
export async function markRefunded(reference: string) {
  await db.transaction(async (tx) => {
    const [order] = await tx.update(orders).set({ status: 'refunded' }).where(and(eq(orders.reference, reference), eq(orders.status, 'paid'))).returning()
    if (!order) return
    if (order.kind === 'subscription') await revokeSubscriptionPeriod(tx, order)
    await tx.delete(enrollments).where(eq(enrollments.orderId, order.id))
    await tx.delete(gifts).where(and(eq(gifts.orderId, order.id), isNull(gifts.redeemedBy)))
    await notify({ userId: order.userId, type: 'warning', title: 'Refund processed', message: order.kind === 'subscription' ? `Your ${PLUS_NAME} payment was refunded and that period of access removed.` : 'Your refund has been processed and access to the course(s) has been removed.' }, tx)
  })
}

// ---------------------------------------------------------------------------
// Gifts
// ---------------------------------------------------------------------------

export async function getGift(code: string) {
  const clean = code.trim().toUpperCase()
  if (!/^[A-Z0-9]{6,20}$/.test(clean)) return null
  const [row] = await db
    .select({ gift: gifts, orderStatus: orders.status, courseTitle: courses.title, courseSlug: courses.slug, thumbnailUrl: courses.thumbnailUrl, senderName: users.fullName })
    .from(gifts)
    .innerJoin(orders, eq(orders.id, gifts.orderId))
    .innerJoin(courses, eq(courses.id, gifts.courseId))
    .innerJoin(users, eq(users.id, gifts.senderId))
    .where(eq(gifts.code, clean))
  return row ?? null
}

export async function redeemGift(userId: string, code: string) {
  const row = await getGift(code)
  if (!row || row.orderStatus !== 'paid') throw new ServiceError('This gift link isn’t valid.', 'not_found')
  if (row.gift.redeemedBy && row.gift.redeemedBy !== userId) throw new ServiceError('This gift has already been redeemed.')
  await db.transaction(async (tx) => {
    await tx.update(gifts).set({ redeemedBy: userId, redeemedAt: new Date() }).where(and(eq(gifts.id, row.gift.id), isNull(gifts.redeemedBy)))
    await grantEnrollments(tx, [{ userId, courseId: row.gift.courseId, orderId: row.gift.orderId, source: 'gift' }])
  })
  if (!row.gift.redeemedBy) await notify({ userId: row.gift.senderId, type: 'success', title: 'Your gift was redeemed', message: `${row.gift.recipientName ?? row.gift.recipientEmail} started “${row.courseTitle}”.` })
  return row.courseSlug
}

export async function listGiftsSent(userId: string) {
  return db
    .select({ code: gifts.code, recipientEmail: gifts.recipientEmail, redeemedAt: gifts.redeemedAt, createdAt: gifts.createdAt, courseTitle: courses.title })
    .from(gifts)
    .innerJoin(courses, eq(courses.id, gifts.courseId))
    .where(eq(gifts.senderId, userId))
    .orderBy(desc(gifts.createdAt))
    .limit(50)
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
