import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { assignmentSubmissions, courseAnnouncements, courseAnswers, courseQuestions, courses, enrollments, users, type Role } from '@/lib/db/schema'
import { allLectures, parseStoredCurriculum } from '@/lib/validation/curriculum'
import { isSafeExternalUrl } from '@/lib/media'
import { env } from '@/lib/env'
import { sendEmail } from '@/lib/email'
import { ServiceError } from './errors'
import { notify } from './notifications'
import { getEntitledEnrollment } from './subscriptions'

type Viewer = { id: string; role: Role }

/** Enrolled learners, the instructor and admins can take part in a course's Q&A and assignments. */
async function courseRole(viewer: Viewer, courseId: string) {
  if (!z.uuid().safeParse(courseId).success) throw new ServiceError('Course not found.', 'not_found')
  const [course] = await db.select({ id: courses.id, instructorId: courses.instructorId, title: courses.title, slug: courses.slug, curriculum: courses.curriculum }).from(courses).where(eq(courses.id, courseId))
  if (!course) throw new ServiceError('Course not found.', 'not_found')
  if (course.instructorId === viewer.id) return { course, role: 'instructor' as const }
  if (viewer.role === 'admin') return { course, role: 'admin' as const }
  if (await getEntitledEnrollment(viewer.id, courseId)) return { course, role: 'learner' as const }
  throw new ServiceError('Enrol in this course to join the discussion.', 'forbidden')
}

// ---------------------------------------------------------------------------
// Q&A
// ---------------------------------------------------------------------------

const questionSchema = z.object({
  title: z.string().trim().min(5, 'Give your question a short title (5+ characters)').max(200),
  body: z.string().trim().max(5000).default(''),
  lectureId: z.string().trim().max(64).nullable().optional(),
})

export async function askQuestion(viewer: Viewer, courseId: string, input: unknown) {
  const { course } = await courseRole(viewer, courseId)
  const parsed = questionSchema.safeParse(input)
  if (!parsed.success) throw new ServiceError(parsed.error.issues[0].message, 'invalid')
  const lectureId = parsed.data.lectureId && allLectures(parseStoredCurriculum(course.curriculum)).some((l) => l.id === parsed.data.lectureId) ? parsed.data.lectureId : null
  const [q] = await db.insert(courseQuestions).values({ courseId, lectureId, userId: viewer.id, title: parsed.data.title, body: parsed.data.body }).returning()
  if (course.instructorId !== viewer.id) {
    await notify({ userId: course.instructorId, title: 'New question', message: `“${q.title}” in ${course.title}`, link: '/studio/questions' })
  }
  return q
}

export async function answerQuestion(viewer: Viewer, questionId: string, rawBody: unknown) {
  if (!z.uuid().safeParse(questionId).success) throw new ServiceError('Question not found.')
  const [q] = await db.select().from(courseQuestions).where(eq(courseQuestions.id, questionId))
  if (!q) throw new ServiceError('Question not found.', 'not_found')
  const { course, role } = await courseRole(viewer, q.courseId)
  const body = z.string().trim().min(2, 'Write an answer').max(5000).safeParse(rawBody)
  if (!body.success) throw new ServiceError(body.error.issues[0].message, 'invalid')
  await db.insert(courseAnswers).values({ questionId, userId: viewer.id, body: body.data })
  await db.update(courseQuestions).set({ updatedAt: new Date() }).where(eq(courseQuestions.id, questionId))
  if (q.userId !== viewer.id) {
    await notify({ userId: q.userId, title: role === 'instructor' ? 'Your instructor answered' : 'New answer to your question', message: `“${q.title}” in ${course.title}`, link: `/learn/${course.slug}${q.lectureId ? `?lecture=${q.lectureId}` : ''}` })
  }
}

export async function deleteQuestion(viewer: Viewer, questionId: string) {
  if (!z.uuid().safeParse(questionId).success) throw new ServiceError('Question not found.')
  const [q] = await db.select({ q: courseQuestions, instructorId: courses.instructorId }).from(courseQuestions).innerJoin(courses, eq(courses.id, courseQuestions.courseId)).where(eq(courseQuestions.id, questionId))
  if (!q || (q.q.userId !== viewer.id && q.instructorId !== viewer.id && viewer.role !== 'admin')) throw new ServiceError('Question not found.', 'not_found')
  await db.delete(courseQuestions).where(eq(courseQuestions.id, questionId))
}

export type QuestionThread = Awaited<ReturnType<typeof listQuestions>>[number]

