import { and, desc, eq, ilike, inArray, ne, or, sql, type SQL } from 'drizzle-orm'
import { z } from 'zod'
import sanitizeHtml from 'sanitize-html'
import { db } from '@/lib/db'
import { auditLogs, courses, enrollments, orderItems, reviews, users, type Course, type CourseLevel, type Role } from '@/lib/db/schema'
import { curriculumSchema, allLectures, parseStoredCurriculum, toPublicOutline, type Curriculum } from '@/lib/validation/curriculum'
import { isAllowedMediaUrl } from '@/lib/media'
import { submissionProblems as pureSubmissionProblems } from '@/lib/validation/course-rules'
import { MAX_PRICE_MINOR } from '@/lib/money'
import { randomToken } from '@/lib/auth/crypto'
import { env } from '@/lib/env'
import { ServiceError } from './errors'
import { notify, notifyAdmins } from './notifications'

import { CATEGORIES, LEVEL_LABELS, type CourseCard } from '@/lib/course-meta'
export { CATEGORIES, LEVEL_LABELS, type CourseCard }

export { SUBMISSION_RULES } from '@/lib/validation/course-rules'

const optionalMedia = z
  .union([z.string().trim().refine(isAllowedMediaUrl, 'Upload this file through Grove'), z.literal(''), z.null()])
  .optional()
  .transform((v) => v || null)

export const courseDraftSchema = z.object({
  title: z.string().trim().max(120).default(''),
  subtitle: z.string().trim().max(200).default(''),
  description: z.string().trim().max(10_000).default(''),
  language: z.string().trim().min(1).max(40).default('English'),
  category: z.union([z.enum(CATEGORIES), z.literal('')]).default(''),
  primaryTopic: z.string().trim().max(80).default(''),
  level: z.enum(['beginner', 'intermediate', 'advanced', 'all']).default('all'),
  thumbnailUrl: optionalMedia,
  promoVideoUrl: optionalMedia,
  priceAmount: z
    .number()
    .int()
    .min(0)
    .max(MAX_PRICE_MINOR)
    .refine((v) => v === 0 || v >= 50_000, 'Paid courses must cost at least ₦500')
    .default(0),
  inSubscription: z.boolean().default(false),
  objectives: z.array(z.string().trim().max(160)).max(20).default([]),
  prerequisites: z.array(z.string().trim().max(160)).max(20).default([]),
  curriculum: curriculumSchema.default([]),
  welcomeMessage: z.string().trim().max(2000).default(''),
  congratsMessage: z.string().trim().max(2000).default(''),
})

export type CourseDraftInput = z.input<typeof courseDraftSchema>

const ARTICLE_SANITIZE: sanitizeHtml.IOptions = {
  allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'a', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'h1', 'h2', 'h3', 'h4', 'img', 'hr', 'span'],
  allowedAttributes: { a: ['href', 'target', 'rel'], img: ['src', 'alt'], span: ['class'], code: ['class'], pre: ['class'] },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: { img: ['https'] },
  transformTags: { a: sanitizeHtml.simpleTransform('a', { target: '_blank', rel: 'noopener noreferrer nofollow' }) },
}

export function sanitizeArticle(html: string): string {
  return sanitizeHtml(html, ARTICLE_SANITIZE)
}

function sanitizeCurriculum(curriculum: Curriculum): Curriculum {
  return curriculum.map((section) => ({
    ...section,
    items: section.items.map((lecture) => (lecture.content ? { ...lecture, content: sanitizeArticle(lecture.content) } : lecture)),
  }))
}

function slugify(title: string) {
  const base = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return `${base || 'course'}-${randomToken(3).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`
}

// ---------------------------------------------------------------------------
// Tutor workflow
// ---------------------------------------------------------------------------

export async function createDraft(instructorId: string): Promise<string> {
  const [course] = await db
    .insert(courses)
    .values({ instructorId, title: '', slug: `draft-${randomToken(9).toLowerCase()}` })
    .returning({ id: courses.id })
  return course.id
}

/** Loads a course for editing. Only the owner (or an admin) may edit. */
export async function getEditableCourse(user: { id: string; role: Role }, courseId: string): Promise<Course> {
  if (!z.uuid().safeParse(courseId).success) throw new ServiceError('Course not found.', 'not_found')
  const [course] = await db.select().from(courses).where(eq(courses.id, courseId))
  if (!course || (course.instructorId !== user.id && user.role !== 'admin')) throw new ServiceError('Course not found.', 'not_found')
  return { ...course, curriculum: parseStoredCurriculum(course.curriculum) }
}

