import { and, desc, eq, gt, gte, inArray, isNotNull, isNull, lt, or, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db, type Executor } from '@/lib/db'
import {
  auditLogs,
  courses,
  enrollments,
  lectureProgress,
  organizationMembers,
  organizations,
  orders,
  subscriptionEarnings,
  subscriptions,
  users,
  type SubscriptionPlan,
} from '@/lib/db/schema'
import { env } from '@/lib/env'
import { sendEmail } from '@/lib/email'
import { ServiceError } from './errors'
import { notify } from './notifications'

// ---------------------------------------------------------------------------
// Plans
// ---------------------------------------------------------------------------

export const PLUS_NAME = 'Grove Plus'
export const MAX_TEAM_SEATS = 500

export function planPrice(plan: SubscriptionPlan, seats = 1) {
  const prices = env.plusPrices
  if (plan === 'monthly') return prices.monthly
  if (plan === 'annual') return prices.annual
  return prices.teamSeat * seats
}

/** Adds one billing period (a month, or a year for annual) to `from`. */
export function extendPeriod(from: Date, plan: SubscriptionPlan, direction: 1 | -1 = 1) {
  const d = new Date(from)
  if (plan === 'annual') d.setUTCFullYear(d.getUTCFullYear() + direction)
  else d.setUTCMonth(d.getUTCMonth() + direction)
  return d
}

// ---------------------------------------------------------------------------
// Access
// ---------------------------------------------------------------------------

export type ActivePlan = { plan: SubscriptionPlan; source: 'personal' | 'team'; currentPeriodEnd: Date; organizationName?: string }

/** The subscription that gives this person Plus access right now, if any (personal first, then team). */
export async function getActivePlan(userId: string, executor: Executor = db): Promise<ActivePlan | null> {
  const now = new Date()
  const [personal] = await executor
    .select({ plan: subscriptions.plan, currentPeriodEnd: subscriptions.currentPeriodEnd })
    .from(subscriptions)
    .where(and(eq(subscriptions.userId, userId), gt(subscriptions.currentPeriodEnd, now)))
  if (personal) return { ...personal, source: 'personal' }
  const [team] = await executor
    .select({ plan: subscriptions.plan, currentPeriodEnd: subscriptions.currentPeriodEnd, organizationName: organizations.name })
    .from(organizationMembers)
    .innerJoin(subscriptions, eq(subscriptions.organizationId, organizationMembers.organizationId))
    .innerJoin(organizations, eq(organizations.id, organizationMembers.organizationId))
    .where(and(eq(organizationMembers.userId, userId), isNotNull(organizationMembers.joinedAt), gt(subscriptions.currentPeriodEnd, now)))
    .limit(1)
  return team ? { ...team, source: 'team' } : null
}

/**
 * The enrolment that currently grants access, or null. Enrolments that came from a subscription
 * only count while the subscription is active and the course is still in Plus.
 */
export async function getEntitledEnrollment(userId: string, courseId: string, executor: Executor = db) {
  const [row] = await executor
    .select({ enrollment: enrollments, inSubscription: courses.inSubscription })
    .from(enrollments)
    .innerJoin(courses, eq(courses.id, enrollments.courseId))
    .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)))
  if (!row) return null
  if (row.enrollment.source !== 'subscription') return row.enrollment
  if (!row.inSubscription) return null
  return (await getActivePlan(userId, executor)) ? row.enrollment : null
}

/** Course ids (out of `courseIds`) this person permanently owns — i.e. not just borrowed through Plus. */
export async function ownedCourseIds(userId: string, courseIds: string[], executor: Executor = db): Promise<Set<string>> {
  if (courseIds.length === 0) return new Set()
  const rows = await executor
    .select({ courseId: enrollments.courseId })
    .from(enrollments)
    .where(and(eq(enrollments.userId, userId), inArray(enrollments.courseId, courseIds), sql`${enrollments.source} <> 'subscription'`))
  return new Set(rows.map((r) => r.courseId))
}

