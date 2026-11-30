import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { safeRedirectPath } from '@/lib/media'
import { VerifyForm } from '@/components/auth/forms'

export const metadata: Metadata = { title: 'Enter your code', robots: { index: false } }

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams
  if (!(await cookies()).get('gc_2fa')) redirect('/login')
  return (
    <>
      <p className="eyebrow text-grove-300">Two-step verification</p>
      <h1 className="display mt-3 text-4xl">Check your email</h1>
      <p className="mt-2 text-mute">We sent a 6-digit code to your inbox. It expires in 10 minutes.</p>
      <div className="mt-10">
        <VerifyForm next={safeRedirectPath(next, '/dashboard')} />
      </div>
      <p className="mt-6 text-sm text-mute">
        Didn’t get it? <Link href="/login" className="text-paper underline underline-offset-4">Sign in again</Link> to send a new code.
      </p>
    </>
  )
}