export async function saveDraft(user: { id: string; role: Role }, courseId: string, input: unknown) {
  const course = await getEditableCourse(user, courseId)
  if (course.status === 'in_review') throw new ServiceError('This course is being reviewed. Withdraw it from review to make changes.', 'locked')
  const parsed = courseDraftSchema.safeParse(input)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw new ServiceError(`${issue.path.join(' › ') || 'Course'}: ${issue.message}`, 'invalid')
  }
  const data = parsed.data
  const [updated] = await db
    .update(courses)
    .set({
      title: data.title,
      subtitle: data.subtitle || null,
      description: data.description || null,
      language: data.language,
      category: data.category || null,
      primaryTopic: data.primaryTopic || null,
      level: data.level,
      thumbnailUrl: data.thumbnailUrl,
      promoVideoUrl: data.promoVideoUrl,
      priceAmount: data.priceAmount,
      inSubscription: data.inSubscription,
      objectives: data.objectives.filter(Boolean),
      prerequisites: data.prerequisites.filter(Boolean),
      curriculum: sanitizeCurriculum(data.curriculum),
      welcomeMessage: data.welcomeMessage || null,
      congratsMessage: data.congratsMessage || null,
      // A rejected course goes back to draft once the tutor starts fixing it.
      status: course.status === 'rejected' ? 'draft' : course.status,
    })
    .where(eq(courses.id, course.id))
    .returning({ updatedAt: courses.updatedAt, status: courses.status })
  return updated
}

/** Hard requirements: submission is blocked until all are met. */
export function submissionProblems(course: Pick<Course, 'title' | 'subtitle' | 'description' | 'category' | 'thumbnailUrl' | 'objectives' | 'prerequisites' | 'curriculum'>): string[] {
  return pureSubmissionProblems({ ...course, curriculum: parseStoredCurriculum(course.curriculum) }, (html) => sanitizeArticle(html).replace(/<[^>]+>/g, ''))
}

/** Bigram (Dice) similarity between two titles, 0..1. */
export function titleSimilarity(a: string, b: string): number {
  const grams = (s: string) => {
    const clean = s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    const out = new Map<string, number>()
    for (let i = 0; i < clean.length - 1; i++) {
      const g = clean.slice(i, i + 2)
      out.set(g, (out.get(g) ?? 0) + 1)
    }
    return out
  }
  const ga = grams(a)
  const gb = grams(b)
  let overlap = 0
  let total = 0
  for (const [g, n] of ga) {
    overlap += Math.min(n, gb.get(g) ?? 0)
    total += n
  }
  for (const n of gb.values()) total += n
  return total === 0 ? 0 : (2 * overlap) / total
}

async function moderate(text: string): Promise<boolean> {
  const config = env.openai
  if (!config) return true
  try {
    const res = await fetch('https://api.openai.com/v1/moderations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'omni-moderation-latest', input: text.slice(0, 20_000) }),
      signal: AbortSignal.timeout(15_000),
    })
    if (!res.ok) return true // Moderation is advisory; a human still reviews every course.
    const data = (await res.json()) as { results?: { flagged?: boolean }[] }
    return !data.results?.[0]?.flagged
  } catch {
    return true
  }
}

