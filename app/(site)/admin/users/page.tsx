import Link from 'next/link'
import { requireRole } from '@/lib/auth/session'
import { listPendingKyc } from '@/lib/services/payouts'
import { maskId, searchUsers } from '@/lib/services/admin'
import { PageHeader, SubNav } from '@/components/app/page-header'
import { Avatar, Badge, EmptyState } from '@/components/ui/misc'
import { buttonClass } from '@/components/ui/button'
import { inputClass } from '@/components/ui/field'
import { DataTable, formatDate } from '@/components/admin/table'
import { KycDecision, RoleForm } from '@/components/admin/forms'

type Search = { q?: string; role?: string; filter?: string; page?: string }

function href(params: Search) {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][])
  return `/admin/users${qs.size ? `?${qs}` : ''}`
}

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<Search> }) {
  const admin = await requireRole(['admin'], '/admin/users')
  const params = await searchParams
  const kycView = params.filter === 'kyc'
  const pending = await listPendingKyc()
  return (
    <>
      <PageHeader title="Users" description="Manage roles and review identity verification for payouts." />
      <div className="mt-6">
        <SubNav
          label="User views"
          current={kycView ? '/admin/users?filter=kyc' : '/admin/users'}
          items={[
            { href: '/admin/users', label: 'All users' },
            { href: '/admin/users?filter=kyc', label: 'Identity verification', count: pending.length },
          ]}
        />
      </div>
      {kycView ? <KycQueue pending={pending} /> : <UserList admin={admin} params={params} />}
    </>
  )
}

function KycQueue({ pending }: { pending: Awaited<ReturnType<typeof listPendingKyc>> }) {
  if (pending.length === 0) return <EmptyState className="mt-8" title="No verifications waiting" />
  return (
    <DataTable
      caption="Pending identity verifications"
      columns={['Tutor', 'Legal name', 'ID', 'Submitted', 'Decision']}
      rows={pending.map(({ submission, name, email }) => ({
        key: submission.id,
        cells: [
          <div key="t">
            <p>{name}</p>
            <p className="text-xs text-mute">{email}</p>
          </div>,
          submission.legalName,
          <div key="id">
            <p>{submission.idType}</p>
            <p className="font-mono text-xs tabular">{maskId(submission.idNumber)}</p>
            <Link href={`/admin/users/kyc/${submission.id}`} className="text-xs text-grove-300 underline underline-offset-4">
              Reveal full details
            </Link>
          </div>,
          formatDate(submission.createdAt, true),
          <KycDecision key="d" submissionId={submission.id} />,
        ],
      }))}
    />
  )
}

async function UserList({ admin, params }: { admin: { id: string }; params: Search }) {
  const page = Number(params.page ?? '1')
  const { rows, hasMore, page: current } = await searchUsers({ q: params.q, role: params.role, page })
  return (
    <>
      <form role="search" action="/admin/users" className="mt-6 flex flex-col gap-3 sm:flex-row">
        <label htmlFor="user-q" className="sr-only">Search users</label>
        <input id="user-q" name="q" defaultValue={params.q} placeholder="Search name or email" className={`${inputClass} sm:max-w-sm`} />
        <label htmlFor="user-role" className="sr-only">Role</label>
        <select id="user-role" name="role" defaultValue={params.role ?? ''} className={`${inputClass} sm:w-40 [&>option]:bg-coal`}>
          <option value="">All roles</option>
          <option value="student">Students</option>
          <option value="tutor">Tutors</option>
          <option value="admin">Admins</option>
        </select>
        <button type="submit" className={buttonClass('solid', 'md')}>Search</button>
      </form>
      {rows.length === 0 ? (
        <EmptyState className="mt-8" title="No users match" />
      ) : (
        <DataTable
          caption="Users"
          columns={['User', 'Joined', 'Status', 'Role']}
          rows={rows.map((u) => ({
            key: u.id,
            cells: [
              <div key="u" className="flex items-center gap-3">
                <Avatar name={u.fullName || u.email} src={u.avatarUrl} size={32} />
                <div className="min-w-0">
                  <p className="truncate">{u.fullName || '—'}</p>
                  <p className="truncate text-xs text-mute">{u.email}</p>
                </div>
              </div>,
              formatDate(u.createdAt),
              <div key="s" className="flex flex-wrap gap-1.5">
                {u.kycStatus !== 'none' && <Badge tone={u.kycStatus === 'verified' ? 'grove' : u.kycStatus === 'rejected' ? 'danger' : 'sun'}>ID {u.kycStatus}</Badge>}
                {u.twoFactorEnabled && <Badge>2FA</Badge>}
              </div>,
              <RoleForm key="r" userId={u.id} role={u.role} disabled={u.id === admin.id} />,
            ],
          }))}
        />
      )}
      <nav aria-label="Pagination" className="mt-6 flex justify-between text-sm">
        {current > 1 ? <Link href={href({ ...params, page: String(current - 1) })} className="text-grove-300">← Previous</Link> : <span />}
        {hasMore && <Link href={href({ ...params, page: String(current + 1) })} className="text-grove-300">Next →</Link>}
      </nav>
    </>
  )
}
