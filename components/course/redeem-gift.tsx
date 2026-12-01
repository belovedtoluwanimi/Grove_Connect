'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Loader2 } from 'lucide-react'
import { redeemGiftAction } from '@/app/actions/commerce'
import { buttonClass } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'

export function RedeemGiftButton({ code }: { code: string }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  return (
    <div className="space-y-3">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null)
            const result = await redeemGiftAction(code)
            if (!result.ok) return setError(result.error)
            router.push(`/learn/${result.data!.slug}`)
          })
        }
        className={buttonClass('primary', 'lg', 'w-full sm:w-auto')}
      >
        {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
        Redeem and start learning
      </button>
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  )
}