export async function submitForReview(user: { id: string; role: Role }, courseId: string) {
  const course = await getEditableCourse(user, courseId)
  if (course.status !== 'draft' && course.status !== 'rejected') throw new ServiceError('Only drafts can be submitted for review.')
  const problems = submissionProblems(course)
  if (problems.length) throw new ServiceError(`Before submitting: ${problems.slice(0, 5).join(' ')}${problems.length > 5 ? ` (+${problems.length - 5} more)` : ''}`, 'incomplete')

  const clean = await moderate([course.title, course.subtitle, course.description, course.welcomeMessage, course.congratsMessage].filter(Boolean).join('\n'))
  if (!clean) throw new ServiceError('Some of this course’s text appears to break our community guidelines. Please revise it.', 'moderation')

  // Advisory signals for the human reviewer.
  const flags: string[] = []
  let score = 60
  const others = await db.select({ title: courses.title }).from(courses).where(and(ne(courses.instructorId, course.instructorId), inArray(courses.status, ['published', 'in_review'])))
  const closest = others.map((o) => ({ title: o.title, score: titleSimilarity(course.title, o.title) })).sort((a, b) => b.score - a.score)[0]
  if (closest && closest.score > 0.8) {
    flags.push(`Title is very similar to “${closest.title}”`)
    score -= 40
  } else score += 15
  if (course.promoVideoUrl) score += 10
  else flags.push('No promo video')
  const [instructor] = await db.select({ avatarUrl: users.avatarUrl, bio: users.bio }).from(users).where(eq(users.id, course.instructorId))
  if (instructor?.avatarUrl && instructor.bio) score += 15
  else flags.push('Instructor profile is incomplete (photo or bio missing)')

  const slug = course.publishedAt ? course.slug : slugify(course.title)
  await db
    .update(courses)
    .set({ status: 'in_review', submittedAt: new Date(), qualityScore: Math.max(0, Math.min(100, score)), reviewFlags: flags, rejectionReason: null, slug })
    .where(eq(courses.id, course.id))
  await notifyAdmins({ title: 'Course awaiting review', message: `“${course.title}” was submitted for review.`, link: '/admin/review' })
}

export async function withdrawFromReview(user: { id: string; role: Role }, courseId: string) {
  const course = await getEditableCourse(user, courseId)
  if (course.status !== 'in_review') return
  await db.update(courses).set({ status: 'draft' }).where(eq(courses.id, course.id))
}

export async function setArchived(user: { id: string; role: Role }, courseId: string, archived: boolean) {
  const course = await getEditableCourse(user, courseId)
  if (archived && course.status !== 'published') throw new ServiceError('Only published courses can be unpublished.')
  if (!archived && course.status !== 'archived') return
  // Restoring returns the course to draft; it must be reviewed again before going live.
  await db.update(courses).set({ status: archived ? 'archived' : 'draft' }).where(eq(courses.id, course.id))
}

export async function deleteCourse(user: { id: string; role: Role }, courseId: string) {
  const course = await getEditableCourse(user, courseId)
  const [sold] = await db.select({ id: orderItems.id }).from(orderItems).where(eq(orderItems.courseId, course.id)).limit(1)
  const [enrolled] = await db.select({ id: enrollments.id }).from(enrollments).where(eq(enrollments.courseId, course.id)).limit(1)
  if (sold || enrolled) throw new ServiceError('This course has students, so it can’t be deleted. Unpublish it instead.')
  await db.delete(courses).where(eq(courses.id, course.id))
}

// ---------------------------------------------------------------------------
// Admin review
// ---------------------------------------------------------------------------

export async function decideCourse(adminId: string, courseId: string, decision: 'approve' | 'reject', reason?: string) {
  const note = reason?.trim().slice(0, 2000)
  if (decision === 'reject' && !note) throw new ServiceError('Tell the tutor what to fix.', 'invalid', { reason: ['Required when rejecting'] })
  await db.transaction(async (tx) => {
    const [course] = await tx
      .update(courses)
      .set(
        decision === 'approve'
          ? { status: 'published', publishedAt: sql`coalesce(${courses.publishedAt}, now())`, rejectionReason: null }
          : { status: 'rejected', rejectionReason: note },
      )
      .where(and(eq(courses.id, courseId), eq(courses.status, 'in_review')))
      .returning()
    if (!course) throw new ServiceError('This course is no longer awaiting review.')
    await tx.insert(auditLogs).values({ actorId: adminId, action: `course.${decision}`, targetType: 'course', targetId: courseId, metadata: note ? { reason: note } : {} })
    await notify(
      decision === 'approve'
        ? { userId: course.instructorId, type: 'success', title: 'Your course is live', message: `“${course.title}” was approved and is now in the catalog.`, link: `/courses/${course.slug}` }
        : { userId: course.instructorId, type: 'warning', title: 'Changes requested', message: `“${course.title}” needs changes: ${note}`, link: `/studio/courses/${course.id}/edit` },
      tx,
    )
  })
}

export async function adminUnpublish(adminId: string, courseId: string, reason: string) {
  const [course] = await db.update(courses).set({ status: 'archived' }).where(and(eq(courses.id, courseId), eq(courses.status, 'published'))).returning()
  if (!course) throw new ServiceError('Course is not published.')
  await db.insert(auditLogs).values({ actorId: adminId, action: 'course.unpublish', targetType: 'course', targetId: courseId, metadata: { reason } })
  await notify({ userId: course.instructorId, type: 'warning', title: 'Course unpublished', message: `“${course.title}” was unpublished by Grove: ${reason}` })
}

