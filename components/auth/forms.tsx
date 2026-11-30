'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { forgotPasswordAction, logInAction, resetPasswordAction, signUpAction, verifyTwoFactorAction } from '@/app/actions/auth'
import { TextField, SelectField } from '@/components/ui/field'
import { FormResult, SubmitButton } from '@/components/ui/form-bits'

const INTERESTS = ['Video & film', 'Content creation & YouTube', 'Web & software development', 'Design & branding', 'Music & audio', 'Business & marketing', 'Something else']

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState(logInAction, null)
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next ?? ''} />
      <TextField label="Email" name="email" type="email" autoComplete="email" required inputMode="email" />
      <div className="space-y-2">
        <TextField label="Password" name="password" type="password" autoComplete="current-password" required />
        <Link href="/forgot-password" className="text-xs text-mute underline-offset-4 hover:text-paper hover:underline">Forgot your password?</Link>
      </div>
      <FormResult state={state} />
      <SubmitButton className="w-full" pendingText="Signing in…">Sign in</SubmitButton>
    </form>
  )
}

export function SignupForm({ next, intent }: { next?: string; intent?: string }) {
  const [state, action] = useActionState(signUpAction, null)
  const errors = state && !state.ok ? state.fieldErrors : undefined
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next ?? ''} />
      <input type="hidden" name="intent" value={intent ?? ''} />
      <TextField label="Full name" name="fullName" autoComplete="name" required error={errors?.fullName} />
      <TextField label="Email" name="email" type="email" autoComplete="email" inputMode="email" required error={errors?.email} />
      <TextField label="Password" name="password" type="password" autoComplete="new-password" required minLength={8} hint="At least 8 characters." error={errors?.password} />
      {intent !== 'teach' && (
        <SelectField label="What do you want to learn first?" name="primaryInterest" optional defaultValue="">
          <option value="">Choose one</option>
          {INTERESTS.map((i) => <option key={i}>{i}</option>)}
        </SelectField>
      )}
      <FormResult state={state && !state.ok && !state.fieldErrors ? state : null} />
      <SubmitButton className="w-full" pendingText="Creating your account…">{intent === 'teach' ? 'Create tutor account' : 'Create account'}</SubmitButton>
      <p className="text-xs leading-relaxed text-mute">
        By continuing you agree to our <Link href="/terms" className="underline underline-offset-4">Terms</Link> and <Link href="/privacy" className="underline underline-offset-4">Privacy Policy</Link>.
      </p>
    </form>
  )
}

export function VerifyForm({ next }: { next?: string }) {
  const [state, action] = useActionState(verifyTwoFactorAction, null)
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value={next ?? ''} />
      <TextField label="6-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus className="[&_input]:text-center [&_input]:text-2xl [&_input]:tracking-[0.4em] [&_input]:tabular" />
      <FormResult state={state} />
      <SubmitButton className="w-full" pendingText="Checking…">Verify and sign in</SubmitButton>
    </form>
  )
}

export function ForgotForm() {
  const [state, action] = useActionState(forgotPasswordAction, null)
  if (state?.ok) return <FormResult state={state} />
  return (
    <form action={action} className="space-y-5">
      <TextField label="Email" name="email" type="email" autoComplete="email" required />
      <FormResult state={state} />
      <SubmitButton className="w-full" pendingText="Sending…">Send reset link</SubmitButton>
    </form>
  )
}

export function ResetForm({ token }: { token: string }) {
  const [state, action] = useActionState(resetPasswordAction, null)
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="token" value={token} />
      <TextField label="New password" name="password" type="password" autoComplete="new-password" minLength={8} required hint="At least 8 characters." error={state && !state.ok ? state.fieldErrors?.password : undefined} />
      <FormResult state={state && !state.ok && !state.fieldErrors ? state : null} />
      <SubmitButton className="w-full" pendingText="Saving…">Save new password</SubmitButton>
    </form>
  )
}
