import { and, eq, gt, isNull, lt, or, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { courses, enrollments, lectureProgress, orderItems, orders, subscriptions, users } from '@/lib/db/schema'
import { env } from '@/lib/env'
import { sendEmail } from '@/lib/email'
import { formatMoney } from '@/lib/money'
import { allLectures, parseStoredCurriculum } from '@/lib/validation/curriculum'
import { PLUS_NAME } from './subscriptions'

const HOUR = 3600_000
const DAY = 24 * HOUR
const BATCH = 200

/** Pending course checkouts that were started 4–72 hours ago and never paid: one gentle reminder each. */
export async function sendAbandonedCheckoutReminders() {
  const now = Date.now()
  const due = await db
    .select({ id: orders.id, email: users.email, name: users.fullName, prefs: users.preferences, total: orders.totalAmount, currency: orders.currency })
    .from(orders)
    .innerJoin(users, eq(users.id, orders.userId))
    .where(
      and(
        eq(orders.kind, 'courses'),
        or(eq(orders.status, 'pending'), eq(orders.status, 'failed')),
        isNull(orders.reminderSentAt),
        isNull(orders.giftRecipientEmail),
        lt(orders.createdAt, new Date(now - 4 * HOUR)),
        gt(orders.createdAt, new Date(now - 3 * DAY)),
        // Skip people who bought the same courses since.
        sql`not exists (select 1 from ${orderItems} oi join ${enrollments} e on e.course_id = oi.course_id and e.user_id = ${orders.userId} where oi.order_id = ${orders.id})`,
      ),
    )
    .limit(BATCH)
  let sent = 0
  for (const o of due) {
    // Claim first so overlapping cron runs never send twice.
    const [claimed] = await db.update(orders).set({ reminderSentAt: new Date() }).where(and(eq(orders.id, o.id), isNull(orders.reminderSentAt))).returning({ id: orders.id })
    if (!claimed || o.prefs?.emailCourseUpdates === false) continue
    const items = await db.select({ title: orderItems.title, slug: courses.slug }).from(orderItems).innerJoin(courses, eq(courses.id, orderItems.courseId)).where(eq(orderItems.orderId, o.id))
    if (items.length === 0) continue
    const what = items.length === 1 ? `“${items[0].title}”` : `${items.length} courses`
    const res = await sendEmail({
      to: o.email,
      subject: `Still thinking about ${items.length === 1 ? items[0].title : 'your courses'}?`,
      title: `You left ${what} in your cart`,
      paragraphs: [`${o.name ? `Hi ${o.name.split(' ')[0]}, your` : 'Your'} checkout for ${what} (${formatMoney(o.total, o.currency)}) didn’t finish.`, 'Your cart is saved — pick up where you left off whenever you’re ready. Preview lessons are free if you want another look first.'],
      action: { label: 'Finish checking out', url: items.length === 1 ? `${env.appUrl}/courses/${items[0].slug}` : `${env.appUrl}/cart` },
    })
    if (res.ok) sent++
  }
  return sent
}

/**
 * Learners who started a course, haven't finished, and haven't completed a lesson in 7+ days.
 * Nudged at most once every 14 days per course.
 */
export async function sendKeepGoingReminders() {
  const now = Date.now()
  const rows = await db
    .select({
      enrollmentId: enrollments.id,
      userId: enrollments.userId,
      courseId: enrollments.courseId,
      email: users.email,
      name: users.fullName,
      prefs: users.preferences,
      title: courses.title,
      slug: courses.slug,
      curriculum: courses.curriculum,
      done: sql<number>`(select count(*)::int from ${lectureProgress} p where p.user_id = ${enrollments.userId} and p.course_id = ${enrollments.courseId})`,
      lastDone: sql<Date | null>`(select max(p.completed_at) from ${lectureProgress} p where p.user_id = ${enrollments.userId} and p.course_id = ${enrollments.courseId})`,
    })
    .from(enrollments)
    .innerJoin(users, eq(users.id, enrollments.userId))
    .innerJoin(courses, eq(courses.id, enrollments.courseId))
    .where(
      and(
        isNull(enrollments.completedAt),
        or(isNull(enrollments.nudgedAt), lt(enrollments.nudgedAt, new Date(now - 14 * DAY))),
        sql`exists (select 1 from ${lectureProgress} p where p.user_id = ${enrollments.userId} and p.course_id = ${enrollments.courseId})`,
        sql`not exists (select 1 from ${lectureProgress} p where p.user_id = ${enrollments.userId} and p.course_id = ${enrollments.courseId} and p.completed_at > ${new Date(now - 7 * DAY)})`,
      ),
    )
    .limit(BATCH)
  let sent = 0
  for (const r of rows) {
    const [claimed] = await db
      .update(enrollments)
      .set({ nudgedAt: new Date() })
      .where(and(eq(enrollments.id, r.enrollmentId), or(isNull(enrollments.nudgedAt), lt(enrollments.nudgedAt, new Date(now - 14 * DAY)))))
      .returning({ id: enrollments.id })
    if (!claimed || r.prefs?.emailCourseUpdates === false) continue
    const total = allLectures(parseStoredCurriculum(r.curriculum)).length
    if (total === 0) continue
    const percent = Math.min(99, Math.round((r.done / total) * 100))
    const res = await sendEmail({
      to: r.email,
      subject: `You’re ${percent}% through ${r.title}`,
      title: 'Keep your streak going',
      paragraphs: [`${r.name ? `Hi ${r.name.split(' ')[0]}, you’ve` : 'You’ve'} finished ${r.done} of ${total} lessons in “${r.title}”.`, 'Even 15 minutes today keeps the momentum. Your certificate is waiting at the end.'],
      action: { label: 'Continue learning', url: `${env.appUrl}/learn/${r.slug}` },
    })
    if (res.ok) sent++
  }
  return sent
}

/** Personal Plus plans ending in the next 3 days (and not cancelled): one reminder per period. */
export async function sendRenewalReminders() {
  const now = Date.now()
  const due = await db
    .select({ id: subscriptions.id, plan: subscriptions.plan, end: subscriptions.currentPeriodEnd, email: users.email })
    .from(subscriptions)
    .innerJoin(users, eq(users.id, subscriptions.userId))
    .where(
      and(
        isNull(subscriptions.cancelledAt),
        gt(subscriptions.currentPeriodEnd, new Date(now)),
        lt(subscriptions.currentPeriodEnd, new Date(now + 3 * DAY)),
        // updatedAt marks the last reminder; skip if we already reminded during this window.
        lt(subscriptions.updatedAt, new Date(now - 4 * DAY)),
      ),
    )
    .limit(BATCH)
  let sent = 0
  for (const s of due) {
    await db.update(subscriptions).set({ updatedAt: new Date() }).where(eq(subscriptions.id, s.id))
    const res = await sendEmail({
      to: s.email,
      subject: `Your ${PLUS_NAME} access ends soon`,
      title: `${PLUS_NAME} ends on ${s.end.toLocaleDateString('en-NG', { day: 'numeric', month: 'long' })}`,
      paragraphs: ['Renew to keep learning every course in the plan without interruption. Your progress and certificates are always yours.'],
      action: { label: 'Renew Grove Plus', url: `${env.appUrl}/plus` },
    })
    if (res.ok) sent++
  }
  return sent
}

export async function runDailyReminders() {
  const results = { abandonedCheckouts: 0, keepGoing: 0, renewals: 0 }
  // Each job is independent: one failing shouldn't stop the others.
  for (const [key, job] of [
    ['abandonedCheckouts', sendAbandonedCheckoutReminders],
    ['keepGoing', sendKeepGoingReminders],
    ['renewals', sendRenewalReminders],
  ] as const) {
    try {
      results[key] = await job()
    } catch (error) {
      console.error(`Reminder job ${key} failed`, error instanceof Error ? error.message : error)
    }
  }
  return results
}
