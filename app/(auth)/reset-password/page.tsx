import type { Metadata } from 'next'
import Link from 'next/link'
import { ResetForm } from '@/components/auth/forms'
import { Notice } from '@/components/ui/notice'

export const metadata: Metadata = { title: 'Choose a new password', robots: { index: false } }

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams
  return (
    <>
      <h1 className="display text-4xl">Choose a new password</h1>
      <div className="mt-10">
        {token ? <ResetForm token={token} /> : <Notice tone="error" title="This link is incomplete">Open the link from your email again, or <Link href="/forgot-password" className="underline">request a new one</Link>.</Notice>}
      </div>
    </>
  )
}
