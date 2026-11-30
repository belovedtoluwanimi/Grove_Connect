import type { Metadata } from 'next'
import { requireRole } from '@/lib/auth/session'
import { getPendingCounts } from '@/lib/services/admin'
import { AdminNav } from '@/components/admin/forms'

export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false } }

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireRole(['admin'], '/admin')
  const counts = await getPendingCounts()
  return (
    <div className="container-page pb-24">
      <div className="pt-8">
        <p className="eyebrow mb-4 text-mute">Grove admin</p>
        <AdminNav counts={counts} />
      </div>
      {children}
    </div>
  )
}
