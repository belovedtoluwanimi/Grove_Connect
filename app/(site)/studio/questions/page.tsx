import Link from 'next/link'
import { requireRole } from '@/lib/auth/session'
import { listInstructorQuestions } from '@/lib/services/discussions'
import { PageHeader, SubNav } from '@/components/app/page-header'
import { Badge, EmptyState } from '@/components/ui/misc'
import { AnswerForm } from '@/components/studio/instructor-forms'

export const metadata = { title: 'Q&A' }

export default async function QuestionsPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const user = await requireRole(['tutor'], '/studio/questions')
  const { filter } = await searchParams
  const mode = filter === 'all' ? 'all' : 'unanswered'
  const questions = await listInstructorQuestions(user, mode)

  return (
    <>
      <PageHeader eyebrow="Tutor studio" title="Q&A" description="Questions learners ask in your courses. Quick, helpful answers are one of the biggest drivers of good reviews." />
      <div className="mt-8">
        <SubNav label="Filter questions" current={mode === 'all' ? '/studio/questions?filter=all' : '/studio/questions'} items={[{ href: '/studio/questions', label: 'Needs an answer' }, { href: '/studio/questions?filter=all', label: 'All questions' }]} />
      </div>
      {questions.length === 0 ? (
        <EmptyState className="mt-10" title={mode === 'unanswered' ? 'You’re all caught up' : 'No questions yet'}>
          {mode === 'unanswered' ? 'Every question has an answer from you.' : 'Learners can ask questions from the course player.'}
        </EmptyState>
      ) : (
        <ul className="mt-8 space-y-6">
          {questions.map((q) => (
            <li key={q.id} className="border hairline bg-coal p-6">
              <div className="flex flex-wrap items-center gap-2 text-xs text-mute">
                <span>{q.courseTitle}</span>
                <span aria-hidden>·</span>
                <span>{q.authorName || 'A learner'}</span>
                <span aria-hidden>·</span>
                <time dateTime={q.createdAt.toISOString()}>{q.createdAt.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</time>
                {q.answered && <Badge tone="grove">Answered</Badge>}
              </div>
              <p className="mt-3 text-lg font-semibold">{q.title}</p>
              {q.body && <p className="mt-2 whitespace-pre-line leading-relaxed text-paper/80">{q.body}</p>}
              <Link href={`/learn/${q.courseSlug}${q.lectureId ? `?lecture=${q.lectureId}` : ''}`} className="mt-3 inline-block text-sm text-grove-300 underline underline-offset-4">
                Open in course player
              </Link>
              {!q.answered && <AnswerForm questionId={q.id} />}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
