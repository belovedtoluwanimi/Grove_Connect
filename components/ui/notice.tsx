import type { ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'
import { cn } from '@/lib/cn'

const tones = {
  info: { icon: Info, cls: 'border-current/20' },
  success: { icon: CheckCircle2, cls: 'border-grove-500/60 text-grove-300 [.surface-paper_&]:text-grove-700' },
  warning: { icon: AlertTriangle, cls: 'border-sun-500/60 text-sun-400 [.surface-paper_&]:text-[#8a5a10]' },
  error: { icon: XCircle, cls: 'border-danger-500/60 text-danger-400 [.surface-paper_&]:text-danger-500' },
}

export function Notice({ tone = 'info', title, children, className }: { tone?: keyof typeof tones; title?: ReactNode; children?: ReactNode; className?: string }) {
  const { icon: Icon, cls } = tones[tone]
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cn('flex gap-3 border-l-2 bg-current/[0.03] px-4 py-3 text-sm', cls, className)}>
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 space-y-1">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className="text-paper-2/90 [.surface-paper_&]:text-mute-ink">{children}</div>}
      </div>
    </div>
  )
}