export async function listQuestions(viewer: Viewer, courseId: string, opts: { lectureId?: string | null; q?: string } = {}) {
  const { course } = await courseRole(viewer, courseId)
  const conditions = [eq(courseQuestions.courseId, courseId)]
  if (opts.lectureId) conditions.push(eq(courseQuestions.lectureId, opts.lectureId))
  const search = opts.q?.trim().slice(0, 100)
  if (search) conditions.push(sql`(${courseQuestions.title} ilike ${`%${search}%`} or ${courseQuestions.body} ilike ${`%${search}%`})`)
  const questions = await db
    .select({ id: courseQuestions.id, title: courseQuestions.title, body: courseQuestions.body, lectureId: courseQuestions.lectureId, createdAt: courseQuestions.createdAt, userId: courseQuestions.userId, authorName: users.fullName, authorAvatar: users.avatarUrl })
    .from(courseQuestions)
    .innerJoin(users, eq(users.id, courseQuestions.userId))
    .where(and(...conditions))
    .orderBy(desc(courseQuestions.updatedAt))
    .limit(50)
  const answers = questions.length
    ? await db
        .select({ id: courseAnswers.id, questionId: courseAnswers.questionId, body: courseAnswers.body, createdAt: courseAnswers.createdAt, userId: courseAnswers.userId, authorName: users.fullName, authorAvatar: users.avatarUrl })
        .from(courseAnswers)
        .innerJoin(users, eq(users.id, courseAnswers.userId))
        .where(inArray(courseAnswers.questionId, questions.map((q) => q.id)))
        .orderBy(courseAnswers.createdAt)
    : []
  return questions.map((q) => ({
    ...q,
    mine: q.userId === viewer.id,
    answers: answers.filter((a) => a.questionId === q.id).map((a) => ({ ...a, isInstructor: a.userId === course.instructorId })),
  }))
}

/** The instructor's Q&A inbox across all their courses. */
export async function listInstructorQuestions(viewer: Viewer, filter: 'unanswered' | 'all' = 'unanswered') {
  const answeredByInstructor = sql`exists (select 1 from ${courseAnswers} a where a.question_id = ${courseQuestions.id} and a.user_id = ${courses.instructorId})`
  const rows = await db
    .select({ id: courseQuestions.id, title: courseQuestions.title, body: courseQuestions.body, lectureId: courseQuestions.lectureId, createdAt: courseQuestions.createdAt, courseId: courses.id, courseTitle: courses.title, courseSlug: courses.slug, authorName: users.fullName, answered: sql<boolean>`${answeredByInstructor}` })
    .from(courseQuestions)
    .innerJoin(courses, eq(courses.id, courseQuestions.courseId))
    .innerJoin(users, eq(users.id, courseQuestions.userId))
    .where(and(viewer.role === 'admin' ? sql`true` : eq(courses.instructorId, viewer.id), filter === 'unanswered' ? sql`not ${answeredByInstructor}` : sql`true`))
    .orderBy(desc(courseQuestions.createdAt))
    .limit(100)
  return rows
}

// ---------------------------------------------------------------------------
// Announcements
// ---------------------------------------------------------------------------

const announcementSchema = z.object({
  courseId: z.uuid('Choose a course'),
  title: z.string().trim().min(3, 'Add a title').max(150),
  body: z.string().trim().min(10, 'Write a little more (10+ characters)').max(5000),
  sendEmail: z.coerce.boolean().default(true),
})

export async function postAnnouncement(viewer: Viewer, input: unknown) {
  const parsed = announcementSchema.safeParse(input)
  if (!parsed.success) throw new ServiceError(parsed.error.issues[0].message, 'invalid')
  const { courseId, title, body } = parsed.data
  const { course, role } = await courseRole(viewer, courseId)
  if (role !== 'instructor' && role !== 'admin') throw new ServiceError('Only the instructor can post announcements.', 'forbidden')
  const [recent] = await db.select({ id: courseAnnouncements.id }).from(courseAnnouncements).where(and(eq(courseAnnouncements.courseId, courseId), sql`${courseAnnouncements.createdAt} > now() - interval '1 hour'`)).limit(1)
  if (recent) throw new ServiceError('You posted an announcement for this course in the last hour. Please wait a little before sending another.')
  await db.insert(courseAnnouncements).values({ courseId, authorId: viewer.id, title, body })
  const learners = await db
    .select({ id: users.id, email: users.email, prefs: users.preferences })
    .from(enrollments)
    .innerJoin(users, eq(users.id, enrollments.userId))
    .where(eq(enrollments.courseId, courseId))
  const link = `/learn/${course.slug}?tab=announcements`
  await notify(learners.map((l) => ({ userId: l.id, title: `Announcement: ${title}`, message: course.title, link })))
  if (parsed.data.sendEmail) {
    for (const l of learners) {
      if (l.prefs?.emailCourseUpdates === false) continue
      await sendEmail({ to: l.email, subject: `${course.title}: ${title}`, title, paragraphs: [...body.split(/\n{2,}/).slice(0, 10), `— from your instructor in “${course.title}”`], action: { label: 'Open the course', url: `${env.appUrl}${link}` } })
    }
  }
  return learners.length
}

export async function listAnnouncements(courseId: string) {
  return db
    .select({ id: courseAnnouncements.id, title: courseAnnouncements.title, body: courseAnnouncements.body, createdAt: courseAnnouncements.createdAt, authorName: users.fullName })
    .from(courseAnnouncements)
    .innerJoin(users, eq(users.id, courseAnnouncements.authorId))
    .where(eq(courseAnnouncements.courseId, courseId))
    .orderBy(desc(courseAnnouncements.createdAt))
    .limit(30)
}

