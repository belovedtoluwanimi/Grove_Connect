'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, useTransition } from 'react'
import { ArrowLeft, ArrowRight, Check, Circle, Loader2 } from 'lucide-react'
import type { CourseStatus } from '@/lib/db/schema'
import { saveCourseAction, submitCourseAction, withdrawCourseAction } from '@/app/actions/studio'
import { submissionProblems, SUBMISSION_RULES } from '@/lib/validation/course-rules'
import { splitAmount } from '@/lib/services/fees'
import { formatMoney, PRICE_TIERS_NAIRA, toMinor } from '@/lib/money'
import { TextAreaField, TextField, SelectField } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { buttonClass } from '@/components/ui/button'
import { Uploader } from '@/components/app/uploader'
import { CourseStatusBadge } from '@/components/studio/status'
import { cn } from '@/lib/cn'
import { CurriculumEditor } from './curriculum-editor'
import { ListEditor } from './list-editor'
import type { BuilderData } from './types'

const STEPS = [
  { id: 'plan', label: 'Plan', hint: 'Outcomes & audience' },
  { id: 'curriculum', label: 'Curriculum', hint: 'Sections & lectures' },
  { id: 'landing', label: 'Course page', hint: 'Title, description, image' },
  { id: 'pricing', label: 'Pricing', hint: 'Set a naira price' },
  { id: 'messages', label: 'Messages', hint: 'Welcome & congrats' },
  { id: 'submit', label: 'Review & submit', hint: 'Checklist' },
] as const
type StepId = (typeof STEPS)[number]['id']

type SaveState = { kind: 'idle' } | { kind: 'saving' } | { kind: 'saved'; at: string } | { kind: 'error'; message: string }

type Props = {
  courseId: string
  slug: string
  initialStatus: CourseStatus
  rejectionReason: string | null
  initial: BuilderData
  initialSavedAt: string
  feeBps: number
  categories: string[]
  levels: { value: string; label: string }[]
  uploadsEnabled: boolean
}

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' })