/** Starts a Plus course: creates a subscription-backed enrolment. */
export async function enrollWithPlan(userId: string, courseId: string) {
  if (!z.uuid().safeParse(courseId).success) throw new ServiceError('Course not found.', 'not_found')
  const [course] = await db.select({ status: courses.status, inSubscription: courses.inSubscription, slug: courses.slug }).from(courses).where(eq(courses.id, courseId))
  if (!course || course.status !== 'published') throw new ServiceError('Course not found.', 'not_found')
  if (!course.inSubscription) throw new ServiceError(`This course isn’t included in ${PLUS_NAME}.`)
  if (!(await getActivePlan(userId))) throw new ServiceError(`You need an active ${PLUS_NAME} subscription.`, 'no_plan')
  await db.insert(enrollments).values({ userId, courseId, source: 'subscription' }).onConflictDoNothing()
  return course.slug
}

// ---------------------------------------------------------------------------
// Fulfilment (called from orders when a subscription payment is confirmed)
// ---------------------------------------------------------------------------

export async function activateSubscription(
  executor: Executor,
  order: { userId: string; subscriptionPlan: SubscriptionPlan | null; seats: number | null; organizationId: string | null },
) {
  const plan = order.subscriptionPlan
  if (!plan) throw new Error('Subscription order without a plan')
  const owner = plan === 'team' ? { organizationId: order.organizationId! } : { userId: order.userId }
  const where = plan === 'team' ? eq(subscriptions.organizationId, order.organizationId!) : eq(subscriptions.userId, order.userId)
  const [existing] = await executor.select().from(subscriptions).where(where).for('update')
  const now = new Date()
  const start = existing && existing.currentPeriodEnd > now ? existing.currentPeriodEnd : now
  const currentPeriodEnd = extendPeriod(start, plan)
  const seats = order.seats ?? 1
  if (existing) {
    await executor.update(subscriptions).set({ plan, seats, currentPeriodEnd, cancelledAt: null }).where(eq(subscriptions.id, existing.id))
  } else {
    await executor.insert(subscriptions).values({ ...owner, plan, seats, currentPeriodEnd })
  }
  return currentPeriodEnd
}

/** A refunded subscription payment takes back the period it bought. */
export async function revokeSubscriptionPeriod(executor: Executor, order: { userId: string; subscriptionPlan: SubscriptionPlan | null; organizationId: string | null }) {
  const plan = order.subscriptionPlan
  if (!plan) return
  const where = plan === 'team' ? eq(subscriptions.organizationId, order.organizationId!) : eq(subscriptions.userId, order.userId)
  const [existing] = await executor.select().from(subscriptions).where(where).for('update')
  if (!existing) return
  await executor.update(subscriptions).set({ currentPeriodEnd: extendPeriod(existing.currentPeriodEnd, plan, -1) }).where(eq(subscriptions.id, existing.id))
}

export async function getPersonalSubscription(userId: string) {
  const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.userId, userId))
  return sub ?? null
}

/** Stops renewal reminders; access continues until the end of the paid period. */
export async function cancelPersonalSubscription(userId: string) {
  await db.update(subscriptions).set({ cancelledAt: new Date() }).where(and(eq(subscriptions.userId, userId), isNull(subscriptions.cancelledAt)))
}

// ---------------------------------------------------------------------------
// Teams
// ---------------------------------------------------------------------------

const teamNameSchema = z.string().trim().min(2, 'Enter your team or company name').max(80)

export async function getMyOrganization(userId: string) {
  const [org] = await db.select().from(organizations).where(eq(organizations.ownerId, userId)).orderBy(desc(organizations.createdAt)).limit(1)
  return org ?? null
}

