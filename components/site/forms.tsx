'use client'

import { useActionState } from 'react'
import { contactAction, waitlistAction } from '@/app/actions/account'
import { TextField, TextAreaField, SelectField } from '@/components/ui/field'
import { FormResult, SubmitButton } from '@/components/ui/form-bits'
import { CONTACT_TOPICS } from '@/lib/contact-topics'

export function WaitlistForm({ list, cta = 'Join the waitlist' }: { list: 'mentorship' | 'community'; cta?: string }) {
  const [state, action] = useActionState(waitlistAction.bind(null, list), null)
  if (state?.ok) return <FormResult state={state} />
  return (
    <form action={action} className="flex max-w-md flex-col gap-3 sm:flex-row sm:items-end">
      <TextField label="Email" name="email" type="email" autoComplete="email" required className="flex-1" />
      <SubmitButton pendingText="Joining…">{cta}</SubmitButton>
      <div className="sm:hidden"><FormResult state={state} /></div>
      <div className="hidden sm:block sm:w-full"><FormResult state={state} /></div>
    </form>
  )
}

export function ContactForm({ defaultTopic }: { defaultTopic?: string }) {
  const [state, action] = useActionState(contactAction, null)
  const e = state && !state.ok ? state.fieldErrors : undefined
  if (state?.ok) return <FormResult state={state} />
  return (
    <form action={action} className="space-y-6" noValidate>
      <div className="grid gap-6 sm:grid-cols-2">
        <TextField label="Your name" name="name" autoComplete="name" required error={e?.name} />
        <TextField label="Email" name="email" type="email" autoComplete="email" required error={e?.email} />
      </div>
      <SelectField label="What’s it about?" name="topic" defaultValue={CONTACT_TOPICS.find((t) => t === defaultTopic) ?? CONTACT_TOPICS[0]} error={e?.topic}>
        {CONTACT_TOPICS.map((t) => <option key={t}>{t}</option>)}
      </SelectField>
      <TextAreaField label="Message" name="message" required rows={6} error={e?.message} />
      {/* Honeypot for bots — hidden from people and assistive tech. */}
      <div aria-hidden className="absolute -left-[9999px]"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <FormResult state={state && !state.ok && state.fieldErrors ? null : state} />
      <SubmitButton pendingText="Sending…">Send message</SubmitButton>
    </form>
  )
}
