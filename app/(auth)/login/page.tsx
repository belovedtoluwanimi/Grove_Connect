import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/auth/session'
import { safeRedirectPath } from '@/lib/media'
import { LoginForm } from '@/components/auth/forms'
import { OAuthButtons } from '@/components/auth/oauth-buttons'
import { Notice } from '@/components/ui/notice'

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } }

const OAUTH_ERRORS: Record<string, string> = {
  oauth: 'We couldn’t sign you in with that provider. Please try again.',
  oauth_cancelled: 'Sign-in was cancelled. Choose an account to continue, or use email instead.',
  oauth_session: 'Your sign-in session expired or was started on a different address. Please try again.',
  oauth_email: 'That account has no verified email we can use. Try another sign-in method.',
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams
  const destination = safeRedirectPath(next, '/dashboard')
  if (await getCurrentUser()) redirect(destination)
  return (
    <>
      <h1 className="display text-4xl">Welcome back</h1>
      <p className="mt-2 text-mute">
        New to Grove? <Link href={`/signup${next ? `?next=${encodeURIComponent(destination)}` : ''}`} className="text-paper underline underline-offset-4">Create a free account</Link>
      </p>
      <div className="mt-10 space-y-6">
        {error && <Notice tone="error">{OAUTH_ERRORS[error] ?? OAUTH_ERRORS.oauth}</Notice>}
        <OAuthButtons next={destination} />
        <LoginForm next={destination} />
      </div>
    </>
  )
}
