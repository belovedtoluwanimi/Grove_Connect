import Image from 'next/image'
import Link from 'next/link'
import { LEVEL_LABELS, type CourseCard as CourseCardData } from '@/lib/course-meta'
import { formatPrice } from '@/lib/money'
import { Stars } from '@/components/ui/misc'
import { cn } from '@/lib/cn'

export function CourseThumb({ src, title, category, className, priority, sizes = '(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw' }: { src: string | null; title: string; category?: string | null; className?: string; priority?: boolean; sizes?: string }) {
  return (
    <div className={cn('relative aspect-[16/10] overflow-hidden bg-coal-2', className)}>
      {src ? (
        <Image src={src} alt="" fill sizes={sizes} priority={priority} className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
      ) : (
        <div className="flex h-full flex-col justify-between p-5" aria-hidden>
          <span className="eyebrow text-grove-300">{category ?? 'Grove Academy'}</span>
          <span className="display line-clamp-3 text-2xl text-paper/80">{title}</span>
        </div>
      )}
    </div>
  )
}

export function CourseCard({ course, priority }: { course: CourseCardData; priority?: boolean }) {
  return (
    <article className="group relative flex flex-col">
      <CourseThumb src={course.thumbnailUrl} title={course.title} category={course.category} priority={priority} />
      <div className="flex flex-1 flex-col pt-4">
        <p className="eyebrow text-[0.68rem] text-mute">
          {course.category ?? 'Course'} · {LEVEL_LABELS[course.level]}
        </p>
        <h3 className="display mt-2 text-xl leading-tight">
          <Link href={`/courses/${course.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
            {course.title}
          </Link>
        </h3>
        <p className="mt-1 text-sm text-mute">{course.instructorName}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <Stars rating={course.rating} count={course.reviewCount || undefined} />
          <span className="font-medium tabular">{formatPrice(course.priceAmount, course.currency)}</span>
        </div>
      </div>
    </article>
  )
}

export function CourseGrid({ courses, className }: { courses: CourseCardData[]; className?: string }) {
  return (
    <ul className={cn('grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3', className)}>
      {courses.map((c, i) => (
        <li key={c.id}>
          <CourseCard course={c} priority={i < 3} />
        </li>
      ))}
    </ul>
  )
}
