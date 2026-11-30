'use client'

import { useActionState, useEffect, useState } from 'react'
import { requestPayoutAction, savePayoutAccountAction, submitKycAction } from '@/app/actions/studio'
import { FormResult, SubmitButton } from '@/components/ui/form-bits'
import { SelectField, TextField } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/cn'

export function KycForm({ idTypes }: { idTypes: string[] }) {
  const [state, action] = useActionState(submitKycAction, null)
  return (
    <form action={action} className="space-y-5">
      <TextField name="legalName" label="Full legal name" hint="Exactly as it appears on your ID" autoComplete="name" required maxLength={120} />
      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField name="idType" label="ID type" required defaultValue="NIN">
          {idTypes.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </SelectField>
        <TextField name="idNumber" label="ID number" required maxLength={40} autoComplete="off" />
      </div>
      <FormResult state={state} />
      <SubmitButton pendingText="Submitting…">Submit for verification</SubmitButton>
    </form>
  )
}

type Method = 'bank' | 'paypal' | 'crypto'

export function PayoutAccountForm({ bankLookup, hasAccount }: { bankLookup: boolean; hasAccount: boolean }) {
  const [state, action] = useActionState(savePayoutAccountAction, null)
  const [method, setMethod] = useState<Method>('bank')
  const [banks, setBanks] = useState<{ name: string; code: string }[] | null>(null)
  const [bankError, setBankError] = useState<string | null>(null)
  const [bankCode, setBankCode] = useState('')

  useEffect(() => {
    if (method !== 'bank' || banks || !bankLookup) return
    let cancelled = false
    fetch('/api/banks')
      .then(async (res) => {
        const body = (await res.json()) as { banks?: { name: string; code: string }[]; error?: string }
        if (cancelled) return
        if (res.ok && body.banks) setBanks(body.banks)
        else setBankError(body.error ?? 'Could not load banks.')
      })
      .catch(() => !cancelled && setBankError('Could not load banks. Check your connection.'))
    return () => {
      cancelled = true
    }
  }, [method, banks, bankLookup])

  const bankName = banks?.find((b) => b.code === bankCode)?.name ?? ''

  return (
    <form action={action} className="space-y-6">
      <div role="tablist" aria-label="Payout method" className="flex border-b hairline">
        {(['bank', 'paypal', 'crypto'] as const).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={method === m} onClick={() => setMethod(m)} className={cn('-mb-px min-h-11 border-b-2 px-4 text-sm', method === m ? 'border-grove-400 text-paper' : 'border-transparent text-mute hover:text-paper')}>
            {m === 'bank' ? 'Nigerian bank' : m === 'paypal' ? 'PayPal' : 'Crypto'}
          </button>
        ))}
      </div>
      <input type="hidden" name="method" value={method} />

      {method === 'bank' &&
        (!bankLookup ? (
          <Notice tone="warning">Bank account lookup isn’t available yet. Use PayPal or check back soon.</Notice>
        ) : (
          <div className="space-y-5">
            {bankError && <Notice tone="error">{bankError}</Notice>}
            <SelectField name="bankCode" label="Bank" required value={bankCode} onChange={(e) => setBankCode(e.target.value)} disabled={!banks}>
              <option value="">{banks ? 'Choose your bank' : 'Loading banks…'}</option>
              {banks?.map((b) => (
                <option key={`${b.code}-${b.name}`} value={b.code}>{b.name}</option>
              ))}
            </SelectField>
            <input type="hidden" name="bankName" value={bankName} />
            <TextField name="accountNumber" label="Account number" inputMode="numeric" pattern="\d{10}" maxLength={10} required hint="10 digits. We confirm the account name with your bank." autoComplete="off" />
          </div>
        ))}

      {method === 'paypal' && <TextField name="paypalEmail" type="email" label="PayPal email" required autoComplete="email" />}

      {method === 'crypto' && (
        <div className="space-y-5">
          <SelectField name="walletNetwork" label="Network" required defaultValue="USDT-TRC20">
            {['USDT-TRC20', 'USDT-ERC20', 'USDC-ERC20', 'BTC'].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </SelectField>
          <TextField name="walletAddress" label="Wallet address" required minLength={20} maxLength={120} autoComplete="off" hint="Double-check this — crypto transfers can’t be reversed." />
        </div>
      )}

      <FormResult state={state} />
      {!(method === 'bank' && !bankLookup) && <SubmitButton pendingText={method === 'bank' ? 'Checking with your bank…' : 'Saving…'}>{hasAccount ? 'Replace payout account' : 'Save payout account'}</SubmitButton>}
    </form>
  )
}

export function PayoutRequestForm({ available, minimum, blocked }: { available: number; minimum: number; blocked: string | null }) {
  const [state, action] = useActionState(requestPayoutAction, null)
  return (
    <form action={action} className="space-y-5">
      <p className="text-sm text-mute">
        Available now: <span className="text-paper tabular">{formatMoney(available)}</span> · Minimum {formatMoney(minimum)}
      </p>
      {blocked && <Notice tone="info">{blocked}</Notice>}
      <TextField name="amount" label="Amount (₦)" inputMode="decimal" required disabled={Boolean(blocked)} placeholder={String(Math.max(0, Math.floor(available / 100)))} autoComplete="off" />
      <FormResult state={state} />
      <SubmitButton disabled={Boolean(blocked)} pendingText="Requesting…">Request payout</SubmitButton>
    </form>
  )
}
