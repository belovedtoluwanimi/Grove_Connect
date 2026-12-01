'use server'

import { assertUser } from '@/lib/auth/session'
import { runAction, type ActionResult } from '@/lib/services/errors'
import { rateLimit } from '@/lib/rate-limit'
import { ServiceError } from '@/lib/services/errors'
import { answerQuestion, askQuestion, deleteQuestion, getMySubmission, listQuestions, submitAssignment, type QuestionThread } from '@/lib/services/discussions'

export type QuestionDTO = Omit<QuestionThread, 'createdAt' | 'answers'> & {
  createdAt: string
  answers: (Omit<QuestionThread['answers'][number], 'createdAt'> & { createdAt: string })[]
}

function toDTO(q: QuestionThread): QuestionDTO {
  return { ...q, createdAt: q.createdAt.toISOString(), answers: q.answers.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() })) }
}

export async function listQuestionsAction(courseId: string, lectureId: string | null, q: string): Promise<ActionResult<QuestionDTO[]>> {
  return runAction(async () => {
    const user = await assertUser()
    const rows = await listQuestions(user, courseId, { lectureId, q })
    return { ok: true, data: rows.map(toDTO) }
  })
}

export async function askQuestionAction(courseId: string, input: { title: string; body: string; lectureId: string | null }): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser()
    if (!(await rateLimit(`qa-ask:${user.id}`, 20, 3600))) throw new ServiceError('You’ve asked a lot of questions recently. Please try again later.')
    await askQuestion(user, courseId, input)
    return { ok: true, message: 'Question posted.' }
  })
}

export async function answerQuestionAction(questionId: string, body: string): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser()
    if (!(await rateLimit(`qa-answer:${user.id}`, 60, 3600))) throw new ServiceError('Please slow down and try again later.')
    await answerQuestion(user, questionId, body)
    return { ok: true, message: 'Answer posted.' }
  })
}

export async function deleteQuestionAction(questionId: string): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser()
    await deleteQuestion(user, questionId)
    return { ok: true, message: 'Question deleted.' }
  })
}

export type SubmissionDTO = { body: string; link: string | null; feedback: string | null; feedbackAt: string | null; updatedAt: string }

export async function getMySubmissionAction(courseId: string, lectureId: string): Promise<ActionResult<SubmissionDTO | null>> {
  return runAction(async () => {
    const user = await assertUser()
    const s = await getMySubmission(user.id, courseId, lectureId)
    return { ok: true, data: s ? { body: s.body, link: s.link, feedback: s.feedback, feedbackAt: s.feedbackAt?.toISOString() ?? null, updatedAt: s.updatedAt.toISOString() } : null }
  })
}

export async function submitAssignmentAction(courseId: string, lectureId: string, input: { body: string; link: string }): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser()
    if (!(await rateLimit(`assignment:${user.id}`, 30, 3600))) throw new ServiceError('Please try again later.')
    await submitAssignment(user, courseId, lectureId, input)
    return { ok: true, message: 'Submitted. Your instructor will be notified.' }
  })
}
