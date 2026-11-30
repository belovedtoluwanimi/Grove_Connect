'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { endOtherSessions, endSession, getCurrentUser, requestMeta, startSession, assertUser } from '@/lib/auth/session'
import { becomeTutor, changePassword, disableTwoFactor, issueEmailCode, logIn, requestPasswordReset, resetPassword, signUp, verifyEmailCode } from '@/lib/services/auth'
import { runAction, ServiceError, type ActionResult } from '@/lib/services/errors'
import { rateLimit } from '@/lib/rate-limit'
import { safeRedirectPath } from '@/lib/media'
import { isEmailConfigured } from '@/lib/email'
import { env } from '@/lib/env'

const TWO_FACTOR_COOKIE = 'gc_2fa'

async function throttle(scope: string, limit: number, windowSeconds: number, extra = '') {
  const { ip } = await requestMeta()
  if (!(await rateLimit(`${scope}:${ip}${extra}`, limit, windowSeconds))) {
    throw new ServiceError('Too many attempts. Please wait a few minutes and try again.', 'rate_limited')
  }
}

export async function signUpAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const next = safeRedirectPath(String(form.get('next') ?? ''), '')
  const asTutor = form.get('intent') === 'teach'
  const result = await runAction(async () => {
    await throttle('signup', 10, 3600)
    const user = await signUp({
      fullName: String(form.get('fullName') ?? ''),
      email: String(form.get('email') ?? ''),
      password: String(form.get('password') ?? ''),
      primaryInterest: String(form.get('primaryInterest') ?? '') || undefined,
      asTutor,
    })
    await startSession(user.id)
    return { ok: true }
  })
  if (result.ok) redirect(next || (asTutor ? '/studio?welcome=1' : '/courses?welcome=1'))
  return result
}

export async function logInAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const email = String(form.get('email') ?? '').toLowerCase().trim()
  const next = safeRedirectPath(String(form.get('next') ?? ''), '/dashboard')
  let destination: string | null = null
  const result = await runAction(async () => {
    await throttle('login', 20, 900)
    await throttle('login-email', 8, 900, `:${email}`)
    const outcome = await logIn(email, String(form.get('password') ?? ''))
    if (outcome.kind === 'two_factor') {
      const jar = await cookies()
      jar.set(TWO_FACTOR_COOKIE, outcome.challengeId, { httpOnly: true, secure: env.isProduction, sameSite: 'lax', path: '/', maxAge: 600 })
      destination = `/login/verify?next=${encodeURIComponent(next)}`
    } else {
      await startSession(outcome.userId)
      destination = next
    }
    return { ok: true }
  })
  if (result.ok && destination) redirect(destination)
  return result
}

export async function verifyTwoFactorAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const next = safeRedirectPath(String(form.get('next') ?? ''), '/dashboard')
  const result = await runAction(async () => {
    await throttle('2fa', 30, 900)
    const jar = await cookies()
    const challengeId = jar.get(TWO_FACTOR_COOKIE)?.value
    if (!challengeId) throw new ServiceError('Your sign-in session expired. Sign in again.', 'expired')
    const userId = await verifyEmailCode(challengeId, String(form.get('code') ?? ''), 'two_factor_login')
    jar.delete(TWO_FACTOR_COOKIE)
    await startSession(userId)
    return { ok: true }
  })
  if (result.ok) redirect(next)
  return result
}

export async function logOutAction() {
  await endSession()
  redirect('/')
}

export async function forgotPasswordAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    await throttle('reset', 5, 3600)
    await requestPasswordReset(String(form.get('email') ?? ''))
    return { ok: true, message: 'If an account exists for that email, a reset link is on its way. It expires in one hour.' }
  })
}

export async function resetPasswordAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const result = await runAction(async () => {
    await throttle('reset-confirm', 10, 3600)
    const userId = await resetPassword(String(form.get('token') ?? ''), String(form.get('password') ?? ''))
    await startSession(userId)
    return { ok: true }
  })
  if (result.ok) redirect('/dashboard?reset=1')
  return result
}

export async function changePasswordAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser()
    await throttle('change-password', 10, 3600, `:${user.id}`)
    await changePassword(user.id, String(form.get('currentPassword') ?? ''), String(form.get('newPassword') ?? ''))
    await endOtherSessions(user.id)
    return { ok: true, message: 'Password updated. Other devices have been signed out.' }
  })
}

export async function startTwoFactorEnableAction(): Promise<ActionResult<{ challengeId: string }>> {
  return runAction(async () => {
    const user = await assertUser()
    if (!isEmailConfigured() && env.isProduction) throw new ServiceError('Two-step verification needs email delivery, which is not configured yet.')
    await throttle('2fa-send', 5, 3600, `:${user.id}`)
    const challengeId = await issueEmailCode(user.id, user.email, 'two_factor_enable')
    const jar = await cookies()
    jar.set(TWO_FACTOR_COOKIE, challengeId, { httpOnly: true, secure: env.isProduction, sameSite: 'lax', path: '/', maxAge: 600 })
    return { ok: true, message: `We sent a 6-digit code to ${user.email}.` }
  })
}

export async function confirmTwoFactorEnableAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser()
    const jar = await cookies()
    const challengeId = jar.get(TWO_FACTOR_COOKIE)?.value
    if (!challengeId) throw new ServiceError('The code expired. Send a new one.')
    const userId = await verifyEmailCode(challengeId, String(form.get('code') ?? ''), 'two_factor_enable')
    if (userId !== user.id) throw new ServiceError('That code belongs to a different account.')
    jar.delete(TWO_FACTOR_COOKIE)
    return { ok: true, message: 'Two-step verification is on. We’ll email you a code each time you sign in.' }
  })
}

export async function disableTwoFactorAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser()
    await disableTwoFactor(user.id, String(form.get('password') ?? ''))
    return { ok: true, message: 'Two-step verification is off.' }
  })
}

export async function signOutOtherDevicesAction(): Promise<ActionResult> {
  return runAction(async () => {
    const user = await assertUser()
    await endOtherSessions(user.id)
    return { ok: true, message: 'Signed out of all other devices.' }
  })
}

export async function becomeTutorAction() {
  const user = await getCurrentUser()
  if (!user) redirect('/signup?intent=teach')
  if (user.role === 'student') await becomeTutor(user.id)
  redirect('/studio?welcome=1')
}
