import { PageHeader } from '@/components/app/page-header'
import { NewCourseButton } from '@/components/studio/new-course-button'

export const metadata = { title: 'New course' }

export default function NewCoursePage() {
  return (
    <>
      <PageHeader eyebrow="Tutor studio" title="Start a new course" description="We’ll create a private draft. Nothing is visible to learners until a reviewer approves it." />
      <div className="mt-10">
        <NewCourseButton />
      </div>
    </>
  )
}