export async function createOrganization(userId: string, name: unknown) {
  const parsed = teamNameSchema.safeParse(name)
  if (!parsed.success) throw new ServiceError(parsed.error.issues[0].message)
  if (await getMyOrganization(userId)) throw new ServiceError('You already manage a team.')
  const [owner] = await db.select({ email: users.email }).from(users).where(eq(users.id, userId))
  return db.transaction(async (tx) => {
    const [org] = await tx.insert(organizations).values({ name: parsed.data, ownerId: userId }).returning()
    await tx.insert(organizationMembers).values({ organizationId: org.id, email: owner.email, userId, role: 'owner', joinedAt: new Date() })
    return org
  })
}

async function assertOwner(userId: string, organizationId: string) {
  if (!z.uuid().safeParse(organizationId).success) throw new ServiceError('Team not found.', 'not_found')
  const [org] = await db.select().from(organizations).where(eq(organizations.id, organizationId))
  if (!org || org.ownerId !== userId) throw new ServiceError('Team not found.', 'not_found')
  return org
}

export async function getTeamOverview(userId: string, organizationId: string) {
  const org = await assertOwner(userId, organizationId)
  const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.organizationId, org.id))
  const members = await db
    .select({
      id: organizationMembers.id,
      email: organizationMembers.email,
      role: organizationMembers.role,
      joinedAt: organizationMembers.joinedAt,
      invitedAt: organizationMembers.invitedAt,
      userId: organizationMembers.userId,
      name: users.fullName,
      coursesStarted: sql<number>`(select count(*)::int from ${enrollments} e where e.user_id = ${organizationMembers.userId})`,
      coursesCompleted: sql<number>`(select count(*)::int from ${enrollments} e where e.user_id = ${organizationMembers.userId} and e.completed_at is not null)`,
      lessonsLast30: sql<number>`(select count(*)::int from ${lectureProgress} p where p.user_id = ${organizationMembers.userId} and p.completed_at > now() - interval '30 days')`,
    })
    .from(organizationMembers)
    .leftJoin(users, eq(users.id, organizationMembers.userId))
    .where(eq(organizationMembers.organizationId, org.id))
    .orderBy(organizationMembers.invitedAt)
  return { org, subscription: sub ?? null, members, active: Boolean(sub && sub.currentPeriodEnd > new Date()) }
}

export async function inviteMembers(userId: string, organizationId: string, rawEmails: unknown) {
  const org = await assertOwner(userId, organizationId)
  const list = typeof rawEmails === 'string' ? rawEmails.split(/[\s,;]+/).filter(Boolean) : []
  const parsed = z.array(z.email('One of those email addresses is not valid')).min(1, 'Enter at least one email address').max(100).safeParse(list.map((e) => e.toLowerCase()))
  if (!parsed.success) throw new ServiceError(parsed.error.issues[0].message)
  const [sub] = await db.select({ seats: subscriptions.seats }).from(subscriptions).where(eq(subscriptions.organizationId, org.id))
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(organizationMembers).where(eq(organizationMembers.organizationId, org.id))
  const seats = sub?.seats ?? 1
  const unique = [...new Set(parsed.data)]
  if (count + unique.length > seats) throw new ServiceError(`Your plan has ${seats} seat${seats === 1 ? '' : 's'} and ${count} ${count === 1 ? 'is' : 'are'} taken. Add seats to invite more people.`)
  const inserted = await db
    .insert(organizationMembers)
    .values(unique.map((email) => ({ organizationId: org.id, email })))
    .onConflictDoNothing()
    .returning({ email: organizationMembers.email })
  // Existing accounts get an in-app notification too.
  const existing = inserted.length ? await db.select({ id: users.id, email: users.email }).from(users).where(inArray(sql`lower(${users.email})`, inserted.map((i) => i.email))) : []
  await notify(existing.map((u) => ({ userId: u.id, title: `Join ${org.name} on Grove`, message: `You’ve been invited to ${org.name}’s ${PLUS_NAME} team.`, link: '/teams' })))
  await Promise.all(
    inserted.map((i) =>
      sendEmail({
        to: i.email,
        subject: `You’re invited to ${org.name} on Grove Connect`,
        title: `Join ${org.name}`,
        paragraphs: [`${org.name} has given you a seat on ${PLUS_NAME}: unlimited access to every course in the plan.`, 'Sign in (or create a free account) with this email address to accept.'],
        action: { label: 'Accept invite', url: `${env.appUrl}/teams` },
      }),
    ),
  )
  return inserted.length
}

