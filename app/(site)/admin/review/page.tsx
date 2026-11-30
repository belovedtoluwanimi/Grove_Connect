import Link from 'next/link'
import { requireRole } from '@/lib/auth/session'
import { listReviewQueue } from '@/lib/services/courses'
import { listPublishedForAdmin } from '@/lib/services/admin'
import { PageHeader, SubNav } from '@/components/app/page-header'
import { Badge, EmptyState } from '@/components/ui/misc'
import { DataTable, formatDate } from '@/components/admin/table'
import { UnpublishForm } from '@/components/admin/forms'
import { formatPrice } from '@/lib/money'

export default async function ReviewQueuePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireRole(['admin'], '/admin/review')
  const { tab } = await searchParams
  const showPublished = tab === 'published'
  const [queue, published] = await Promise.all([listReviewQueue(), showPublished ? listPublishedForAdmin() : Promise.resolve([])])
  return (
    <>
      <PageHeader title="Course review" description="Every course is checked by a person before it reaches the catalog." />
      <div className="mt-6">
        <SubNav
          label="Review views"
          current={showPublished ? '/admin/review?tab=published' : '/admin/review'}
          items={[
            { href: '/admin/review', label: 'Awaiting review', count: queue.length },
            { href: '/admin/review?tab=published', label: 'Published courses' },
          ]}
        />
      </div>
      {!showPublished &&
        (queue.length === 0 ? (
          <EmptyState className="mt-8" title="The queue is clear">New submissions will appear here.</EmptyState>
        ) : (
          <DataTable
            caption="Courses awaiting review"
            columns={['Course', 'Tutor', 'Submitted', 'Quality', 'Flags']}
            rows={queue.map(({ course, instructorName, instructorEmail, lectureCount }) => ({
              key: course.id,
              cells: [
                <div key="c">
                  <Link href={`/admin/review/${course.id}`} className="font-medium underline-offset-4 hover:underline">
                    {course.title || 'Untitled'}
                  </Link>
                  <p className="text-xs text-mute">
                    {lectureCount} lectures · {formatPrice(course.priceAmount, course.currency)}
                  </p>
                </div>,
                <div key="t">
                  <p>{instructorName}</p>
                  <p className="text-xs text-mute">{instructorEmail}</p>
                </div>,
                <span key="s" className="tabular">{formatDate(course.submittedAt, true)}</span>,
                <span key="q" className="tabular">{course.qualityScore ?? '—'}/100</span>,
                course.reviewFlags.length ? (
                  <ul key="f" className="space-y-1 text-xs text-sun-400">
                    {course.reviewFlags.map((f) => <li key={f}>{f}</li>)}
                  </ul>
                ) : (
                  <span key="f" className="text-xs text-mute">None</span>
                ),
              ],
            }))}
          />
        ))}
      {showPublished &&
        (published.length === 0 ? (
          <EmptyState className="mt-8" title="No published courses yet" />
        ) : (
          <DataTable
            caption="Published courses"
            columns={['Course', 'Tutor', 'Published', 'Price', '']}
            rows={published.map((c) => ({
              key: c.id,
              cells: [
                <Link key="c" href={`/courses/${c.slug}`} className="font-medium underline-offset-4 hover:underline">{c.title}</Link>,
                c.instructorName,
                formatDate(c.publishedAt),
                formatPrice(c.priceAmount, c.currency),
                <div key="a" className="flex flex-wrap items-center gap-2">
                  <Badge tone="grove">Live</Badge>
                  <UnpublishForm courseId={c.id} />
                </div>,
              ],
            }))}
          />
        ))}
    </>
  )
}
