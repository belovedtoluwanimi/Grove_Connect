import { requireRole } from '@/lib/auth/session'
import { StudioNav } from '@/components/studio/studio-nav'

export const metadata = { title: 'Tutor studio', robots: { index: false, follow: false } }

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  await requireRole(['tutor'], '/studio')
  return (
    <div className="container-page pb-24">
      <div className="pt-6">
        <StudioNav />
      </div>
      {children}
    </div>
  )
}
