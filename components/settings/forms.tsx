'use client'

import { useActionState, useState, useTransition } from 'react'
import { updatePreferencesAction, updateProfileAction } from '@/app/actions/account'
import { changePasswordAction, confirmTwoFactorEnableAction, disableTwoFactorAction, signOutOtherDevicesAction, startTwoFactorEnableAction } from '@/app/actions/auth'
import { TextField, TextAreaField, SelectField } from '@/components/ui/field'
import { FormResult, SubmitButton } from '@/components/ui/form-bits'
import { Notice } from '@/components/ui/notice'
import { Avatar } from '@/components/ui/misc'
import { Uploader } from '@/components/app/uploader'
import type { ActionResult } from '@/lib/services/errors'

type Profile = { fullName: string; headline: string; bio: string; website: string; socialYoutube: string; socialLinkedin: string; socialTwitter: string; socialInstagram: string; nationality: string; phone: string; avatarUrl: string }

export function ProfileForm({ user, uploadsEnabled, isTutor }: { user: Profile; uploadsEnabled: boolean; isTutor: boolean }) {
  const [state, action] = useActionState(updateProfileAction, null)
  const [avatar, setAvatar] = useState(user.avatarUrl)
  const e = state && !state.ok ? state.fieldErrors : undefined
  return (
    <form action={action} className="space-y-10">
      <section className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <Avatar name={user.fullName} src={avatar || null} size={80} />
        <div>
          <p className="text-sm font-medium">Profile photo</p>
          {uploadsEnabled ? <Uploader kind="avatar" value={avatar || null} onChange={(url) => setAvatar(url ?? '')} label="Upload photo" preview={false} className="mt-2" /> : <p className="mt-1 text-sm text-mute">Photo uploads aren’t available yet.</p>}
          <input type="hidden" name="avatarUrl" value={avatar} />
          {e?.avatarUrl && <p className="mt-1 text-xs text-danger-400">{e.avatarUrl[0]}</p>}
        </div>
      </section>
      <div className="grid gap-6 sm:grid-cols-2">
        <TextField label="Full name" name="fullName" defaultValue={user.fullName} required autoComplete="name" error={e?.fullName} />
        <TextField label="Headline" name="headline" defaultValue={user.headline} optional placeholder={isTutor ? 'e.g. Film editor & colourist' : 'e.g. Aspiring web developer'} error={e?.headline} />
        <TextAreaField label="Bio" name="bio" defaultValue={user.bio} optional className="sm:col-span-2" hint={isTutor ? 'Shown on your course pages. A clear bio helps your course get approved.' : undefined} error={e?.bio} />
      </div>
      <fieldset className="grid gap-6 border-t hairline pt-8 sm:grid-cols-2">
        <legend className="display mb-2 text-xl">Links</legend>
        <TextField label="Website" name="website" type="url" defaultValue={user.website} optional placeholder="https://" error={e?.website} />
        <TextField label="YouTube" name="socialYoutube" type="url" defaultValue={user.socialYoutube} optional placeholder="https://youtube.com/@you" error={e?.socialYoutube} />
        <TextField label="LinkedIn" name="socialLinkedin" type="url" defaultValue={user.socialLinkedin} optional placeholder="https://linkedin.com/in/you" error={e?.socialLinkedin} />
        <TextField label="X / Twitter" name="socialTwitter" defaultValue={user.socialTwitter} optional placeholder="@handle" error={e?.socialTwitter} />
        <TextField label="Instagram" name="socialInstagram" defaultValue={user.socialInstagram} optional placeholder="@handle" error={e?.socialInstagram} />
      </fieldset>
      <fieldset className="grid gap-6 border-t hairline pt-8 sm:grid-cols-2">
        <legend className="display mb-2 text-xl">Private details</legend>
        <TextField label="Nationality" name="nationality" defaultValue={user.nationality} optional error={e?.nationality} />
        <TextField label="Phone" name="phone" type="tel" defaultValue={user.phone} optional autoComplete="tel" error={e?.phone} />
      </fieldset>
      <FormResult state={state && !state.ok && state.fieldErrors ? null : state} />
      <SubmitButton pendingText="Saving…">Save profile</SubmitButton>
    </form>
  )
}

export function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const [state, action] = useActionState(changePasswordAction, null)
  const e = state && !state.ok ? state.fieldErrors : undefined
  return (
    <section aria-labelledby="pw-heading">
      <h2 id="pw-heading" className="display text-2xl">{hasPassword ? 'Change password' : 'Set a password'}</h2>
      {!hasPassword && <p className="mt-2 text-sm text-mute">You signed up with Google or GitHub. Add a password to also sign in with your email.</p>}
      <form action={action} className="mt-6 max-w-md space-y-5">
        {hasPassword && <TextField label="Current password" name="currentPassword" type="password" autoComplete="current-password" required error={e?.currentPassword} />}
        <TextField label="New password" name="newPassword" type="password" autoComplete="new-password" minLength={8} required hint="At least 8 characters." error={e?.newPassword} />
        <FormResult state={state && !state.ok && state.fieldErrors ? null : state} />
        <SubmitButton variant="solid" pendingText="Saving…">Update password</SubmitButton>
      </form>
    </section>
  )
}