export function CourseBuilder({ courseId, slug, initialStatus, rejectionReason, initial, initialSavedAt, feeBps, categories, levels, uploadsEnabled }: Props) {
  const router = useRouter()
  const [data, setData] = useState<BuilderData>(initial)
  const [status, setStatus] = useState<CourseStatus>(initialStatus)
  const [step, setStep] = useState<StepId>('plan')
  const [save, setSave] = useState<SaveState>({ kind: 'saved', at: initialSavedAt })
  const [submitResult, setSubmitResult] = useState<{ ok: boolean; text: string } | null>(null)
  const [submitting, startSubmit] = useTransition()

  const readOnly = status === 'in_review'
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify(initial))
  const dataRef = useRef(data)
  const savedRef = useRef(savedSnapshot)
  const inflight = useRef<Promise<boolean> | null>(null)
  useEffect(() => {
    dataRef.current = data
  }, [data])
  const dirty = JSON.stringify(data) !== savedSnapshot

  const update = useCallback((patch: Partial<BuilderData>) => setData((d) => ({ ...d, ...patch })), [])

  /** Saves the latest data. If a save is already running, waits for it; the autosave effect picks up anything newer. */
  const persist = useCallback(async (): Promise<boolean> => {
    if (inflight.current) return inflight.current
    const snapshot = JSON.stringify(dataRef.current)
    if (snapshot === savedRef.current) return true
    setSave({ kind: 'saving' })
    const run = saveCourseAction(courseId, JSON.parse(snapshot)).then(
      (result) => {
        if (result.ok) {
          savedRef.current = snapshot
          setSavedSnapshot(snapshot)
          setSave({ kind: 'saved', at: result.data?.savedAt ?? new Date().toISOString() })
          if (result.data?.status) setStatus(result.data.status as CourseStatus)
          return true
        }
        setSave({ kind: 'error', message: result.error })
        return false
      },
      () => {
        setSave({ kind: 'error', message: 'Could not reach the server. Your changes are still here — try saving again.' })
        return false
      },
    )
    inflight.current = run.finally(() => {
      inflight.current = null
    })
    return run
  }, [courseId])

  // Debounced autosave.
  useEffect(() => {
    if (readOnly || !dirty) return
    const t = setTimeout(() => void persist(), 2000)
    return () => clearTimeout(t)
  }, [data, dirty, readOnly, persist])

  // Warn before leaving with unsaved work.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (JSON.stringify(dataRef.current) !== savedRef.current || inflight.current) e.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [])

  const problems = submissionProblems(data)
  const stepIndex = STEPS.findIndex((s) => s.id === step)

  function goto(id: StepId) {
    setStep(id)
    document.getElementById('builder-main')?.scrollIntoView({ block: 'start' })
  }

  function submit() {
    setSubmitResult(null)
    startSubmit(async () => {
      await persist()
      if (!(await persist())) return setSubmitResult({ ok: false, text: 'Fix the save error above before submitting.' })
      const res = await submitCourseAction(courseId)
      if (res.ok) {
        setStatus('in_review')
        setSubmitResult({ ok: true, text: res.message ?? 'Submitted for review.' })
        router.refresh()
      } else setSubmitResult({ ok: false, text: res.error })
    })
  }

  function withdraw() {
    startSubmit(async () => {
      const res = await withdrawCourseAction(courseId)
      if (res.ok) {
        setStatus('draft')
        router.refresh()
      } else setSubmitResult({ ok: false, text: res.error })
    })
  }

  const tierValues = PRICE_TIERS_NAIRA.map((n) => toMinor(n))
  const customPrice = !tierValues.includes(data.priceAmount)
  const split = splitAmount(data.priceAmount, feeBps)

  return (
    <div className="pt-8">
      {/* Top bar */}
      <div className="flex flex-col gap-4 border-b hairline pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Link href="/studio/courses" className="inline-flex min-h-10 items-center gap-1.5 text-sm text-mute hover:text-paper">
            <ArrowLeft aria-hidden className="size-4" /> All courses
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="display min-w-0 truncate text-3xl sm:text-4xl">{data.title || 'Untitled course'}</h1>
            <CourseStatusBadge status={status} />
          </div>
        </div>
        <div className="flex items-center gap-4">
          <p aria-live="polite" className={cn('text-sm', save.kind === 'error' ? 'text-danger-400' : 'text-mute')}>
            {readOnly ? 'Locked while in review' : save.kind === 'saving' ? 'Saving…' : save.kind === 'error' ? 'Not saved' : dirty ? 'Unsaved changes' : save.kind === 'saved' ? `Saved · ${timeOf(save.at)}` : ''}
          </p>
          {!readOnly && (
            <button type="button" onClick={() => void persist()} disabled={save.kind === 'saving' || !dirty} className={buttonClass('outline', 'sm')}>
              {save.kind === 'saving' && <Loader2 aria-hidden className="size-4 animate-spin" />} Save
            </button>
          )}
          {status === 'published' && (
            <Link href={`/courses/${slug}`} className={buttonClass('ghost', 'sm')}>
              View live
            </Link>
          )}
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {save.kind === 'error' && <Notice tone="error" title="Your latest changes aren’t saved">{save.message}</Notice>}
        {status === 'rejected' && rejectionReason && (
          <Notice tone="warning" title="A reviewer asked for changes">
            {rejectionReason}
          </Notice>
        )}
        {readOnly && (
          <Notice tone="info" title="This course is being reviewed">
            You can’t edit it until a reviewer responds.{' '}
            <button type="button" onClick={withdraw} disabled={submitting} className="underline underline-offset-4">
              Withdraw from review
            </button>{' '}
            to make changes.
          </Notice>
        )}
        {status === 'published' && <Notice tone="info">This course is live. Changes you save here go live straight away.</Notice>}
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[15rem_1fr]">
        {/* Step navigation */}
        <nav aria-label="Builder steps" className="no-scrollbar -mx-4 overflow-x-auto px-4 lg:mx-0 lg:overflow-visible lg:px-0">
          <ol className="flex min-w-max gap-1 lg:sticky lg:top-24 lg:min-w-0 lg:flex-col">
            {STEPS.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => goto(s.id)}
                  aria-current={step === s.id ? 'step' : undefined}
                  className={cn('flex min-h-11 w-full items-center gap-3 border-b-2 px-3 text-left text-sm lg:border-b-0 lg:border-l-2', step === s.id ? 'border-grove-400 text-paper' : 'border-transparent text-mute hover:text-paper')}
                >
                  <span className="eyebrow text-[0.65rem] tabular">{String(i + 1).padStart(2, '0')}</span>
                  <span>
                    <span className="block">{s.label}</span>
                    <span className="hidden text-xs text-mute lg:block">{s.hint}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <div id="builder-main" className="min-w-0 scroll-mt-24">
          <fieldset disabled={readOnly} className="min-w-0 space-y-10">
            <legend className="sr-only">{STEPS[stepIndex].label}</legend>

            {step === 'plan' && (
              <>
                <StepIntro title="Who is this course for?" text="Clear outcomes help learners decide, and help reviewers approve faster." />
                <section className="space-y-3">
                  <h3 className="font-medium">What will students be able to do? <span className="text-sm font-normal text-mute">(at least {SUBMISSION_RULES.minObjectives})</span></h3>
                  <ListEditor label="Objective" values={data.objectives} min={SUBMISSION_RULES.minObjectives} onChange={(objectives) => update({ objectives })} placeholder={(i) => ['Edit a short film on a phone', 'Build and deploy a website', 'Grow a YouTube channel', 'Price your freelance work'][i % 4]} />
                </section>
                <section className="space-y-3">
                  <h3 className="font-medium">Requirements or prerequisites</h3>
                  <ListEditor label="Requirement" values={data.prerequisites} min={1} onChange={(prerequisites) => update({ prerequisites })} placeholder={() => 'e.g. A smartphone with a camera'} />
                </section>
                <SelectField label="Level" value={data.level} onChange={(e) => update({ level: e.target.value as BuilderData['level'] })} className="max-w-xs">
                  {levels.map((l) => (
                    <option key={l.value} value={l.value}>{l.label}</option>
                  ))}
                </SelectField>
              </>
            )}

            {step === 'curriculum' && (
              <>
                <StepIntro title="Curriculum" text={`Group lectures into sections. You need at least ${SUBMISSION_RULES.minSections} sections and ${SUBMISSION_RULES.minLectures} lectures to submit. Mark one or two lectures as free previews so learners can try before buying.`} />
                {!uploadsEnabled && <Notice tone="warning">File uploads aren’t configured on this server yet, so videos can’t be added.</Notice>}
                <CurriculumEditor curriculum={data.curriculum} onChange={(curriculum) => update({ curriculum })} uploadsEnabled={uploadsEnabled} readOnly={readOnly} />
              </>
            )}

            {step === 'landing' && (
              <>
                <StepIntro title="Course page" text="This is what learners see in the catalog and on the course page." />
                <TextField label="Title" value={data.title} maxLength={120} onChange={(e) => update({ title: e.target.value })} hint={`${data.title.length}/120`} />
                <TextField label="Subtitle" value={data.subtitle} maxLength={200} onChange={(e) => update({ subtitle: e.target.value })} hint="One sentence on what makes this course worth taking." />
                <TextAreaField label="Description" value={data.description} maxLength={10000} rows={8} onChange={(e) => update({ description: e.target.value })} hint={`${data.description.trim().length} characters · at least 100`} />
                <div className="grid gap-6 sm:grid-cols-2">
                  <SelectField label="Category" value={data.category} onChange={(e) => update({ category: e.target.value })}>
                    <option value="">Choose a category</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </SelectField>
                  <TextField label="Primary topic" optional value={data.primaryTopic} maxLength={80} placeholder="e.g. CapCut" onChange={(e) => update({ primaryTopic: e.target.value })} />
                  <TextField label="Language" value={data.language} maxLength={40} onChange={(e) => update({ language: e.target.value })} />
                </div>
                <section className="space-y-2">
                  <h3 className="text-sm font-medium">Course image</h3>
                  <p className="text-xs text-mute">16:9, at least 1280×720. Avoid text near the edges.</p>
                  {uploadsEnabled ? <Uploader kind="image" label="Upload image" value={data.thumbnailUrl} onChange={(thumbnailUrl) => update({ thumbnailUrl })} /> : <p className="text-sm text-mute">Uploads aren’t configured yet.</p>}
                </section>
                <section className="space-y-2">
                  <h3 className="text-sm font-medium">Promo video <span className="font-normal text-mute">(optional, recommended)</span></h3>
                  {uploadsEnabled && <Uploader kind="video" label="Upload promo video" value={data.promoVideoUrl} onChange={(promoVideoUrl) => update({ promoVideoUrl })} />}
                </section>
              </>
            )}

            {step === 'pricing' && (
              <>
                <StepIntro title="Pricing" text={`Courses are sold in naira. You keep ${100 - feeBps / 100}% of each sale; Grove keeps ${feeBps / 100}% to run the platform and payments.`} />
                <div role="radiogroup" aria-label="Price" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                  {tierValues.map((amount) => (
                    <button key={amount} type="button" role="radio" aria-checked={data.priceAmount === amount} onClick={() => update({ priceAmount: amount })} className={cn('min-h-14 border px-3 text-left transition-colors', data.priceAmount === amount ? 'border-grove-400 bg-grove-900/40' : 'hairline hover:border-current/50')}>
                      <span className="display block text-lg tabular">{amount === 0 ? 'Free' : formatMoney(amount)}</span>
                    </button>
                  ))}
                </div>
                {customPrice && <Notice tone="info">This course currently has a custom price of {formatMoney(data.priceAmount)} (from before the price tiers). Choose a tier to change it.</Notice>}
                <div className="border-t hairline pt-6">
                  {data.priceAmount === 0 ? (
                    <p className="text-mute">Free courses are a great way to build an audience. Learners enrol instantly.</p>
                  ) : (
                    <dl className="grid max-w-md grid-cols-2 gap-y-2 text-sm">
                      <dt className="text-mute">Learner pays</dt>
                      <dd className="text-right tabular">{formatMoney(split.gross)}</dd>
                      <dt className="text-mute">Grove fee ({feeBps / 100}%)</dt>
                      <dd className="text-right tabular">−{formatMoney(split.platformFee)}</dd>
                      <dt className="font-medium">You earn per sale</dt>
                      <dd className="display text-right text-xl text-grove-300 tabular">{formatMoney(split.instructorAmount)}</dd>
                    </dl>
                  )}
                </div>
                <div className="border-t hairline pt-6">
                  <label className="flex items-start gap-3">
                    <input type="checkbox" checked={data.inSubscription} onChange={(e) => update({ inSubscription: e.target.checked })} className="mt-1 size-4 shrink-0 accent-[#1fa971]" />
                    <span>
                      <span className="font-medium">Include in Grove Plus</span>
                      <span className="mt-1 block max-w-xl text-sm leading-relaxed text-mute">
                        Grove Plus subscribers can take this course as part of their plan. You still earn from every regular sale, and each month you also get a share of the subscription pool based on how many lessons subscribers complete in your courses. You can opt out at any time; subscribers lose access when you do.
                      </span>
                    </span>
                  </label>
                </div>
              </>
            )}

            {step === 'messages' && (
              <>
                <StepIntro title="Messages" text="Shown to students when they start and when they finish. Optional, but a warm welcome goes a long way." />
                <TextAreaField label="Welcome message" optional value={data.welcomeMessage} maxLength={2000} onChange={(e) => update({ welcomeMessage: e.target.value })} />
                <TextAreaField label="Congratulations message" optional value={data.congratsMessage} maxLength={2000} onChange={(e) => update({ congratsMessage: e.target.value })} />
              </>
            )}
          </fieldset>

          {step === 'submit' && (
            <div className="space-y-8">
              <StepIntro title="Review & submit" text="A Grove reviewer checks every course before it goes live — usually within a few working days. You’ll get a notification either way." />
              <ul className="border-t hairline">
                {problems.length === 0 ? (
                  <li className="flex items-center gap-3 border-b hairline py-3 text-grove-300">
                    <Check aria-hidden className="size-4" /> Everything required is in place.
                  </li>
                ) : (
                  problems.map((p) => (
                    <li key={p} className="flex items-start gap-3 border-b hairline py-3 text-sm">
                      <Circle aria-hidden className="mt-0.5 size-4 shrink-0 text-sun-500" />
                      {p}
                    </li>
                  ))
                )}
              </ul>
              <div aria-live="polite">{submitResult && <Notice tone={submitResult.ok ? 'success' : 'error'}>{submitResult.text}</Notice>}</div>
              {status === 'draft' || status === 'rejected' ? (
                <button type="button" onClick={submit} disabled={submitting || problems.length > 0 || readOnly} className={buttonClass('primary', 'lg')}>
                  {submitting && <Loader2 aria-hidden className="size-4 animate-spin" />}
                  Submit for review
                </button>
              ) : (
                <p className="text-sm text-mute">
                  {status === 'in_review' ? 'Submitted — waiting for a reviewer.' : status === 'published' ? 'This course is already live.' : 'Restore this course to draft from your course list to resubmit it.'}
                </p>
              )}
            </div>
          )}

          {/* Step pager */}
          <div className="mt-12 flex justify-between border-t hairline pt-6">
            {stepIndex > 0 ? (
              <button type="button" onClick={() => goto(STEPS[stepIndex - 1].id)} className={buttonClass('ghost', 'md')}>
                <ArrowLeft aria-hidden className="size-4" /> {STEPS[stepIndex - 1].label}
              </button>
            ) : (
              <span />
            )}
            {stepIndex < STEPS.length - 1 && (
              <button type="button" onClick={() => goto(STEPS[stepIndex + 1].id)} className={buttonClass('outline', 'md')}>
                {STEPS[stepIndex + 1].label} <ArrowRight aria-hidden className="size-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function StepIntro({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <h2 className="display text-3xl">{title}</h2>
      <p className="mt-2 max-w-2xl text-mute">{text}</p>
    </div>
  )
}
