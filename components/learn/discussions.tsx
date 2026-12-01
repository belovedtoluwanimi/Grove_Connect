'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState, useTransition } from 'react'
import { Loader2, MessageSquare, Search, Trash2 } from 'lucide-react'
import type { Lecture } from '@/lib/validation/curriculum'
import { answerQuestionAction, askQuestionAction, deleteQuestionAction, getMySubmissionAction, listQuestionsAction, submitAssignmentAction, type QuestionDTO, type SubmissionDTO } from '@/app/actions/discussions'
import { Avatar } from '@/components/ui/misc'
import { Notice } from '@/components/ui/notice'
import { inputClass } from '@/components/ui/field'
import { cn } from '@/lib/cn'

const when = (iso: string) => new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })

// ---------------------------------------------------------------------------
// Q&A
// ---------------------------------------------------------------------------

export function QAPanel({ courseId, lecture }: { courseId: string; lecture: Lecture }) {
  const [scope, setScope] = useState<'lecture' | 'all'>('lecture')
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [questions, setQuestions] = useState<QuestionDTO[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)

  const load = useCallback(async () => {
    const r = await listQuestionsAction(courseId, scope === 'lecture' ? lecture.id : null, search)
    if (r.ok) {
      setQuestions(r.data ?? [])
      setError(null)
    } else setError(r.error)
  }, [courseId, lecture.id, scope, search])

  useEffect(() => {
    let cancelled = false
    listQuestionsAction(courseId, scope === 'lecture' ? lecture.id : null, search).then((r) => {
      if (cancelled) return
      if (r.ok) setQuestions(r.data ?? [])
      else setError(r.error)
    })
    return () => {
      cancelled = true
    }
  }, [courseId, lecture.id, scope, search])

  return (
    <div className="max-w-3xl">
      <div className="flex flex-wrap items-end gap-3">
        <form
          role="search"
          className="relative min-w-52 flex-1"
          onSubmit={(e) => {
            e.preventDefault()
            setSearch(query.trim())
          }}
        >
          <label htmlFor="qa-search" className="sr-only">Search questions</label>
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute" />
          <input id="qa-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search questions" className={cn(inputClass, 'pl-9')} />
        </form>
        <label className="flex flex-col gap-1 text-xs text-mute">
          Show
          <select value={scope} onChange={(e) => setScope(e.target.value as 'lecture' | 'all')} className="h-11 border border-current/20 bg-ink px-3 text-sm text-paper">
            <option value="lecture">This lesson</option>
            <option value="all">All lectures</option>
          </select>
        </label>
        <button type="button" onClick={() => setAsking((v) => !v)} aria-expanded={asking} className="inline-flex h-11 items-center gap-2 bg-paper px-4 text-sm font-medium text-ink">
          <MessageSquare aria-hidden className="size-4" /> Ask a question
        </button>
      </div>

      {asking && (
        <AskForm
          courseId={courseId}
          lectureId={lecture.id}
          onDone={() => {
            setAsking(false)
            load()
          }}
        />
      )}

      {error && <Notice tone="error" className="mt-6">{error}</Notice>}
      {questions === null ? (
        <p className="mt-8 flex items-center gap-2 text-sm text-mute"><Loader2 aria-hidden className="size-4 animate-spin" /> Loading questions…</p>
      ) : questions.length === 0 ? (
        <p className="mt-8 text-mute">{search ? 'No questions match that search.' : scope === 'lecture' ? 'No questions about this lesson yet. Ask the first one.' : 'No questions in this course yet.'}</p>
      ) : (
        <ul className="mt-8 divide-y divide-current/10 border-y hairline">
          {questions.map((q) => (
            <QuestionItem key={q.id} q={q} onChange={load} />
          ))}
        </ul>
      )}
    </div>
  )
}

function AskForm({ courseId, lectureId, onDone }: { courseId: string; lectureId: string; onDone: () => void }) {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  return (
    <form
      className="mt-6 space-y-4 border hairline bg-coal p-5"
      onSubmit={(e) => {
        e.preventDefault()
        setError(null)
        start(async () => {
          const r = await askQuestionAction(courseId, { title, body, lectureId })
          if (r.ok) onDone()
          else setError(r.error)
        })
      }}
    >
      <div>
        <label htmlFor="qa-title" className="text-sm font-medium">Question</label>
        <input id="qa-title" value={title} maxLength={200} required onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Why does my export look blurry?" className={cn(inputClass, 'mt-2')} />
      </div>
      <div>
        <label htmlFor="qa-body" className="text-sm font-medium">Details <span className="text-mute">(optional)</span></label>
        <textarea id="qa-body" value={body} maxLength={5000} onChange={(e) => setBody(e.target.value)} className={cn(inputClass, 'mt-2 h-auto min-h-28 py-3')} placeholder="What have you tried? Include timestamps or error messages." />
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <button type="submit" disabled={pending} className="inline-flex h-11 items-center gap-2 bg-grove-500 px-5 text-sm font-medium text-ink hover:bg-grove-400 disabled:opacity-50">
        {pending && <Loader2 aria-hidden className="size-4 animate-spin" />} Post question
      </button>
    </form>
  )
}

