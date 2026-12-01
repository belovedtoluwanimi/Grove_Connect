import { requireRole } from '@/lib/auth/session'
import { listInstructorAnnouncements } from '@/lib/services/discussions'
import { listInstructorCourses } from '@/lib/services/courses'
import { PageHeader } from '@/components/app/page-header'
import { EmptyState } from '@/components/ui/misc'
import { AnnouncementForm } from '@/components/studio/instructor-forms'

export const metadata = { title: 'Announcements' }

export default async function AnnouncementsPage() {
  const user = await requireRole(['tutor'], '/studio/announcements')
  const [courses, past] = await Promise.all([listInstructorCourses(user.id), listInstructorAnnouncements(user)])
  const published = courses.filter((c) => c.status === 'published' || c.status === 'archived')

  return (
    <>
      <PageHeader eyebrow="Tutor studio" title="Announcements" description="Message everyone enrolled in a course: new lessons, live sessions, updates. Learners see it in the course player and their notifications." />
      <div className="mt-10 grid gap-14 lg:grid-cols-12">
        <section aria-labelledby="new-ann" className="lg:col-span-6">
          <h2 id="new-ann" className="display text-2xl">New announcement</h2>
          <div className="mt-6">
            <AnnouncementForm courses={published.map((c) => ({ id: c.id, title: c.title }))} />
          </div>
        </section>
        <section aria-labelledby="past-ann" className="lg:col-span-6">
          <h2 id="past-ann" className="display text-2xl">Sent</h2>
          {past.length === 0 ? (
            <EmptyState className="mt-6" title="Nothing sent yet">Your announcements will be listed here.</EmptyState>
          ) : (
            <ul className="mt-6 divide-y divide-current/10 border-y hairline">
              {past.map((a) => (
                <li key={a.id} className="py-4">
                  <p className="font-medium">{a.title}</p>
                  <p className="mt-1 text-sm text-mute">
                    {a.courseTitle} · {a.createdAt.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
