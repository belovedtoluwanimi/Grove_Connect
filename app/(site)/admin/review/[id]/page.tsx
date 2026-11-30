import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Check } from 'lucide-react'
import { requireRole } from '@/lib/auth/session'
import { getEditableCourse, LEVEL_LABELS } from '@/lib/services/courses'
import { getUserSummary } from '@/lib/services/admin'
import { ServiceError } from '@/lib/services/errors'
import type { Lecture } from '@/lib/validation/curriculum'
import { PageHeader } from '@/components/app/page-header'
import { Avatar, Badge } from '@/components/ui/misc'
import { Notice } from '@/components/ui/notice'
import { CourseDecision } from '@/components/admin/forms'
import { formatDate } from '@/components/admin/table'
import { formatPrice } from '@/lib/money'

function LectureBody({ lecture }: { lecture: Lecture }) {
  return (
    <div className="space-y-4 pb-4 pt-2 text-sm">
      {lecture.videoUrl ? (
        <video src={lecture.videoUrl} controls preload="none" className="aspect-video w-full max-w-2xl bg-black">
          {lecture.captionUrl && <track kind="captions" src={lecture.captionUrl} label="Captions" />}
        </video>
      ) : (lecture.type === 'video' || lecture.type === 'video_slide') && <Notice tone="warning">No video attached.</Notice>}
      {lecture.slideUrl && (
        <a href={lecture.slideUrl} target="_blank" rel="noopener noreferrer" className="text-grove-300 underline underline-offset-4">
          Open slides
        </a>
      )}
      {lecture.content && <div className="prose-grove max-w-2xl" dangerouslySetInnerHTML={{ __html: lecture.content }} />}
      {lecture.quizData?.length ? (
        <ol className="list-decimal space-y-4 pl-5">
          {lecture.quizData.map((q) => (
            <li key={q.id}>
              <p className="font-medium">{q.question}</p>
              <ul className="mt-2 space-y-1">
                {q.options.map((o, i) => (
                  <li key={i} className={i === q.correctIndex ? 'flex items-center gap-2 text-grove-300' : 'pl-6 text-mute'}>
                    {i === q.correctIndex && <Check aria-label="Correct answer" className="size-4" />}
                    {o}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      ) : null}
      {lecture.resources.length > 0 && (
        <ul className="space-y-1">
          {lecture.resources.map((r) => (
            <li key={r.id}>
              <a href={r.url} target="_blank" rel="noopener noreferrer nofollow" className="text-grove-300 underline underline-offset-4">
                {r.title || r.url}
              </a>{' '}
              <span className="text-xs text-mute">({r.type})</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default async function ReviewCoursePage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireRole(['admin'], '/admin/review')
  const { id } = await params
  let course
  try {
    course = await getEditableCourse(admin, id)
  } catch (error) {
    if (error instanceof ServiceError) notFound()
    throw error
  }
  const instructor = await getUserSummary(course.instructorId)
  const lectureTotal = course.curriculum.reduce((n, s) => n + s.items.length, 0)
  return (
    <>
      <Link href="/admin/review" className="mt-6 inline-flex items-center gap-2 text-sm text-mute hover:text-paper">
        <ArrowLeft aria-hidden className="size-4" /> Review queue
      </Link>
      <PageHeader eyebrow={course.category ?? 'Uncategorised'} title={course.title || 'Untitled course'} description={course.subtitle} actions={<Badge tone={course.status === 'in_review' ? 'sun' : 'neutral'}>{course.status.replace('_', ' ')}</Badge>} />

      <div className="mt-10 grid gap-12 lg:grid-cols-12">
        <div className="space-y-12 lg:col-span-8">
          <section className="grid gap-6 sm:grid-cols-2">
            {course.thumbnailUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- reviewer preview of tutor upload
              <img src={course.thumbnailUrl} alt="Course image" className="aspect-video w-full border hairline object-cover" />
            ) : (
              <Notice tone="warning">No course image.</Notice>
            )}
            {course.promoVideoUrl ? <video src={course.promoVideoUrl} controls preload="metadata" className="aspect-video w-full bg-black" aria-label="Promo video" /> : <Notice>No promo video.</Notice>}
          </section>

          <section>
            <h2 className="eyebrow text-mute">Description</h2>
            <p className="mt-3 whitespace-pre-line leading-relaxed text-paper-2">{course.description || '—'}</p>
          </section>

          <section className="grid gap-8 sm:grid-cols-2">
            <div>
              <h2 className="eyebrow text-mute">Learners will</h2>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">{course.objectives.map((o, i) => <li key={i}>{o}</li>)}</ul>
            </div>
            <div>
              <h2 className="eyebrow text-mute">Requirements</h2>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">{course.prerequisites.map((o, i) => <li key={i}>{o}</li>)}</ul>
            </div>
          </section>

          <section>
            <h2 className="eyebrow text-mute">
              Curriculum · {course.curriculum.length} sections · {lectureTotal} lectures
            </h2>
            <ol className="mt-4 space-y-6">
              {course.curriculum.map((section, si) => (
                <li key={section.id}>
                  <h3 className="display text-xl">
                    <span className="mr-3 text-mute tabular">{String(si + 1).padStart(2, '0')}</span>
                    {section.title}
                  </h3>
                  <ul className="mt-3 border-t hairline">
                    {section.items.map((lecture) => (
                      <li key={lecture.id} className="border-b hairline">
                        <details>
                          <summary className="flex items-center gap-3 py-3 text-sm">
                            <span className="flex-1">{lecture.title}</span>
                            {lecture.isFreePreview && <Badge tone="grove">Preview</Badge>}
                            <span className="eyebrow text-[0.65rem] text-mute">{lecture.type.replace('_', ' ')}</span>
                          </summary>
                          <LectureBody lecture={lecture} />
                        </details>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </section>

          {(course.welcomeMessage || course.congratsMessage) && (
            <section className="grid gap-8 sm:grid-cols-2">
              <div>
                <h2 className="eyebrow text-mute">Welcome message</h2>
                <p className="mt-3 whitespace-pre-line text-sm text-paper-2">{course.welcomeMessage || '—'}</p>
              </div>
              <div>
                <h2 className="eyebrow text-mute">Completion message</h2>
                <p className="mt-3 whitespace-pre-line text-sm text-paper-2">{course.congratsMessage || '—'}</p>
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-10 lg:col-span-4">
          <section className="border hairline bg-coal p-5">
            <h2 className="eyebrow text-mute">Decision</h2>
            <div className="mt-4">
              {course.status === 'in_review' ? (
                <CourseDecision courseId={course.id} />
              ) : course.status === 'published' ? (
                <Notice tone="success" title="Published">
                  This course is live in the catalog.{' '}
                  {course.slug && (
                    <Link href={`/courses/${course.slug}`} className="underline underline-offset-4">
                      View course page
                    </Link>
                  )}
                </Notice>
              ) : course.status === 'rejected' ? (
                <Notice tone="warning" title="Sent back to the tutor">
                  {course.rejectionReason ?? 'Changes were requested.'}
                </Notice>
              ) : (
                <Notice>This course is not awaiting review (status: {course.status.replace('_', ' ')}).</Notice>
              )}
            </div>
          </section>
          <section>
            <h2 className="eyebrow text-mute">Automated checks</h2>
            <p className="display mt-3 text-3xl tabular">{course.qualityScore ?? '—'}<span className="text-base text-mute">/100</span></p>
            {course.reviewFlags.length ? (
              <ul className="mt-3 space-y-1 text-sm text-sun-400">{course.reviewFlags.map((f) => <li key={f}>{f}</li>)}</ul>
            ) : (
              <p className="mt-3 text-sm text-mute">No flags raised.</p>
            )}
          </section>
          <section>
            <h2 className="eyebrow text-mute">Details</h2>
            <dl className="mt-3 grid grid-cols-2 gap-y-2 text-sm">
              <dt className="text-mute">Price</dt><dd>{formatPrice(course.priceAmount, course.currency)}</dd>
              <dt className="text-mute">Level</dt><dd>{LEVEL_LABELS[course.level]}</dd>
              <dt className="text-mute">Language</dt><dd>{course.language}</dd>
              <dt className="text-mute">Topic</dt><dd>{course.primaryTopic || '—'}</dd>
              <dt className="text-mute">Submitted</dt><dd>{formatDate(course.submittedAt, true)}</dd>
            </dl>
          </section>
          {instructor && (
            <section>
              <h2 className="eyebrow text-mute">Tutor</h2>
              <div className="mt-3 flex items-center gap-3">
                <Avatar name={instructor.fullName} src={instructor.avatarUrl} />
                <div className="min-w-0">
                  <p className="truncate font-medium">{instructor.fullName}</p>
                  <p className="truncate text-xs text-mute">{instructor.email}</p>
                </div>
              </div>
              <p className="mt-3 text-sm text-paper-2">{instructor.bio || <span className="text-mute">No bio.</span>}</p>
              <p className="mt-2 text-xs text-mute">Identity: {instructor.kycStatus}</p>
            </section>
          )}
        </aside>
      </div>
    </>
  )
}
