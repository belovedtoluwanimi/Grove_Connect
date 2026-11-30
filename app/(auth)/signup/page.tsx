import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/auth/session'
import { safeRedirectPath } from '@/lib/media'
import { SignupForm } from '@/components/auth/forms'
import { OAuthButtons } from '@/components/auth/oauth-buttons'

export const metadata: Metadata = { title: 'Create your account', description: 'Join Grove Connect to take practical courses or teach your own.' }

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string; intent?: string }> }) {
  const { next, intent } = await searchParams
  const teach = intent === 'teach'
  const user = await getCurrentUser()
  if (user) redirect(teach ? '/teach' : safeRedirectPath(next, '/dashboard'))
  return (
    <>
      {teach && <p className="eyebrow text-grove-300">Teach on Grove</p>}
      <h1 className="display mt-3 text-4xl">{teach ? 'Start teaching' : 'Join Grove'}</h1>
      <p className="mt-2 text-mute">
        Already have an account? <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="text-paper underline underline-offset-4">Sign in</Link>
      </p>
      <div className="mt-10 space-y-6">
        {!teach && <OAuthButtons next={safeRedirectPath(next, '/courses')} />}
        <SignupForm next={next ? safeRedirectPath(next, '') : undefined} intent={intent} />
      </div>
    </>
  )
}
