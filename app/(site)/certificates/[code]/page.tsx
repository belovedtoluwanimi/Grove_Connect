import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { getCertificate } from '@/lib/services/learning'
import { GroveMark } from '@/components/site/logo'
import { PrintButton } from '@/components/course/print-button'

const load = cache((code: string) => getCertificate(code))

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const cert = await load((await params).code)
  if (!cert) return { title: 'Certificate not found', robots: { index: false } }
  return { title: `${cert.studentName} — ${cert.courseTitle}`, description: `Verified Grove Academy certificate of completion for ${cert.courseTitle}.`, robots: { index: false } }
}

export default async function CertificatePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const cert = await load(code)
  if (!cert) notFound()
  const issued = cert.issuedAt.toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <div className="container-page max-w-5xl py-12">
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-grove-300">✓ Verified Grove Academy certificate</p>
        <PrintButton />
      </div>
      <article className="surface-paper relative aspect-[1.414/1] w-full overflow-hidden border-8 border-paper-2 p-6 sm:p-12 print:border-0">
        <div className="flex h-full flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-grove-700"><GroveMark className="size-6 sm:size-8" /><span className="display text-base sm:text-xl">Grove Academy</span></span>
            <span className="eyebrow text-[0.6rem] text-mute-ink sm:text-xs">Certificate of completion</span>
          </div>
          <div>
            <p className="text-xs text-mute-ink sm:text-sm">This certifies that</p>
            <p className="display mt-1 text-3xl sm:mt-3 sm:text-6xl">{cert.studentName}</p>
            <p className="mt-2 text-xs text-mute-ink sm:mt-5 sm:text-sm">completed every lesson of</p>
            <p className="display mt-1 text-lg leading-tight sm:mt-2 sm:text-3xl">{cert.courseTitle}</p>
          </div>
          <div className="grid grid-cols-3 gap-4 border-t border-ink/15 pt-3 text-[0.6rem] sm:pt-5 sm:text-xs">
            <div><p className="text-mute-ink">Tutor</p><p className="font-medium">{cert.instructorName}</p></div>
            <div><p className="text-mute-ink">Issued</p><p className="font-medium">{issued}</p></div>
            <div><p className="text-mute-ink">Verify</p><p className="break-all font-mono">{code}</p></div>
          </div>
        </div>
      </article>
      <p className="no-print mt-6 text-sm text-mute">
        Anyone can confirm this certificate at this page’s address. <Link href={`/courses/${cert.courseSlug}`} className="text-paper underline underline-offset-4">View the course</Link>
      </p>
    </div>
  )
}