export function TwoFactorPanel({ enabled, emailReady }: { enabled: boolean; emailReady: boolean }) {
  const [sent, setSent] = useState<ActionResult<unknown> | null>(null)
  const [pending, start] = useTransition()
  const [confirmState, confirmAction] = useActionState(confirmTwoFactorEnableAction, null)
  const [disableState, disableAction] = useActionState(disableTwoFactorAction, null)
  const isOn = (enabled && !disableState?.ok) || confirmState?.ok
  return (
    <section aria-labelledby="tfa-heading" className="border-t hairline pt-10">
      <h2 id="tfa-heading" className="display text-2xl">Two-step verification</h2>
      <p className="mt-2 max-w-xl text-sm text-mute">When it’s on, we email you a 6-digit code every time you sign in. Recommended for tutors.</p>
      <p className="mt-4 text-sm">Status: <span className={isOn ? 'text-grove-300' : 'text-mute'}>{isOn ? 'On' : 'Off'}</span></p>
      {isOn ? (
        <form action={disableAction} className="mt-6 max-w-md space-y-4">
          <FormResult state={confirmState} />
          <TextField label="Confirm your password to turn it off" name="password" type="password" autoComplete="current-password" />
          <FormResult state={disableState} />
          <SubmitButton variant="outline" pendingText="Turning off…">Turn off</SubmitButton>
        </form>
      ) : !emailReady ? (
        <Notice tone="info" className="mt-6">Two-step verification will be available once email delivery is set up.</Notice>
      ) : (
        <div className="mt-6 max-w-md space-y-4">
          <button type="button" disabled={pending} onClick={() => start(async () => setSent(await startTwoFactorEnableAction()))} className="h-11 bg-paper px-5 text-sm font-medium text-ink disabled:opacity-60">
            {sent?.ok ? 'Send a new code' : 'Turn on'}
          </button>
          <FormResult state={sent} />
          {sent?.ok && (
            <form action={confirmAction} className="space-y-4">
              <TextField label="Enter the code we emailed you" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required />
              <FormResult state={confirmState} />
              <SubmitButton pendingText="Checking…">Confirm</SubmitButton>
            </form>
          )}
        </div>
      )}
    </section>
  )
}

export function SessionsPanel({ deviceCount }: { deviceCount: number }) {
  const [result, setResult] = useState<ActionResult | null>(null)
  const [pending, start] = useTransition()
  return (
    <section aria-labelledby="devices-heading" className="border-t hairline pt-10">
      <h2 id="devices-heading" className="display text-2xl">Signed-in devices</h2>
      <p className="mt-2 text-sm text-mute">You’re signed in on {deviceCount} device{deviceCount === 1 ? '' : 's'}.</p>
      {deviceCount > 1 && (
        <button type="button" disabled={pending} onClick={() => start(async () => setResult(await signOutOtherDevicesAction()))} className="mt-4 h-10 border border-current/25 px-4 text-sm hover:border-current/60">
          Sign out of all other devices
        </button>
      )}
      <FormResult state={result} />
    </section>
  )
}

export function PreferencesForm({ prefs }: { prefs: { autoplay: boolean; playbackSpeed: number; emailCourseUpdates: boolean; emailProductNews: boolean } }) {
  const [state, action] = useActionState(updatePreferencesAction, null)
  return (
    <form action={action} className="max-w-xl space-y-10">
      <fieldset className="space-y-5">
        <legend className="display mb-2 text-2xl">Playback</legend>
        <label className="flex items-center gap-3"><input type="checkbox" name="autoplay" defaultChecked={prefs.autoplay} className="size-4 accent-[#1fa971]" /> Autoplay videos when a lesson opens</label>
        <SelectField label="Default playback speed" name="playbackSpeed" defaultValue={String(prefs.playbackSpeed)} className="max-w-xs">
          {[0.75, 1, 1.25, 1.5, 1.75, 2].map((s) => <option key={s} value={s}>{s}×</option>)}
        </SelectField>
      </fieldset>
      <fieldset className="space-y-4 border-t hairline pt-8">
        <legend className="display mb-2 text-2xl">Email</legend>
        <label className="flex items-center gap-3"><input type="checkbox" name="emailCourseUpdates" defaultChecked={prefs.emailCourseUpdates} className="size-4 accent-[#1fa971]" /> Updates about courses I’m taking or teaching</label>
        <label className="flex items-center gap-3"><input type="checkbox" name="emailProductNews" defaultChecked={prefs.emailProductNews} className="size-4 accent-[#1fa971]" /> News about Grove programmes and events</label>
        <p className="text-xs text-mute">Security emails (sign-in codes, password resets, payment receipts) are always sent.</p>
      </fieldset>
      <FormResult state={state} />
      <SubmitButton pendingText="Saving…">Save preferences</SubmitButton>
    </form>
  )
}
