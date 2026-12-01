'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState, useTransition } from 'react'
import { ArrowLeft, Check, ChevronDown, ClipboardCheck, Download, FileText, ListChecks, Loader2, PlayCircle, Presentation, WifiOff, X } from 'lucide-react'
import { del, get, set } from 'idb-keyval'
import type { Curriculum, Lecture } from '@/lib/validation/curriculum'
import { setLectureCompleteAction } from '@/app/actions/learning'
import { ProgressBar } from '@/components/ui/misc'
import { Notice } from '@/components/ui/notice'
import { cn } from '@/lib/cn'
import { LectureContent } from './content'
import { LecturePanels, type Tab } from './panels'
import type { AnnouncementDTO } from './discussions'

export type PlayerCourse = {
  id: string
  slug: string
  title: string
  description: string | null
  objectives: string[]
  curriculum: Curriculum
  welcomeMessage: string | null
  congratsMessage: string | null
  status: string
}

type Props = {
  user: { id: string; autoplay: boolean; speed: number }
  course: PlayerCourse
  instructor: { name: string; avatarUrl: string | null; bio: string | null }
  completedLectureIds: string[]
  initialLectureId?: string
  canReview: boolean
  myReview: { rating: number; comment: string } | null
  certificateCode: string | null
  aiEnabled: boolean
  isPreviewMode: boolean
  announcements: AnnouncementDTO[]
  initialTab?: Tab
}

const TYPE_ICON = { video: PlayCircle, video_slide: Presentation, article: FileText, quiz: ListChecks, practice_test: ListChecks, assignment: ClipboardCheck } as const
const offlineKey = (courseId: string, lectureId: string) => `video-${courseId}-${lectureId}`

