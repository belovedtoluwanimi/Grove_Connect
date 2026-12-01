import Image from 'next/image'
import Link from 'next/link'
import { LEVEL_LABELS, type CourseCard as CourseCardData } from '@/lib/course-meta'
import { formatPrice } from '@/lib/money'
import { Stars } from '@/components/ui/misc'
import { cn } from '@/lib/cn'
import { categoryPhoto } from '@/lib/imagery'
import { TiltCard } from '@/components/motion/primitives'

const TONES = [
  { chip: 'bg-grove-400 text-ink', glow: 'rgba(60,196,137,0.28)', ring: 'group-hover:ring-grove-400/60', fill: 'from-grove-500 to-grove-900' },
  { chip: 'bg-sun-400 text-ink', glow: 'rgba(255,190,46,0.26)', ring: 'group-hover:ring-sun-400/60', fill: 'from-sun-400 to-ember-500' },
  { chip: 'bg-flame-400 text-white', glow: 'rgba(255,77,141,0.26)', ring: 'group-hover:ring-flame-400/60', fill: 'from-flame-400 to-violet-500' },
  { chip: 'bg-violet-400 text-ink', glow: 'rgba(155,123,255,0.28)', ring: 'group-hover:ring-violet-400/60', fill: 'from-violet-500 to-sky-400' },
  { chip: 'bg-sky-400 text-ink', glow: 'rgba(63,208,255,0.26)', ring: 'group-hover:ring-sky-400/60', fill: 'from-sky-400 to-grove-500' },
] as const

/** Stable colour per category so the same subject always wears the same colour. */
export function categoryTone(category: string | null | undefined) {
  const key = category ?? 'Grove'
  let h = 0
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0
  return TONES[h % TONES.length]
}

export function CourseThumb({ src, title, category, className, priority, sizes = '(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw' }: { src: string | null; title: string; category?: string | null; className?: string; priority?: boolean; sizes?: string }) {
  return (
    <div className={cn('relative aspect-[16/10] overflow-hidden bg-coal-2', className)}>
      {src ? (
        <Image src={src} alt="" fill sizes={sizes} priority={priority} className="object-cover transition-transform duration-700 ease-out group-hover:scale-110" />
      ) : (
        <div className="relative flex h-full flex-col justify-between overflow-hidden p-5" aria-hidden>
          <Image src={categoryPhoto(category, 700)} alt="" fill sizes={sizes} priority={priority} className="-z-10 object-cover transition-transform duration-700 ease-out group-hover:scale-110" />
          <span className={cn('absolute inset-0 -z-10 bg-gradient-to-br opacity-80 mix-blend-multiply', categoryTone(category).fill)} />
          <span className="absolute inset-0 -z-10 bg-gradient-to-t from-black/70 via-black/10" />
          <span className="eyebrow relative text-white/85">{category ?? 'Course'}</span>
          <span className="display relative line-clamp-3 text-2xl text-white drop-shadow-lg">{title}</span>
        </div>
      )}
    </div>
  )
}

export function CourseCard({ course, priority }: { course: CourseCardData; priority?: boolean }) {
  const tone = categoryTone(course.category)
  return (
    <TiltCard
      max={5}
      glow={tone.glow}
      className={cn('group flex h-full flex-col overflow-hidden rounded-3xl bg-coal-2 ring-1 ring-white/10 transition-[box-shadow,ring-color] duration-500 hover:shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]', tone.ring)}
    >
      <article className="relative z-10 flex h-full flex-col">
      <div className="relative">
        <CourseThumb src={course.thumbnailUrl} title={course.title} category={course.category} priority={priority} />
        <span className={cn('eyebrow absolute left-3 top-3 rounded-full px-2.5 py-1 text-[0.62rem] font-semibold shadow-lg', tone.chip)}>{course.category ?? 'Course'}</span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="eyebrow text-[0.68rem] text-mute">{LEVEL_LABELS[course.level]}</p>
        <h3 className="display mt-2 text-xl leading-tight">
          <Link href={`/courses/${course.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
            {course.title}
          </Link>
        </h3>
        <p className="mt-1 text-sm text-mute">{course.instructorName}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <Stars rating={course.rating} count={course.reviewCount || undefined} />
          <span className="rounded-full bg-white/[0.06] px-3 py-1 font-semibold tabular">{formatPrice(course.priceAmount, course.currency)}</span>
        </div>
      </div>
      </article>
    </TiltCard>
  )
}

export function CourseGrid({ courses, className }: { courses: CourseCardData[]; className?: string }) {
  return (
    <ul className={cn('grid gap-6 sm:grid-cols-2 lg:grid-cols-3', className)}>
      {courses.map((c, i) => (
        <li key={c.id} className="animate-rise" style={{ animationDelay: `${Math.min(i, 8) * 70}ms` }}>
          <CourseCard course={c} priority={i < 3} />
        </li>
      ))}
    </ul>
  )
}