export async function removeMember(userId: string, organizationId: string, memberId: string) {
  const org = await assertOwner(userId, organizationId)
  if (!z.uuid().safeParse(memberId).success) throw new ServiceError('Member not found.')
  await db.delete(organizationMembers).where(and(eq(organizationMembers.id, memberId), eq(organizationMembers.organizationId, org.id), eq(organizationMembers.role, 'member')))
}

/** Invitations waiting for this person (matched by email), and teams they already belong to. */
export async function listMyTeamInvites(user: { id: string; email: string }) {
  return db
    .select({ id: organizationMembers.id, organizationId: organizations.id, name: organizations.name, joinedAt: organizationMembers.joinedAt, role: organizationMembers.role })
    .from(organizationMembers)
    .innerJoin(organizations, eq(organizations.id, organizationMembers.organizationId))
    .where(or(eq(organizationMembers.userId, user.id), and(isNull(organizationMembers.userId), sql`lower(${organizationMembers.email}) = lower(${user.email})`)))
}

export async function acceptInvite(user: { id: string; email: string }, memberId: string) {
  if (!z.uuid().safeParse(memberId).success) throw new ServiceError('Invite not found.')
  const [updated] = await db
    .update(organizationMembers)
    .set({ userId: user.id, joinedAt: new Date() })
    .where(and(eq(organizationMembers.id, memberId), isNull(organizationMembers.userId), sql`lower(${organizationMembers.email}) = lower(${user.email})`))
    .returning({ id: organizationMembers.id })
  if (!updated) throw new ServiceError('This invite is no longer available.')
}

export async function leaveTeam(userId: string, memberId: string) {
  if (!z.uuid().safeParse(memberId).success) throw new ServiceError('Team not found.')
  await db.delete(organizationMembers).where(and(eq(organizationMembers.id, memberId), eq(organizationMembers.userId, userId), eq(organizationMembers.role, 'member')))
}

// ---------------------------------------------------------------------------
// Instructor revenue share
// ---------------------------------------------------------------------------

const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Choose a month')

function monthBounds(month: string) {
  const [y, m] = month.split('-').map(Number)
  return { start: new Date(Date.UTC(y, m - 1, 1)), end: new Date(Date.UTC(y, m, 1)) }
}

/**
 * The instructors' pool for a month: the instructor share of subscription payments, with annual
 * plans spread evenly over the twelve months they cover.
 */
export async function subscriptionPool(month: string) {
  const { start, end } = monthBounds(month)
  const yearBefore = new Date(start)
  yearBefore.setUTCFullYear(yearBefore.getUTCFullYear() - 1)
  const rows = await db
    .select({ plan: orders.subscriptionPlan, instructorAmount: orders.instructorAmount, paidAt: orders.paidAt })
    .from(orders)
    .where(and(eq(orders.kind, 'subscription'), eq(orders.status, 'paid'), gt(orders.paidAt, yearBefore), lt(orders.paidAt, end)))
  let pool = 0
  for (const r of rows) {
    if (r.plan === 'annual') pool += Math.floor(r.instructorAmount / 12)
    else if (r.paidAt && r.paidAt >= start) pool += r.instructorAmount
  }
  return pool
}

/** Lessons completed in the month by learners taking Plus courses, grouped by instructor. */
export async function subscriptionEngagement(month: string) {
  const { start, end } = monthBounds(month)
  return db
    .select({ instructorId: courses.instructorId, lessons: sql<number>`count(*)::int` })
    .from(lectureProgress)
    .innerJoin(enrollments, and(eq(enrollments.userId, lectureProgress.userId), eq(enrollments.courseId, lectureProgress.courseId)))
    .innerJoin(courses, eq(courses.id, lectureProgress.courseId))
    .where(and(eq(enrollments.source, 'subscription'), gte(lectureProgress.completedAt, start), lt(lectureProgress.completedAt, end), sql`${lectureProgress.userId} <> ${courses.instructorId}`))
    .groupBy(courses.instructorId)
}