function QuestionItem({ q, onChange }: { q: QuestionDTO; onChange: () => void }) {
  const [open, setOpen] = useState(false)
  const [answer, setAnswer] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const instructorAnswered = q.answers.some((a) => a.isInstructor)
  return (
    <li className="py-5">
      <div className="flex gap-3">
        <Avatar name={q.authorName} src={q.authorAvatar} size={32} />
        <div className="min-w-0 flex-1">
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="text-left font-medium hover:text-grove-300">
            {q.title}
          </button>
          <p className="mt-1 text-xs text-mute">
            {q.authorName || 'Learner'} · {when(q.createdAt)} · {q.answers.length} answer{q.answers.length === 1 ? '' : 's'}
            {instructorAnswered && <span className="ml-2 text-grove-300">Instructor replied</span>}
          </p>
        </div>
        {q.mine && (
          <button
            type="button"
            aria-label={`Delete question “${q.title}”`}
            disabled={pending}
            onClick={() => {
              if (!confirm('Delete this question and its answers?')) return
              start(async () => {
                const r = await deleteQuestionAction(q.id)
                if (r.ok) onChange()
                else setError(r.error)
              })
            }}
            className="inline-flex size-8 shrink-0 items-center justify-center text-mute hover:text-paper"
          >
            <Trash2 aria-hidden className="size-4" />
          </button>
        )}
      </div>
      {open && (
        <div className="mt-4 pl-11">
          {q.body && <p className="whitespace-pre-line leading-relaxed text-paper/85">{q.body}</p>}
          {q.answers.length > 0 && (
            <ul className="mt-4 space-y-4 border-l hairline pl-4">
              {q.answers.map((a) => (
                <li key={a.id}>
                  <p className="flex items-center gap-2 text-xs text-mute">
                    <Avatar name={a.authorName} src={a.authorAvatar} size={20} />
                    <span className="text-paper/85">{a.authorName || 'Learner'}</span>
                    {a.isInstructor && <span className="eyebrow bg-grove-500 px-1.5 py-0.5 text-[0.6rem] text-ink">Instructor</span>}
                    · {when(a.createdAt)}
                  </p>
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-paper/85">{a.body}</p>
                </li>
              ))}
            </ul>
          )}
          <form
            className="mt-4 flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault()
              setError(null)
              start(async () => {
                const r = await answerQuestionAction(q.id, answer)
                if (r.ok) {
                  setAnswer('')
                  onChange()
                } else setError(r.error)
              })
            }}
          >
            <label htmlFor={`answer-${q.id}`} className="sr-only">Your answer</label>
            <textarea id={`answer-${q.id}`} value={answer} maxLength={5000} onChange={(e) => setAnswer(e.target.value)} placeholder="Write an answer…" className={cn(inputClass, 'h-auto min-h-11 flex-1 py-2.5')} rows={2} />
            <button type="submit" disabled={pending || answer.trim().length < 2} className="inline-flex h-11 items-center justify-center gap-2 bg-paper px-4 text-sm font-medium text-ink disabled:opacity-50">
              {pending && <Loader2 aria-hidden className="size-4 animate-spin" />} Reply
            </button>
          </form>
        </div>
      )}
      {error && <Notice tone="error" className="mt-3">{error}</Notice>}
    </li>
  )
}

// ---------------------------------------------------------------------------
// Announcements
// ---------------------------------------------------------------------------

export type AnnouncementDTO = { id: string; title: string; body: string; createdAt: string; authorName: string }

export function AnnouncementsPanel({ announcements }: { announcements: AnnouncementDTO[] }) {
  if (announcements.length === 0) return <p className="text-mute">No announcements yet. Your instructor’s updates will appear here.</p>
  return (
    <ul className="max-w-3xl space-y-8">
      {announcements.map((a) => (
        <li key={a.id} className="border-l-2 border-grove-500 pl-4">
          <p className="text-xs text-mute">{a.authorName} · <time dateTime={a.createdAt}>{when(a.createdAt)}</time></p>
          <h3 className="display mt-1 text-xl">{a.title}</h3>
          <p className="mt-2 whitespace-pre-line leading-relaxed text-paper/85">{a.body}</p>
        </li>
      ))}
    </ul>
  )
}

// ---------------------------------------------------------------------------
// Assignments
// ---------------------------------------------------------------------------

