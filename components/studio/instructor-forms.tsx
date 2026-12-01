'use client'

import { useActionState, useState, useTransition } from 'react'
import { Check, Copy } from 'lucide-react'
import { answerQuestionAction, createCouponAction, giveFeedbackAction, postAnnouncementAction, setCouponActiveAction } from '@/app/actions/instructor'
import { FormResult, SubmitButton } from '@/components/ui/form-bits'
import { SelectField, TextAreaField, TextField } from '@/components/ui/field'
import { buttonClass } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'

type CourseOption = { id: string; title: string }

export function CouponForm({ courses, isAdmin }: { courses: CourseOption[]; isAdmin: boolean }) {
  const [state, action] = useActionState(createCouponAction, null)
  const [courseId, setCourseId] = useState(courses[0]?.id ?? (isAdmin ? 'all' : ''))
  const e = state && !state.ok ? state.fieldErrors : undefined
  return (
    <form action={action} className="space-y-5">
      <SelectField name="courseId" label="Course" value={courseId} onChange={(ev) => setCourseId(ev.target.value)} required>
        {isAdmin && <option value="all">All courses (site-wide sale)</option>}
        {courses.map((c) => (
          <option key={c.id} value={c.id}>{c.title || 'Untitled course'}</option>
        ))}
      </SelectField>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField name="code" label="Code" placeholder="LAUNCH50" required minLength={4} maxLength={40} hint="Letters, numbers, - and _" error={e?.code} className="uppercase" />
        <TextField name="percentOff" label="Discount (%)" type="number" min={1} max={100} required defaultValue={50} error={e?.percentOff} />
        <TextField name="maxRedemptions" label="Max uses" type="number" min={1} optional hint="Leave blank for unlimited" />
        <TextField name="expiresAt" label="Expires" type="date" optional />
      </div>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="notifyWishlist" className="size-4 accent-[#1fa971]" /> Email learners who saved {courseId === 'all' ? 'any course' : 'this course'} to their wishlist
      </label>
      {courseId === 'all' && (
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" name="autoApply" className="size-4 accent-[#1fa971]" /> Apply automatically at checkout (no code needed)
        </label>
      )}
      <FormResult state={state} />
      <SubmitButton pendingText="Creating…">Create coupon</SubmitButton>
    </form>
  )
}

export function CouponToggle({ id, active }: { id: string; active: boolean }) {
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await setCouponActiveAction(id, !active)
            setError(r.ok ? null : r.error)
          })
        }
        className={buttonClass('outline', 'sm')}
      >
        {active ? 'Switch off' : 'Turn on'}
      </button>
      {error && <span className="ml-2 text-xs text-danger-400">{error}</span>}
    </>
  )
}

export function CopyText({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(text).then(
          () => {
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          },
          () => {},
        )
      }}
      className="inline-flex items-center gap-1 text-xs text-grove-300 hover:text-grove-100"
    >
      {copied ? <Check aria-hidden className="size-3.5" /> : <Copy aria-hidden className="size-3.5" />}
      {copied ? 'Copied' : label}
    </button>
  )
}

export function AnswerForm({ questionId }: { questionId: string }) {
  const [state, action] = useActionState(answerQuestionAction.bind(null, questionId), null)
  if (state?.ok) return <FormResult state={state} />
  return (
    <form action={action} className="mt-4 space-y-3">
      <TextAreaField name="body" label="Your answer" required minLength={2} maxLength={5000} rows={3} />
      <FormResult state={state} />
      <SubmitButton size="sm" pendingText="Posting…">Post answer</SubmitButton>
    </form>
  )
}

export function AnnouncementForm({ courses }: { courses: CourseOption[] }) {
  const [state, action] = useActionState(postAnnouncementAction, null)
  if (courses.length === 0) return <Notice>Publish a course first — announcements go to its enrolled learners.</Notice>
  return (
    <form action={action} className="space-y-5">
      <SelectField name="courseId" label="Course" required>
        {courses.map((c) => (
          <option key={c.id} value={c.id}>{c.title}</option>
        ))}
      </SelectField>
      <TextField name="title" label="Title" required minLength={3} maxLength={150} />
      <TextAreaField name="body" label="Message" required minLength={10} maxLength={5000} rows={6} hint="New lessons, live sessions, bonus resources — anything your learners should know." />
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="sendEmail" defaultChecked className="size-4 accent-[#1fa971]" /> Also email it (learners who turned off course emails won’t get one)
      </label>
      <FormResult state={state} />
      <SubmitButton pendingText="Sending…">Send announcement</SubmitButton>
    </form>
  )
}

export function FeedbackForm({ submissionId, initial }: { submissionId: string; initial: string | null }) {
  const [state, action] = useActionState(giveFeedbackAction.bind(null, submissionId), null)
  return (
    <form action={action} className="mt-4 space-y-3">
      <TextAreaField name="feedback" label={initial ? 'Update feedback' : 'Feedback'} defaultValue={initial ?? ''} required minLength={5} maxLength={5000} rows={4} />
      <FormResult state={state} />
      <SubmitButton size="sm" pendingText="Sending…">{initial ? 'Update feedback' : 'Send feedback'}</SubmitButton>
    </form>
  )
}