/** Splits `pool` in proportion to `weights` with whole kobo; leftover kobo go to the largest weights. */
export function splitPool(pool: number, weights: { id: string; weight: number }[]) {
  const total = weights.reduce((n, w) => n + w.weight, 0)
  if (pool <= 0 || total <= 0) return new Map<string, number>()
  const shares = weights.map((w) => ({ id: w.id, weight: w.weight, amount: Math.floor((pool * w.weight) / total) }))
  let left = pool - shares.reduce((n, s) => n + s.amount, 0)
  for (const s of [...shares].sort((a, b) => b.weight - a.weight)) {
    if (left <= 0) break
    s.amount++
    left--
  }
  return new Map(shares.filter((s) => s.amount > 0).map((s) => [s.id, s.amount]))
}

/** Credits each instructor's share of a finished month's pool. Can only run once per month. */
export async function distributeSubscriptionPool(adminId: string, rawMonth: unknown) {
  const parsed = monthSchema.safeParse(rawMonth)
  if (!parsed.success) throw new ServiceError(parsed.error.issues[0].message)
  const month = parsed.data
  if (monthBounds(month).end > new Date()) throw new ServiceError('You can only distribute a month once it has ended.')
  const [already] = await db.select({ id: subscriptionEarnings.id }).from(subscriptionEarnings).where(eq(subscriptionEarnings.month, month)).limit(1)
  if (already) throw new ServiceError(`${month} has already been distributed.`)
  const [pool, engagement] = await Promise.all([subscriptionPool(month), subscriptionEngagement(month)])
  const shares = splitPool(pool, engagement.map((e) => ({ id: e.instructorId, weight: e.lessons })))
  if (shares.size === 0) throw new ServiceError('There is nothing to distribute for that month (no subscription revenue or no Plus lessons completed).')
  const lessonsBy = new Map(engagement.map((e) => [e.instructorId, e.lessons]))
  await db.transaction(async (tx) => {
    await tx.insert(subscriptionEarnings).values([...shares].map(([instructorId, amount]) => ({ month, instructorId, amount, lessonsCompleted: lessonsBy.get(instructorId) ?? 0 })))
    await tx.insert(auditLogs).values({ actorId: adminId, action: 'subscription.distribute', targetType: 'month', targetId: month, metadata: { pool, instructors: shares.size } })
    await notify(
      [...shares].map(([instructorId, amount]) => ({
        userId: instructorId,
        type: 'success' as const,
        title: `${PLUS_NAME} earnings for ${month}`,
        message: `₦${(amount / 100).toLocaleString('en-NG')} was added to your balance from learners taking your courses on ${PLUS_NAME}.`,
        link: '/studio/earnings',
      })),
      tx,
    )
  })
  return { pool, instructors: shares.size }
}

export async function listDistributions() {
  return db
    .select({ month: subscriptionEarnings.month, total: sql<number>`sum(${subscriptionEarnings.amount})::int`, instructors: sql<number>`count(*)::int` })
    .from(subscriptionEarnings)
    .groupBy(subscriptionEarnings.month)
    .orderBy(desc(subscriptionEarnings.month))
}

export async function subscriptionStats() {
  const now = new Date()
  const [row] = await db
    .select({
      personal: sql<number>`count(*) filter (where ${subscriptions.userId} is not null and ${subscriptions.currentPeriodEnd} > ${now})::int`,
      teams: sql<number>`count(*) filter (where ${subscriptions.organizationId} is not null and ${subscriptions.currentPeriodEnd} > ${now})::int`,
      seats: sql<number>`coalesce(sum(${subscriptions.seats}) filter (where ${subscriptions.organizationId} is not null and ${subscriptions.currentPeriodEnd} > ${now}), 0)::int`,
    })
    .from(subscriptions)
  return row
}