export function AssignmentLecture({ courseId, lecture, mode, onFinished }: { courseId: string; lecture: Lecture; mode: 'learner' | 'staff'; onFinished: () => void }) {
  return (
    <article className="mx-auto max-w-3xl px-4 pt-10 sm:px-6">
      <p className="eyebrow text-sun-400">Assignment</p>
      {/* Instructions HTML is sanitised on the server when the tutor saves it. */}
      <div className="prose-grove mt-4 text-[1.05rem]" dangerouslySetInnerHTML={{ __html: lecture.content || '<p>No instructions yet.</p>' }} />
      {mode === 'staff' ? (
        <Notice tone="info" className="mt-8">
          Learners submit their work here. Review submissions and give feedback in <Link href="/studio/assignments" className="underline underline-offset-4">Studio → Assignments</Link>.
        </Notice>
      ) : (
        <SubmissionForm courseId={courseId} lectureId={lecture.id} onFinished={onFinished} />
      )}
    </article>
  )
}

function SubmissionForm({ courseId, lectureId, onFinished }: { courseId: string; lectureId: string; onFinished: () => void }) {
  const [existing, setExisting] = useState<SubmissionDTO | null | undefined>(undefined)
  const [body, setBody] = useState('')
  const [link, setLink] = useState('')
  const [editing, setEditing] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()

  useEffect(() => {
    let cancelled = false
    getMySubmissionAction(courseId, lectureId).then((r) => {
      if (cancelled) return
      const s = r.ok ? (r.data ?? null) : null
      setExisting(s)
      if (s) {
        setBody(s.body)
        setLink(s.link ?? '')
      }
    })
    return () => {
      cancelled = true
    }
  }, [courseId, lectureId])

  if (existing === undefined) return <p className="mt-8 flex items-center gap-2 text-sm text-mute"><Loader2 aria-hidden className="size-4 animate-spin" /> Loading your submission…</p>

  const showForm = !existing || editing
  return (
    <section aria-labelledby="submission-h" className="mt-10 border-t hairline pt-8">
      <h2 id="submission-h" className="display text-2xl">Your submission</h2>
      {existing && !editing && (
        <div className="mt-4 space-y-3">
          <p className="whitespace-pre-line leading-relaxed text-paper/85">{existing.body}</p>
          {existing.link && (
            <a href={existing.link} target="_blank" rel="noopener noreferrer nofollow" className="inline-block break-all text-sm text-grove-300 underline underline-offset-4">{existing.link}</a>
          )}
          <p className="text-xs text-mute">Submitted {when(existing.updatedAt)}</p>
          {existing.feedback ? (
            <div className="border border-grove-500/50 bg-grove-900/20 p-4">
              <p className="eyebrow text-grove-300">Instructor feedback{existing.feedbackAt ? ` · ${when(existing.feedbackAt)}` : ''}</p>
              <p className="mt-2 whitespace-pre-line leading-relaxed text-paper/90">{existing.feedback}</p>
            </div>
          ) : (
            <p className="text-sm text-mute">Waiting for feedback from your instructor.</p>
          )}
          <button type="button" onClick={() => setEditing(true)} className="h-10 border border-current/25 px-4 text-sm hover:border-current/60">Edit submission</button>
        </div>
      )}
      {showForm && (
        <form
          className="mt-4 space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            setResult(null)
            start(async () => {
              const r = await submitAssignmentAction(courseId, lectureId, { body, link })
              if (!r.ok) return setResult({ ok: false, text: r.error })
              setResult({ ok: true, text: r.message ?? 'Submitted.' })
              setExisting({ body, link: link || null, feedback: existing?.feedback ?? null, feedbackAt: existing?.feedbackAt ?? null, updatedAt: new Date().toISOString() })
              setEditing(false)
              onFinished()
            })
          }}
        >
          <div>
            <label htmlFor="submission-body" className="text-sm font-medium">Describe what you made</label>
            <textarea id="submission-body" value={body} maxLength={10_000} required onChange={(e) => setBody(e.target.value)} className={cn(inputClass, 'mt-2 h-auto min-h-40 py-3 leading-relaxed')} />
          </div>
          <div>
            <label htmlFor="submission-link" className="text-sm font-medium">Link to your work <span className="text-mute">(optional — Drive, GitHub, Behance…)</span></label>
            <input id="submission-link" type="url" inputMode="url" value={link} maxLength={500} onChange={(e) => setLink(e.target.value)} placeholder="https://" className={cn(inputClass, 'mt-2')} />
          </div>
          <div className="flex gap-3">
            <button type="submit" disabled={pending} className="inline-flex h-11 items-center gap-2 bg-grove-500 px-5 font-medium text-ink hover:bg-grove-400 disabled:opacity-50">
              {pending && <Loader2 aria-hidden className="size-4 animate-spin" />} {existing ? 'Update submission' : 'Submit assignment'}
            </button>
            {editing && <button type="button" onClick={() => setEditing(false)} className="h-11 border border-current/25 px-4 text-sm">Cancel</button>}
          </div>
        </form>
      )}
      {result && <Notice tone={result.ok ? 'success' : 'error'} className="mt-4">{result.text}</Notice>}
    </section>
  )
}
