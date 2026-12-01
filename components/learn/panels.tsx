'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { ExternalLink, Loader2, Send, Star } from 'lucide-react'
import type { Lecture } from '@/lib/validation/curriculum'
import { saveReviewAction } from '@/app/actions/learning'
import { Avatar } from '@/components/ui/misc'
import { Notice } from '@/components/ui/notice'
import { inputClass } from '@/components/ui/field'
import { cn } from '@/lib/cn'
import type { PlayerCourse } from './player'
import { AnnouncementsPanel, QAPanel, type AnnouncementDTO } from './discussions'

export type Tab = 'overview' | 'qa' | 'announcements' | 'resources' | 'notes' | 'review' | 'ai'

export function LecturePanels({ course, lecture, instructor, userId, canReview, myReview, aiEnabled, announcements, initialTab }: { course: PlayerCourse; lecture: Lecture; instructor: { name: string; avatarUrl: string | null; bio: string | null }; userId: string; canReview: boolean; myReview: { rating: number; comment: string } | null; aiEnabled: boolean; announcements: AnnouncementDTO[]; initialTab?: Tab }) {
  const [tab, setTab] = useState<Tab>(initialTab ?? 'overview')
  const tabs: { id: Tab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'qa', label: 'Q&A' },
    { id: 'announcements', label: `Announcements${announcements.length ? ` (${announcements.length})` : ''}` },
    { id: 'resources', label: `Resources${lecture.resources.length ? ` (${lecture.resources.length})` : ''}` },
    { id: 'notes', label: 'Notes' },
    ...(canReview ? [{ id: 'review' as const, label: 'Review' }] : []),
    ...(aiEnabled ? [{ id: 'ai' as const, label: 'AI tutor' }] : []),
  ]
  return (
    <div className="mt-6">
      <div role="tablist" aria-label="Lesson tools" className="no-scrollbar -mx-4 flex gap-6 overflow-x-auto border-b hairline px-4 sm:mx-0 sm:px-0">
        {tabs.map((t) => (
          <button key={t.id} role="tab" id={`tab-${t.id}`} aria-selected={tab === t.id} aria-controls={`panel-${t.id}`} onClick={() => setTab(t.id)} className={cn('-mb-px whitespace-nowrap border-b-2 py-3 text-sm', tab === t.id ? 'border-grove-400 text-paper' : 'border-transparent text-mute hover:text-paper')}>
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="py-8">
        {tab === 'overview' && (
          <div className="space-y-8">
            {course.welcomeMessage && (
              <div className="border-l-2 border-grove-500 pl-4">
                <p className="eyebrow text-mute">A note from {instructor.name}</p>
                <p className="mt-2 whitespace-pre-line leading-relaxed text-paper/85">{course.welcomeMessage}</p>
              </div>
            )}
            {course.description && <p className="whitespace-pre-line leading-relaxed text-paper/85">{course.description}</p>}
            <div className="flex gap-4 border-t hairline pt-6">
              <Avatar name={instructor.name} src={instructor.avatarUrl} size={48} />
              <div>
                <p className="font-medium">{instructor.name}</p>
                {instructor.bio && <p className="mt-1 text-sm leading-relaxed text-mute">{instructor.bio}</p>}
              </div>
            </div>
          </div>
        )}
        {tab === 'resources' &&
          (lecture.resources.length === 0 ? (
            <p className="text-mute">No resources for this lesson.</p>
          ) : (
            <ul className="divide-y divide-current/10 border-y hairline">
              {lecture.resources.map((r) => (
                <li key={r.id}>
                  <a href={r.url} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center justify-between gap-4 py-4 hover:text-grove-300">
                    <span>{r.title || r.url}<span className="eyebrow ml-3 text-[0.65rem] text-mute">{r.type}</span></span>
                    <ExternalLink aria-hidden className="size-4 shrink-0" />
                  </a>
                </li>
              ))}
            </ul>
          ))}
        {tab === 'qa' && <QAPanel key={lecture.id} courseId={course.id} lecture={lecture} />}
        {tab === 'announcements' && <AnnouncementsPanel announcements={announcements} />}
        {tab === 'notes' && <Notes key={lecture.id} storageKey={`grove-note:${userId}:${course.id}:${lecture.id}`} />}
        {tab === 'review' && <ReviewForm courseId={course.id} slug={course.slug} initial={myReview} />}
        {tab === 'ai' && <AiTutor courseId={course.id} lecture={lecture} />}
      </div>
    </div>
  )
}

function readNote(key: string) {
  try {
    return localStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}

function Notes({ storageKey }: { storageKey: string }) {
  // Mounted only on the client (the Notes tab is opened by a click), so reading storage here is safe.
  const [value, setValue] = useState(() => readNote(storageKey))
  const [saved, setSaved] = useState(false)
  return (
    <div>
      <label htmlFor="lesson-notes" className="text-sm font-medium">Your notes for this lesson</label>
      <textarea
        id="lesson-notes"
        value={value}
        onChange={(e) => {
          setValue(e.target.value)
          try {
            localStorage.setItem(storageKey, e.target.value)
            setSaved(true)
          } catch {
            setSaved(false)
          }
        }}
        className={cn(inputClass, 'mt-2 h-auto min-h-48 py-3 leading-relaxed')}
        placeholder="Jot down what you want to remember…"
      />
      <p className="mt-2 text-xs text-mute" aria-live="polite">{saved ? 'Saved on this device.' : 'Notes are kept on this device only.'}</p>
    </div>
  )
}

function ReviewForm({ courseId, slug, initial }: { courseId: string; slug: string; initial: { rating: number; comment: string } | null }) {
  const [rating, setRating] = useState(initial?.rating ?? 0)
  const [comment, setComment] = useState(initial?.comment ?? '')
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        start(async () => {
          const r = await saveReviewAction(courseId, slug, rating, comment)
          setResult(r.ok ? { ok: true, text: r.message ?? 'Saved.' } : { ok: false, text: r.error })
        })
      }}
      className="max-w-xl space-y-5"
    >
      <fieldset>
        <legend className="text-sm font-medium">{initial ? 'Update your rating' : 'Rate this course'}</legend>
        <div className="mt-2 flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer p-1">
              <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" />
              <Star aria-hidden className={cn('size-7', n <= rating ? 'fill-sun-400 text-sun-400' : 'text-mute-2')} />
              <span className="sr-only">{n} star{n > 1 ? 's' : ''}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="review-comment" className="text-sm font-medium">What should other learners know?</label>
        <textarea id="review-comment" value={comment} maxLength={2000} onChange={(e) => setComment(e.target.value)} className={cn(inputClass, 'mt-2 h-auto min-h-28 py-3')} />
      </div>
      {result && <Notice tone={result.ok ? 'success' : 'error'}>{result.text}</Notice>}
      <button type="submit" disabled={pending || rating === 0} className="inline-flex h-11 items-center gap-2 bg-paper px-5 text-sm font-medium text-ink disabled:opacity-50">
        {pending && <Loader2 aria-hidden className="size-4 animate-spin" />} {initial ? 'Update review' : 'Post review'}
      </button>
    </form>
  )
}

