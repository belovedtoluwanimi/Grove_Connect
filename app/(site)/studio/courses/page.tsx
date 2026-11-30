import Link from 'next/link'
import Image from 'next/image'
import { requireRole } from '@/lib/auth/session'
import { listInstructorCourses } from '@/lib/services/courses'
import { formatMoney, formatPrice } from '@/lib/money'
import { PageHeader } from '@/components/app/page-header'
import { EmptyState, Stars } from '@/components/ui/misc'
import { CourseStatusBadge } from '@/components/studio/status'
import { CourseActions } from '@/components/studio/course-actions'
import { NewCourseButton } from '@/components/studio/new-course-button'

export const metadata = { title: 'Your courses' }

function Thumb({ src }: { src: string | null }) {
  return (
    <div className="relative aspect-video w-full shrink-0 overflow-hidden bg-coal-3 md:w-28">
      {src && <Image src={src} alt="" fill sizes="(min-width: 768px) 112px, 100vw" className="object-cover" />}
    </div>
  )
}

export default async function StudioCourses() {
  const user = await requireRole(['tutor'], '/studio/courses')
  const courses = await listInstructorCourses(user.id)
  const updated = (d: Date) => d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <>
      <PageHeader eyebrow="Tutor studio" title="Courses" description="Drafts, courses in review and everything live in the catalog." actions={<NewCourseButton />} />
      {courses.length === 0 ? (
        <EmptyState className="mt-10" title="You haven’t created a course yet" action={<NewCourseButton />}>
          Your first draft saves automatically, so you can build it a little at a time.
        </EmptyState>
      ) : (
        <>
          {/* Mobile: cards */}
          <ul className="mt-8 space-y-8 md:hidden">
            {courses.map((c) => (
              <li key={c.id} className="border-b hairline pb-6">
                <Thumb src={c.thumbnailUrl} />
                <div className="mt-4 flex items-start justify-between gap-3">
                  <Link href={`/studio/courses/${c.id}/edit`} className="display text-xl leading-tight">
                    {c.title || 'Untitled course'}
                  </Link>
                  <CourseStatusBadge status={c.status} />
                </div>
                {c.status === 'rejected' && c.rejectionReason && <p className="mt-2 text-sm text-danger-400">Reviewer: {c.rejectionReason}</p>}
                <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
                  <div><dt className="eyebrow text-[0.65rem] text-mute">Students</dt><dd className="tabular">{c.studentCount}</dd></div>
                  <div><dt className="eyebrow text-[0.65rem] text-mute">Rating</dt><dd><Stars rating={c.rating} /></dd></div>
                  <div><dt className="eyebrow text-[0.65rem] text-mute">Earned</dt><dd className="tabular">{formatMoney(c.earnings)}</dd></div>
                </dl>
                <CourseActions className="mt-3" id={c.id} slug={c.slug} status={c.status} hasStudents={c.studentCount > 0} />
              </li>
            ))}
          </ul>

          {/* Desktop: table */}
          <div className="mt-8 hidden md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="eyebrow border-b hairline text-[0.68rem] text-mute">
                  <th scope="col" className="py-3 pr-4 font-normal">Course</th>
                  <th scope="col" className="px-4 py-3 font-normal">Status</th>
                  <th scope="col" className="px-4 py-3 text-right font-normal">Students</th>
                  <th scope="col" className="px-4 py-3 font-normal">Rating</th>
                  <th scope="col" className="px-4 py-3 text-right font-normal">Earned</th>
                  <th scope="col" className="py-3 pl-4 text-right font-normal">Updated</th>
                </tr>
              </thead>
              <tbody>
                {courses.map((c) => (
                  <tr key={c.id} className="border-b hairline align-top">
                    <td className="py-5 pr-4">
                      <div className="flex gap-4">
                        <Thumb src={c.thumbnailUrl} />
                        <div className="min-w-0">
                          <Link href={`/studio/courses/${c.id}/edit`} className="font-medium hover:text-grove-300">
                            {c.title || 'Untitled course'}
                          </Link>
                          <p className="mt-0.5 text-xs text-mute">
                            {formatPrice(c.priceAmount, c.currency)} · {c.lectureCount} lecture{c.lectureCount === 1 ? '' : 's'}
                          </p>
                          {c.status === 'rejected' && c.rejectionReason && <p className="mt-1 max-w-md text-xs text-danger-400">Reviewer: {c.rejectionReason}</p>}
                          <CourseActions className="mt-1" id={c.id} slug={c.slug} status={c.status} hasStudents={c.studentCount > 0} />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-5"><CourseStatusBadge status={c.status} /></td>
                    <td className="px-4 py-5 text-right tabular">{c.studentCount.toLocaleString()}</td>
                    <td className="px-4 py-5"><Stars rating={c.rating} count={c.reviewCount} /></td>
                    <td className="px-4 py-5 text-right tabular">{formatMoney(c.earnings)}</td>
                    <td className="py-5 pl-4 text-right text-mute tabular">{updated(c.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  )
}