// ---------------------------------------------------------------------------
// Public catalog
// ---------------------------------------------------------------------------

const lectureCountSql = sql<number>`(select coalesce(sum(jsonb_array_length(coalesce(s->'items', '[]'::jsonb))), 0)::int from jsonb_array_elements(${courses.curriculum}) s)`
// Drizzle prints a bare "id" for single-table selects, which inside a correlated subquery would bind
// to the subquery's own table. Always reference the outer course explicitly.
const COURSE_ID = sql.raw('"courses"."id"')
const ratingSql = sql<number | null>`(select round(avg(r.rating)::numeric, 1)::float from ${reviews} r where r.course_id = ${COURSE_ID})`
const reviewCountSql = sql<number>`(select count(*)::int from ${reviews} r where r.course_id = ${COURSE_ID})`
const studentCountSql = sql<number>`(select count(*)::int from ${enrollments} e where e.course_id = ${COURSE_ID})`

export const cardFields = {
  id: courses.id,
  slug: courses.slug,
  title: courses.title,
  subtitle: courses.subtitle,
  category: courses.category,
  level: courses.level,
  thumbnailUrl: courses.thumbnailUrl,
  priceAmount: courses.priceAmount,
  currency: courses.currency,
  publishedAt: courses.publishedAt,
  instructorName: users.fullName,
  lectureCount: lectureCountSql,
  rating: ratingSql,
  reviewCount: reviewCountSql,
  studentCount: studentCountSql,
}

export type CatalogQuery = { q?: string; category?: string; level?: string; price?: 'free' | 'paid'; plus?: boolean; sort?: 'newest' | 'popular' | 'rating' | 'price_low' }

