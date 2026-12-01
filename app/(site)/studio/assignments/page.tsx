import { requireRole } from '@/lib/auth/session'
import { listInstructorSubmissions } from '@/lib/services/discussions'
import { isSafeExternalUrl } from '@/lib/media'
import { PageHeader, SubNav } from '@/components/app/page-header'
import { Badge, EmptyState } from '@/components/ui/misc'
import { FeedbackForm } from '@/components/studio/instructor-forms'

export const metadata = { title: 'Assignments' }

export default async function AssignmentsPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const user = await requireRole(['tutor'], '/studio/assignments')
  const { filter } = await searchParams
  const mode = filter === 'all' ? 'all' : 'pending'
  const submissions = await listInstructorSubmissions(user, mode)

  return (
    <>
      <PageHeader
        eyebrow="Tutor studio"
        title="Assignments"
        description="Work learners submit for the assignment lectures in your courses. Add an “Assignment” lecture in the course builder to set one."
      />
      <div className="mt-8">
        <SubNav label="Filter submissions" current={mode === 'all' ? '/studio/assignments?filter=all' : '/studio/assignments'} items={[{ href: '/studio/assignments', label: 'Needs feedback' }, { href: '/studio/assignments?filter=all', label: 'All submissions' }]} />
      </div>
      {submissions.length === 0 ? (
        <EmptyState className="mt-10" title={mode === 'pending' ? 'Nothing waiting for feedback' : 'No submissions yet'}>
          {mode === 'pending' ? 'You’ve reviewed every submission.' : 'Submissions appear here when learners complete an assignment lecture.'}
        </EmptyState>
      ) : (
        <ul className="mt-8 space-y-6">
          {submissions.map(({ submission: s, courseTitle, learnerName, learnerEmail, lectureTitle }) => (
            <li key={s.id} className="border hairline bg-coal p-6">
              <div className="flex flex-wrap items-center gap-2 text-xs text-mute">
                <span>{courseTitle}</span>
                <span aria-hidden>·</span>
                <span>{lectureTitle}</span>
                <span aria-hidden>·</span>
                <time dateTime={s.updatedAt.toISOString()}>{s.updatedAt.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</time>
                {s.feedbackAt && <Badge tone="grove">Reviewed</Badge>}
              </div>
              <p className="mt-3 font-semibold">
                {learnerName || learnerEmail}
              </p>
              <p className="mt-2 whitespace-pre-line leading-relaxed text-paper/85">{s.body}</p>
              {s.link && isSafeExternalUrl(s.link) && (
                <a href={s.link} target="_blank" rel="noopener noreferrer nofollow" className="mt-3 inline-block break-all text-sm text-grove-300 underline underline-offset-4">
                  {s.link}
                </a>
              )}
              <FeedbackForm submissionId={s.id} initial={s.feedback} />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