export function Player(props: Props) {
  const { course, user } = props
  const lectures = useMemo(() => course.curriculum.flatMap((s) => s.items), [course.curriculum])
  const [done, setDone] = useState(() => new Set(props.completedLectureIds))
  const [activeId, setActiveId] = useState<string | undefined>(() => {
    if (props.initialLectureId && lectures.some((l) => l.id === props.initialLectureId)) return props.initialLectureId
    return (lectures.find((l) => !props.completedLectureIds.includes(l.id)) ?? lectures[0])?.id
  })
  const [outlineOpen, setOutlineOpen] = useState(false)
  const [certificate, setCertificate] = useState(props.certificateCode)
  const [justFinished, setJustFinished] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const [offline, setOffline] = useState<Set<string>>(new Set())
  const [downloading, setDownloading] = useState<string | null>(null)
  const [localVideo, setLocalVideo] = useState<{ id: string; url: string } | null>(null)

  const active = lectures.find((l) => l.id === activeId)
  const localVideoUrl = localVideo && active && localVideo.id === active.id && offline.has(active.id) ? localVideo.url : null
  const activeIndex = lectures.findIndex((l) => l.id === activeId)
  const percent = lectures.length ? (lectures.filter((l) => done.has(l.id)).length / lectures.length) * 100 : 0

  // Which video lectures are saved on this device?
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const ready = new Set<string>()
      for (const l of lectures) {
        if (l.type !== 'video' && l.type !== 'video_slide') continue
        try {
          if (await get(offlineKey(course.id, l.id))) ready.add(l.id)
        } catch {
          return // IndexedDB unavailable (private mode)
        }
      }
      if (!cancelled) setOffline(ready)
    })()
    return () => {
      cancelled = true
    }
  }, [lectures, course.id])

  // Prefer the offline copy of the active video when there is one.
  useEffect(() => {
    let url: string | null = null
    if (!active || !offline.has(active.id)) return
    const id = active.id
    get(offlineKey(course.id, id))
      .then((blob) => {
        if (blob instanceof Blob) {
          url = URL.createObjectURL(blob)
          setLocalVideo({ id, url })
        }
      })
      .catch(() => undefined)
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [active, offline, course.id])

  // Keep the URL shareable without a navigation.
  useEffect(() => {
    if (!activeId) return
    const url = new URL(window.location.href)
    url.searchParams.set('lecture', activeId)
    window.history.replaceState(null, '', url)
  }, [activeId])

  const go = useCallback((id: string) => {
    setActiveId(id)
    setOutlineOpen(false)
    window.scrollTo({ top: 0 })
  }, [])

  const toggleComplete = useCallback(
    (lecture: Lecture, complete: boolean, advance = false) => {
      if (props.isPreviewMode) return
      setError(null)
      setDone((prev) => {
        const next = new Set(prev)
        if (complete) next.add(lecture.id)
        else next.delete(lecture.id)
        return next
      })
      startTransition(async () => {
        const result = await setLectureCompleteAction(course.id, lecture.id, complete)
        if (!result.ok) {
          setError(result.error)
          setDone((prev) => {
            const next = new Set(prev)
            if (complete) next.delete(lecture.id)
            else next.add(lecture.id)
            return next
          })
          return
        }
        if (result.data?.finished && result.data.certificateCode) {
          if (!certificate) setJustFinished(true)
          setCertificate(result.data.certificateCode)
        }
      })
      if (advance && complete) {
        const idx = lectures.findIndex((l) => l.id === lecture.id)
        const next = lectures[idx + 1]
        if (next) setTimeout(() => go(next.id), 600)
      }
    },
    [course.id, lectures, go, certificate, props.isPreviewMode],
  )

  async function download(lecture: Lecture) {
    if (!lecture.videoUrl) return
    setDownloading(lecture.id)
    setError(null)
    try {
      const res = await fetch(lecture.videoUrl)
      if (!res.ok) throw new Error()
      await set(offlineKey(course.id, lecture.id), await res.blob())
      setOffline((prev) => new Set(prev).add(lecture.id))
    } catch {
      setError('We couldn’t save that video for offline viewing. Check your connection and storage space, then try again.')
    } finally {
      setDownloading(null)
    }
  }

  async function removeDownload(lecture: Lecture) {
    await del(offlineKey(course.id, lecture.id)).catch(() => undefined)
    setOffline((prev) => {
      const next = new Set(prev)
      next.delete(lecture.id)
      return next
    })
  }

  return (
    <div className="flex min-h-dvh flex-col bg-ink">
      <header className="sticky top-0 z-40 border-b hairline bg-ink/95 backdrop-blur">
        <div className="flex h-14 items-center gap-3 px-3 sm:px-5">
          <Link href="/dashboard" className="inline-flex size-10 items-center justify-center text-mute hover:text-paper" aria-label="Back to my learning">
            <ArrowLeft aria-hidden className="size-5" />
          </Link>
          <p className="min-w-0 flex-1 truncate text-sm font-medium">{course.title}</p>
          <div className="hidden w-40 items-center gap-3 sm:flex">
            <ProgressBar value={percent} label="Course progress" />
            <span className="text-xs text-mute tabular">{Math.round(percent)}%</span>
          </div>
          <button type="button" onClick={() => setOutlineOpen((v) => !v)} aria-expanded={outlineOpen} aria-controls="course-outline" className="inline-flex h-10 items-center gap-2 border border-current/20 px-3 text-sm lg:hidden">
            Lessons <ChevronDown aria-hidden className={cn('size-4 transition-transform', outlineOpen && 'rotate-180')} />
          </button>
        </div>
        <ProgressBar value={percent} label="Course progress" className="sm:hidden" />
      </header>

      <div className="flex flex-1 flex-col lg:flex-row">
        <main id="main" className="min-w-0 flex-1">
          {props.isPreviewMode && (
            <Notice tone="info" className="m-4">
              Preview mode — you’re viewing this {course.status === 'published' ? '' : `${course.status.replace('_', ' ')} `}course as its tutor or an admin, so progress isn’t recorded.
            </Notice>
          )}
          {justFinished && certificate && (
            <div className="m-4 border border-grove-500/60 bg-grove-900/30 p-5">
              <p className="display text-2xl">You finished the course.</p>
              {course.congratsMessage && <p className="mt-2 whitespace-pre-line text-paper/85">{course.congratsMessage}</p>}
              <Link href={`/certificates/${certificate}`} className="mt-4 inline-block font-medium text-grove-300 underline underline-offset-4">View your certificate</Link>
            </div>
          )}

          {active ? (
            <>
              <LectureContent
                key={active.id}
                lecture={active}
                localVideoUrl={localVideoUrl}
                autoplay={user.autoplay}
                speed={user.speed}
                onFinished={() => toggleComplete(active, true, true)}
                courseId={course.id}
                viewerMode={props.isPreviewMode ? 'staff' : 'learner'}
              />
              <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b hairline pb-6">
                  <div className="min-w-0">
                    <p className="eyebrow text-mute">Lesson {activeIndex + 1} of {lectures.length}</p>
                    <h1 className="display mt-2 text-2xl sm:text-3xl">{active.title}</h1>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!props.isPreviewMode && (
                      <button type="button" onClick={() => toggleComplete(active, !done.has(active.id))} aria-pressed={done.has(active.id)} className={cn('inline-flex h-10 items-center gap-2 border px-4 text-sm', done.has(active.id) ? 'border-grove-500 text-grove-300' : 'border-current/25 hover:border-current/60')}>
                        <Check aria-hidden className="size-4" /> {done.has(active.id) ? 'Completed' : 'Mark complete'}
                      </button>
                    )}
                    {lectures[activeIndex + 1] && (
                      <button type="button" onClick={() => go(lectures[activeIndex + 1].id)} className="inline-flex h-10 items-center bg-paper px-4 text-sm font-medium text-ink hover:bg-paper-2">
                        Next lesson
                      </button>
                    )}
                  </div>
                </div>
                {error && <Notice tone="error" className="mt-4">{error}</Notice>}
                <LecturePanels
                  course={course}
                  lecture={active}
                  instructor={props.instructor}
                  userId={user.id}
                  canReview={props.canReview}
                  myReview={props.myReview}
                  aiEnabled={props.aiEnabled}
                  announcements={props.announcements}
                  initialTab={props.initialTab}
                />
              </div>
            </>
          ) : (
            <p className="p-10 text-center text-mute">This course doesn’t have any lessons yet.</p>
          )}
        </main>

        <aside id="course-outline" aria-label="Course lessons" className={cn('border-l hairline bg-coal lg:sticky lg:top-14 lg:block lg:h-[calc(100dvh-3.5rem)] lg:w-[380px] lg:shrink-0 lg:overflow-y-auto', outlineOpen ? 'fixed inset-x-0 bottom-0 top-14 z-30 overflow-y-auto' : 'hidden')}>
          <div className="flex items-center justify-between border-b hairline px-5 py-4">
            <p className="text-sm font-medium">Course content</p>
            <button type="button" onClick={() => setOutlineOpen(false)} className="inline-flex size-9 items-center justify-center lg:hidden" aria-label="Close lessons">
              <X aria-hidden className="size-4" />
            </button>
          </div>
          {course.curriculum.map((section, sIdx) => (
            <section key={section.id} className="border-b hairline">
              <h2 className="px-5 pb-2 pt-4 text-xs text-mute">
                <span className="eyebrow mr-2 tabular">{String(sIdx + 1).padStart(2, '0')}</span>
                {section.title}
              </h2>
              <ul className="pb-2">
                {section.items.map((l) => {
                  const Icon = TYPE_ICON[l.type]
                  const isActive = l.id === activeId
                  const isVideo = l.type === 'video' || l.type === 'video_slide'
                  return (
                    <li key={l.id} className={cn('flex items-start gap-3 px-5 py-2.5', isActive && 'bg-coal-3')}>
                      <input
                        type="checkbox"
                        checked={done.has(l.id)}
                        disabled={props.isPreviewMode}
                        onChange={(e) => toggleComplete(l, e.target.checked)}
                        aria-label={`Mark “${l.title}” ${done.has(l.id) ? 'not complete' : 'complete'}`}
                        className="mt-1 size-4 shrink-0 accent-[#1fa971]"
                      />
                      <button type="button" onClick={() => go(l.id)} aria-current={isActive ? 'true' : undefined} className="min-w-0 flex-1 text-left">
                        <span className={cn('block text-sm leading-snug', isActive ? 'text-paper' : 'text-paper/75')}>{l.title}</span>
                        <span className="mt-1 flex items-center gap-1.5 text-xs text-mute">
                          <Icon aria-hidden className="size-3.5" /> {l.type.replace('_', ' + ')}
                          {offline.has(l.id) && <span className="ml-1 inline-flex items-center gap-1 text-grove-300"><WifiOff aria-hidden className="size-3" /> offline</span>}
                        </span>
                      </button>
                      {isVideo && l.videoUrl && (
                        <button
                          type="button"
                          onClick={() => (offline.has(l.id) ? removeDownload(l) : download(l))}
                          disabled={downloading === l.id}
                          className="inline-flex size-8 shrink-0 items-center justify-center text-mute hover:text-paper"
                          aria-label={offline.has(l.id) ? `Remove offline copy of ${l.title}` : `Save ${l.title} for offline viewing`}
                        >
                          {downloading === l.id ? <Loader2 aria-hidden className="size-4 animate-spin" /> : offline.has(l.id) ? <X aria-hidden className="size-4" /> : <Download aria-hidden className="size-4" />}
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </aside>
      </div>
    </div>
  )
}