export async function listPublishedCourses(query: CatalogQuery = {}, limit = 48): Promise<CourseCard[]> {
  const conditions: SQL[] = [eq(courses.status, 'published')]
  const q = query.q?.trim().slice(0, 100)
  if (q) {
    const pattern = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`
    // Exact substring matches, plus fuzzy title matches so small typos ("photoshp") still find courses.
    conditions.push(
      or(ilike(courses.title, pattern), ilike(courses.subtitle, pattern), ilike(courses.category, pattern), ilike(users.fullName, pattern), ilike(courses.primaryTopic, pattern), sql`word_similarity(${q}, ${courses.title}) > 0.4`)!,
    )
  }
  if (query.plus) conditions.push(eq(courses.inSubscription, true))
  if (query.category && (CATEGORIES as readonly string[]).includes(query.category)) conditions.push(eq(courses.category, query.category))
  if (query.level && query.level in LEVEL_LABELS) conditions.push(eq(courses.level, query.level as CourseLevel))
  if (query.price === 'free') conditions.push(eq(courses.priceAmount, 0))
  if (query.price === 'paid') conditions.push(sql`${courses.priceAmount} > 0`)
  const order =
    query.sort === 'popular'
      ? [desc(studentCountSql), desc(courses.publishedAt)]
      : query.sort === 'rating'
        ? [sql`${ratingSql} desc nulls last`, desc(reviewCountSql)]
        : query.sort === 'price_low'
          ? [courses.priceAmount, desc(courses.publishedAt)]
          : q
            ? [desc(sql`word_similarity(${q}, ${courses.title})`), desc(studentCountSql)]
            : [desc(courses.publishedAt)]
  return db
    .select(cardFields)
    .from(courses)
    .innerJoin(users, eq(users.id, courses.instructorId))
    .where(and(...conditions))
    .orderBy(...order)
    .limit(limit)
}

export async function listCategoriesWithCounts() {
  return db
    .select({ category: courses.category, count: sql<number>`count(*)::int` })
    .from(courses)
    .where(and(eq(courses.status, 'published'), sql`${courses.category} is not null`))
    .groupBy(courses.category)
    .orderBy(desc(sql`count(*)`))
}

/** Recent 4–5 star reviews with a written comment, on published courses — homepage social proof. */
export async function listFeaturedReviews(limit = 6) {
  return db
    .select({ id: reviews.id, rating: reviews.rating, comment: reviews.comment, learnerName: users.fullName, courseTitle: courses.title, courseSlug: courses.slug })
    .from(reviews)
    .innerJoin(courses, eq(courses.id, reviews.courseId))
    .innerJoin(users, eq(users.id, reviews.userId))
    .where(and(eq(courses.status, 'published'), sql`${reviews.rating} >= 4`, sql`length(trim(${reviews.comment})) >= 40`))
    .orderBy(desc(reviews.rating), desc(reviews.createdAt))
    .limit(limit)
}

export type Suggestion = { kind: 'course' | 'category' | 'instructor'; label: string; href: string; sub?: string }

/** Search-as-you-type: a few courses, categories and instructors, tolerant of small typos. */
export async function suggest(rawQ: string): Promise<Suggestion[]> {
  const q = rawQ.trim().slice(0, 60)
  if (q.length < 2) return []
  const pattern = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`
  const courseRows = await db
    .select({ title: courses.title, slug: courses.slug, instructor: users.fullName })
    .from(courses)
    .innerJoin(users, eq(users.id, courses.instructorId))
    .where(and(eq(courses.status, 'published'), or(ilike(courses.title, pattern), sql`word_similarity(${q}, ${courses.title}) > 0.35`)))
    .orderBy(desc(sql`word_similarity(${q}, ${courses.title})`), desc(studentCountSql))
    .limit(6)
  const instructorRows = await db
    .selectDistinct({ id: users.id, name: users.fullName })
    .from(users)
    .innerJoin(courses, and(eq(courses.instructorId, users.id), eq(courses.status, 'published')))
    .where(or(ilike(users.fullName, pattern), sql`word_similarity(${q}, ${users.fullName}) > 0.5`))
    .limit(3)
  const lower = q.toLowerCase()
  const categoryRows = CATEGORIES.filter((c) => c.toLowerCase().includes(lower)).slice(0, 3)
  return [
    ...courseRows.map((c) => ({ kind: 'course' as const, label: c.title, href: `/courses/${c.slug}`, sub: c.instructor })),
    ...categoryRows.map((c) => ({ kind: 'category' as const, label: c, href: `/courses?category=${encodeURIComponent(c)}` })),
    ...instructorRows.map((i) => ({ kind: 'instructor' as const, label: i.name, href: `/instructors/${i.id}`, sub: 'Instructor' })),
  ]
}

/** "Students also bought": other courses most often owned by this course's learners. */
export async function listAlsoBought(courseId: string, limit = 6): Promise<CourseCard[]> {
  const ranked = await db.execute<{ course_id: string }>(sql`
    select e2.course_id
    from ${enrollments} e1
    join ${enrollments} e2 on e2.user_id = e1.user_id and e2.course_id <> e1.course_id
    join ${courses} c on c.id = e2.course_id and c.status = 'published'
    where e1.course_id = ${courseId}
    group by e2.course_id
    order by count(*) desc
    limit ${limit}`)
  const ids = ranked.rows.map((r) => r.course_id)
  if (ids.length === 0) return []
  const rows = await db.select(cardFields).from(courses).innerJoin(users, eq(users.id, courses.instructorId)).where(inArray(courses.id, ids))
  return ids.map((id) => rows.find((r) => r.id === id)).filter((r): r is CourseCard => Boolean(r))
}

export async function listMoreFromInstructor(instructorId: string, excludeCourseId: string | null, limit = 3): Promise<CourseCard[]> {
  const conditions = [eq(courses.instructorId, instructorId), eq(courses.status, 'published')]
  if (excludeCourseId) conditions.push(ne(courses.id, excludeCourseId))
  return db.select(cardFields).from(courses).innerJoin(users, eq(users.id, courses.instructorId)).where(and(...conditions)).orderBy(desc(studentCountSql)).limit(limit)
}

/** Public instructor profile with aggregate stats across their published courses. */
export async function getInstructorProfile(instructorId: string) {
  if (!z.uuid().safeParse(instructorId).success) return null
  const [user] = await db
    .select({ id: users.id, fullName: users.fullName, avatarUrl: users.avatarUrl, headline: users.headline, bio: users.bio, socialTwitter: users.socialTwitter, socialLinkedin: users.socialLinkedin, socialInstagram: users.socialInstagram, socialYoutube: users.socialYoutube, website: users.website })
    .from(users)
    .where(eq(users.id, instructorId))
  if (!user) return null
  const courseList = await listMoreFromInstructor(instructorId, null, 50)
  if (courseList.length === 0) return null
  const [stats] = await db
    .select({
      students: sql<number>`count(distinct ${enrollments.userId})::int`,
      reviews: sql<number>`(select count(*)::int from ${reviews} r join ${courses} c on c.id = r.course_id where c.instructor_id = ${instructorId} and c.status = 'published')`,
      rating: sql<number | null>`(select round(avg(r.rating)::numeric, 1)::float from ${reviews} r join ${courses} c on c.id = r.course_id where c.instructor_id = ${instructorId} and c.status = 'published')`,
    })
    .from(enrollments)
    .innerJoin(courses, eq(courses.id, enrollments.courseId))
    .where(and(eq(courses.instructorId, instructorId), eq(courses.status, 'published')))
  return { user, courses: courseList, students: stats?.students ?? 0, reviewCount: stats?.reviews ?? 0, rating: stats?.rating ?? null }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Public course page data. Lecture media is stripped except for free previews. */
export async function getPublicCourse(slugOrId: string) {
  const where = UUID_RE.test(slugOrId) ? eq(courses.id, slugOrId) : eq(courses.slug, slugOrId)
  const [row] = await db
    .select({
      course: courses,
      instructor: { id: users.id, fullName: users.fullName, avatarUrl: users.avatarUrl, headline: users.headline, bio: users.bio, socialTwitter: users.socialTwitter, socialLinkedin: users.socialLinkedin, socialInstagram: users.socialInstagram, socialYoutube: users.socialYoutube, website: users.website },
      rating: ratingSql,
      reviewCount: reviewCountSql,
      studentCount: studentCountSql,
    })
    .from(courses)
    .innerJoin(users, eq(users.id, courses.instructorId))
    .where(and(where, eq(courses.status, 'published')))
  if (!row) return null
  const curriculum = parseStoredCurriculum(row.course.curriculum)
  const recentReviews = await db
    .select({ id: reviews.id, rating: reviews.rating, comment: reviews.comment, createdAt: reviews.createdAt, authorName: users.fullName, authorAvatar: users.avatarUrl })
    .from(reviews)
    .innerJoin(users, eq(users.id, reviews.userId))
    .where(eq(reviews.courseId, row.course.id))
    .orderBy(desc(reviews.createdAt))
    .limit(12)
  const breakdown = await db
    .select({ rating: reviews.rating, count: sql<number>`count(*)::int` })
    .from(reviews)
    .where(eq(reviews.courseId, row.course.id))
    .groupBy(reviews.rating)
  const ratingBreakdown = [5, 4, 3, 2, 1].map((stars) => ({ stars, count: breakdown.find((b) => b.rating === stars)?.count ?? 0 }))
  const totalSeconds = allLectures(curriculum).reduce((n, l) => n + (l.durationSeconds ?? 0), 0)
  const { curriculum: _private, ...publicCourse } = row.course
  void _private
  return {
    ratingBreakdown,
    totalSeconds,
    course: publicCourse,
    outline: toPublicOutline(curriculum),
    lectureCount: allLectures(curriculum).length,
    instructor: row.instructor,
    rating: row.rating,
    reviewCount: row.reviewCount,
    studentCount: row.studentCount,
    reviews: recentReviews,
  }
}

export async function listInstructorCourses(instructorId: string) {
  return db
    .select({
      id: courses.id,
      slug: courses.slug,
      title: courses.title,
      status: courses.status,
      priceAmount: courses.priceAmount,
      currency: courses.currency,
      thumbnailUrl: courses.thumbnailUrl,
      rejectionReason: courses.rejectionReason,
      updatedAt: courses.updatedAt,
      lectureCount: lectureCountSql,
      rating: ratingSql,
      reviewCount: reviewCountSql,
      studentCount: studentCountSql,
      earnings: sql<number>`(select coalesce(sum(oi.instructor_amount), 0)::int from order_items oi join orders o on o.id = oi.order_id where oi.course_id = ${COURSE_ID} and o.status = 'paid')`,
    })
    .from(courses)
    .where(eq(courses.instructorId, instructorId))
    .orderBy(desc(courses.updatedAt))
}

export async function listReviewQueue() {
  return db
    .select({ course: courses, instructorName: users.fullName, instructorEmail: users.email, lectureCount: lectureCountSql })
    .from(courses)
    .innerJoin(users, eq(users.id, courses.instructorId))
    .where(eq(courses.status, 'in_review'))
    .orderBy(courses.submittedAt)
}
