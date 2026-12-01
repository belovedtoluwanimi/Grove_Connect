'use client'

import { useState, useTransition } from 'react'
import { Gift, Loader2 } from 'lucide-react'
import { checkoutAction } from '@/app/actions/commerce'
import { TextField, TextAreaField } from '@/components/ui/field'
import { buttonClass } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'

export function GiftForm({ courseId, couponCode, priceLabel }: { courseId: string; couponCode: string | null; priceLabel: string }) {
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function submit(form: FormData) {
    setError(null)
    startTransition(async () => {
      const result = await checkoutAction([courseId], couponCode ? [couponCode] : [], {
        email: String(form.get('email') ?? ''),
        name: String(form.get('name') ?? ''),
        message: String(form.get('message') ?? ''),
      })
      if (!result.ok) return setError(result.error)
      if (result.data?.url) window.location.assign(result.data.url)
    })
  }

  return (
    <form action={submit} className="space-y-6">
      <TextField label="Recipient’s email" name="email" type="email" autoComplete="off" required hint="We’ll email them a link to redeem the course once your payment is confirmed." />
      <TextField label="Recipient’s name" name="name" optional maxLength={80} />
      <TextAreaField label="Personal message" name="message" optional maxLength={500} rows={4} />
      {error && <Notice tone="error">{error}</Notice>}
      <button type="submit" disabled={pending} className={buttonClass('primary', 'lg', 'w-full')}>
        {pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Gift aria-hidden className="size-4" />}
        Pay {priceLabel} and send gift
      </button>
      <p className="text-xs text-mute">Secure payment by Paystack. The recipient gets lifetime access — you won’t be enrolled yourself.</p>
    </form>
  )
}
