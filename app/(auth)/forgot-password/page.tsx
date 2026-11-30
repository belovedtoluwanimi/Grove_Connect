import type { Metadata } from 'next'
import Link from 'next/link'
import { ForgotForm } from '@/components/auth/forms'

export const metadata: Metadata = { title: 'Reset your password', robots: { index: false } }

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="display text-4xl">Forgot your password?</h1>
      <p className="mt-2 text-mute">Enter your email and we’ll send you a link to choose a new one.</p>
      <div className="mt-10"><ForgotForm /></div>
      <p className="mt-6 text-sm text-mute"><Link href="/login" className="text-paper underline underline-offset-4">Back to sign in</Link></p>
    </>
  )
}