export async function listInstructorAnnouncements(viewer: Viewer) {
  return db
    .select({ id: courseAnnouncements.id, title: courseAnnouncements.title, createdAt: courseAnnouncements.createdAt, courseTitle: courses.title })
    .from(courseAnnouncements)
    .innerJoin(courses, eq(courses.id, courseAnnouncements.courseId))
    .where(viewer.role === 'admin' ? sql`true` : eq(courses.instructorId, viewer.id))
    .orderBy(desc(courseAnnouncements.createdAt))
    .limit(50)
}

// ---------------------------------------------------------------------------
// Assignments
// ---------------------------------------------------------------------------

const submissionSchema = z.object({
  body: z.string().trim().min(10, 'Describe your work (10+ characters)').max(10_000),
  link: z
    .string()
    .trim()
    .max(500)
    .refine((v) => !v || isSafeExternalUrl(v), 'Links must start with https://')
    .transform((v) => v || null)
    .default(''),
})

export async function submitAssignment(viewer: Viewer, courseId: string, lectureId: string, input: unknown) {
  const { course, role } = await courseRole(viewer, courseId)
  if (role !== 'learner') throw new ServiceError('Only enrolled learners submit assignments.', 'forbidden')
  const lecture = allLectures(parseStoredCurriculum(course.curriculum)).find((l) => l.id === lectureId)
  if (!lecture || lecture.type !== 'assignment') throw new ServiceError('Assignment not found.', 'not_found')
  const parsed = submissionSchema.safeParse(input)
  if (!parsed.success) throw new ServiceError(parsed.error.issues[0].message, 'invalid')
  const [existing] = await db.select({ id: assignmentSubmissions.id }).from(assignmentSubmissions).where(and(eq(assignmentSubmissions.userId, viewer.id), eq(assignmentSubmissions.courseId, courseId), eq(assignmentSubmissions.lectureId, lectureId)))
  await db
    .insert(assignmentSubmissions)
    .values({ courseId, lectureId, userId: viewer.id, body: parsed.data.body, link: parsed.data.link })
    .onConflictDoUpdate({ target: [assignmentSubmissions.userId, assignmentSubmissions.courseId, assignmentSubmissions.lectureId], set: { body: parsed.data.body, link: parsed.data.link, updatedAt: new Date() } })
  if (!existing) await notify({ userId: course.instructorId, title: 'New assignment submission', message: `“${lecture.title}” in ${course.title}`, link: '/studio/assignments' })
}

export async function getMySubmission(userId: string, courseId: string, lectureId: string) {
  const [row] = await db.select().from(assignmentSubmissions).where(and(eq(assignmentSubmissions.userId, userId), eq(assignmentSubmissions.courseId, courseId), eq(assignmentSubmissions.lectureId, lectureId)))
  return row ?? null
}

export async function listInstructorSubmissions(viewer: Viewer, filter: 'pending' | 'all' = 'pending') {
  const rows = await db
    .select({ submission: assignmentSubmissions, courseTitle: courses.title, curriculum: courses.curriculum, learnerName: users.fullName, learnerEmail: users.email })
    .from(assignmentSubmissions)
    .innerJoin(courses, eq(courses.id, assignmentSubmissions.courseId))
    .innerJoin(users, eq(users.id, assignmentSubmissions.userId))
    .where(and(viewer.role === 'admin' ? sql`true` : eq(courses.instructorId, viewer.id), filter === 'pending' ? isNull(assignmentSubmissions.feedbackAt) : sql`true`))
    .orderBy(desc(assignmentSubmissions.updatedAt))
    .limit(100)
  return rows.map(({ curriculum, ...r }) => ({ ...r, lectureTitle: allLectures(parseStoredCurriculum(curriculum)).find((l) => l.id === r.submission.lectureId)?.title ?? 'Assignment' }))
}

export async function giveFeedback(viewer: Viewer, submissionId: string, rawFeedback: unknown) {
  if (!z.uuid().safeParse(submissionId).success) throw new ServiceError('Submission not found.')
  const [row] = await db.select({ s: assignmentSubmissions, instructorId: courses.instructorId, title: courses.title, slug: courses.slug }).from(assignmentSubmissions).innerJoin(courses, eq(courses.id, assignmentSubmissions.courseId)).where(eq(assignmentSubmissions.id, submissionId))
  if (!row || (row.instructorId !== viewer.id && viewer.role !== 'admin')) throw new ServiceError('Submission not found.', 'not_found')
  const feedback = z.string().trim().min(5, 'Write some feedback (5+ characters)').max(5000).safeParse(rawFeedback)
  if (!feedback.success) throw new ServiceError(feedback.error.issues[0].message, 'invalid')
  await db.update(assignmentSubmissions).set({ feedback: feedback.data, feedbackBy: viewer.id, feedbackAt: new Date() }).where(eq(assignmentSubmissions.id, submissionId))
  await notify({ userId: row.s.userId, type: 'success', title: 'Feedback on your assignment', message: row.title, link: `/learn/${row.slug}?lecture=${row.s.lectureId}` })
}
