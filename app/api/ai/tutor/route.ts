import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { courses, enrollments } from '@/lib/db/schema'
import { getCurrentUser } from '@/lib/auth/session'
import { allLectures, parseStoredCurriculum } from '@/lib/validation/curriculum'
import { rateLimit } from '@/lib/rate-limit'
import { isSameOrigin } from '@/lib/http'
import { env } from '@/lib/env'

const bodySchema = z.object({
  courseId: z.uuid(),
  lectureId: z.string().max(64).optional(),
  message: z.string().trim().min(1).max(1000),
  history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(2000) })).max(8).default([]),
})

/** Course-aware study assistant. Only available to people with access to the course. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const config = env.openai
  if (!config) return NextResponse.json({ error: 'The AI tutor is not available right now.' }, { status: 503 })
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Sign in to use the AI tutor.' }, { status: 401 })
  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Your message could not be read.' }, { status: 400 })
  const { courseId, lectureId, message, history } = parsed.data

  const [course] = await db.select({ title: courses.title, instructorId: courses.instructorId, curriculum: courses.curriculum }).from(courses).where(eq(courses.id, courseId))
  if (!course) return NextResponse.json({ error: 'Course not found.' }, { status: 404 })
  if (course.instructorId !== user.id && user.role !== 'admin') {
    const [enrolled] = await db.select({ id: enrollments.id }).from(enrollments).where(and(eq(enrollments.userId, user.id), eq(enrollments.courseId, courseId)))
    if (!enrolled) return NextResponse.json({ error: 'Enrol in this course to use the AI tutor.' }, { status: 403 })
  }
  if (!(await rateLimit(`ai:${user.id}`, 30, 3600))) return NextResponse.json({ error: 'You’ve reached the hourly limit for the AI tutor. Try again later.' }, { status: 429 })

  const lecture = lectureId ? allLectures(parseStoredCurriculum(course.curriculum)).find((l) => l.id === lectureId) : undefined
  const lectureText = lecture?.content ? lecture.content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 4000) : ''
  const system = [
    'You are the Grove AI Tutor, a patient study assistant for learners on Grove Connect, a Nigerian creator and technology learning platform.',
    `The learner is taking the course "${course.title}"${lecture ? ` and is on the lesson "${lecture.title}"` : ''}.`,
    lectureText ? `Lesson notes (for context, may be partial): ${lectureText}` : '',
    'Explain clearly and concisely, use simple examples, and encourage the learner to practise. If a question is unrelated to learning, steer back politely. Never claim to be the course instructor.',
  ]
    .filter(Boolean)
    .join('\n')

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: config.model, max_tokens: 600, temperature: 0.4, messages: [{ role: 'system', content: system }, ...history, { role: 'user', content: message }] }),
      signal: AbortSignal.timeout(30_000),
    })
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] }
    const reply = data.choices?.[0]?.message?.content?.trim()
    if (!res.ok || !reply) throw new Error(`OpenAI status ${res.status}`)
    return NextResponse.json({ reply })
  } catch (error) {
    console.error('AI tutor failed', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'The AI tutor couldn’t answer just now. Please try again.' }, { status: 502 })
  }
}
