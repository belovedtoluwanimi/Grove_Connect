import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { requireRole } from '@/lib/auth/session'
import { revealKycSubmission } from '@/lib/services/admin'
import { PageHeader } from '@/components/app/page-header'
import { Badge } from '@/components/ui/misc'
import { Notice } from '@/components/ui/notice'
import { KycDecision } from '@/components/admin/forms'
import { formatDate } from '@/components/admin/table'

export const dynamic = 'force-dynamic'

export default async function KycDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireRole(['admin'], '/admin/users?filter=kyc')
  const { id } = await params
  const row = await revealKycSubmission(admin.id, id)
  if (!row) notFound()
  const { submission } = row
  return (
    <>
      <Link href="/admin/users?filter=kyc" className="mt-6 inline-flex items-center gap-2 text-sm text-mute hover:text-paper">
        <ArrowLeft aria-hidden className="size-4" /> Verification queue
      </Link>
      <PageHeader title={submission.legalName} description={`${row.name} · ${row.email}`} actions={<Badge tone={submission.status === 'verified' ? 'grove' : submission.status === 'rejected' ? 'danger' : 'sun'}>{submission.status}</Badge>} />
      <Notice className="mt-8" tone="warning">This view shows sensitive identity data and has been recorded in the audit log.</Notice>
      <div className="mt-8 grid gap-10 md:grid-cols-2">
        <dl className="grid grid-cols-[8rem_1fr] gap-y-3 text-sm">
          <dt className="text-mute">ID type</dt><dd>{submission.idType}</dd>
          <dt className="text-mute">ID number</dt><dd className="font-mono tabular">{submission.idNumber}</dd>
          <dt className="text-mute">Legal name</dt><dd>{submission.legalName}</dd>
          <dt className="text-mute">Submitted</dt><dd>{formatDate(submission.createdAt, true)}</dd>
          {submission.reviewedAt && (<><dt className="text-mute">Reviewed</dt><dd>{formatDate(submission.reviewedAt, true)}</dd></>)}
          {submission.reviewNote && (<><dt className="text-mute">Note</dt><dd>{submission.reviewNote}</dd></>)}
        </dl>
        {submission.status === 'pending' && (
          <section className="border hairline bg-coal p-5">
            <h2 className="eyebrow text-mute">Decision</h2>
            <p className="mt-2 text-sm text-mute">Confirm the name matches the tutor’s account and payout details before approving.</p>
            <div className="mt-4"><KycDecision submissionId={submission.id} /></div>
          </section>
        )}
      </div>
    </>
  )
}