function AiTutor({ courseId, lecture }: { courseId: string; lecture: Lecture }) {
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; content: string }[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => end.current?.scrollIntoView({ block: 'nearest' }), [messages])

  async function send(e: React.FormEvent) {
    e.preventDefault()
    const text = input.trim()
    if (!text || loading) return
    setInput('')
    setError(null)
    const history = messages.slice(-8)
    setMessages((m) => [...m, { role: 'user', content: text }])
    setLoading(true)
    try {
      const res = await fetch('/api/ai/tutor', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ courseId, lectureId: lecture.id, message: text, history }) })
      const data = (await res.json()) as { reply?: string; error?: string }
      if (!res.ok || !data.reply) throw new Error(data.error ?? 'No answer.')
      setMessages((m) => [...m, { role: 'assistant', content: data.reply! }])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-2xl">
      <p className="text-sm text-mute">Ask about “{lecture.title}”. The AI tutor can make mistakes — check important details against the lesson.</p>
      <div className="mt-6 space-y-4" aria-live="polite">
        {messages.map((m, i) => (
          <div key={i} className={cn('whitespace-pre-wrap px-4 py-3 text-sm leading-relaxed', m.role === 'user' ? 'ml-8 bg-coal-3' : 'mr-8 border-l-2 border-grove-500 bg-coal')}>
            <span className="sr-only">{m.role === 'user' ? 'You said:' : 'AI tutor said:'}</span>
            {m.content}
          </div>
        ))}
        {loading && <p className="flex items-center gap-2 text-sm text-mute"><Loader2 aria-hidden className="size-4 animate-spin" /> Thinking…</p>}
        <div ref={end} />
      </div>
      {error && <Notice tone="error" className="mt-4">{error}</Notice>}
      <form onSubmit={send} className="mt-6 flex gap-2">
        <label htmlFor="ai-input" className="sr-only">Your question</label>
        <input id="ai-input" value={input} maxLength={1000} onChange={(e) => setInput(e.target.value)} placeholder="Ask a question…" className={inputClass} />
        <button type="submit" disabled={loading || !input.trim()} className="inline-flex h-11 w-12 shrink-0 items-center justify-center bg-paper text-ink disabled:opacity-50" aria-label="Send question">
          <Send aria-hidden className="size-4" />
        </button>
      </form>
    </div>
  )
}
