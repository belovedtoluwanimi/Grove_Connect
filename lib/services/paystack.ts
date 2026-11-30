import { createHmac, timingSafeEqual } from 'node:crypto'
import { env } from '@/lib/env'
import { ServiceError } from './errors'

const BASE_URL = 'https://api.paystack.co'

function secretKey(): string {
  const key = env.paystackSecretKey
  if (!key) throw new ServiceError('Payments are not configured yet. Please try again later.', 'payments_unconfigured')
  return key
}

export function isPaystackConfigured() {
  return Boolean(env.paystackSecretKey)
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${secretKey()}`, 'Content-Type': 'application/json', ...init?.headers },
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  })
  const body = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null
  if (!res.ok || !body?.status) {
    throw new ServiceError(body?.message ? `Payment provider: ${body.message}` : 'The payment provider is unavailable. Please try again.', 'provider_error')
  }
  return body.data as T
}

export async function initializeTransaction(input: { email: string; amount: number; currency: string; reference: string; callbackUrl: string; metadata: Record<string, unknown> }) {
  return call<{ authorization_url: string; access_code: string; reference: string }>('/transaction/initialize', {
    method: 'POST',
    body: JSON.stringify({
      email: input.email,
      amount: input.amount,
      currency: input.currency,
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: input.metadata,
    }),
  })
}

export type PaystackTransaction = {
  id: number
  status: 'success' | 'failed' | 'abandoned' | 'reversed' | 'ongoing' | 'pending' | 'processing' | 'queued'
  reference: string
  amount: number
  currency: string
  paid_at?: string | null
  gateway_response?: string
}

export async function verifyTransaction(reference: string) {
  return call<PaystackTransaction>(`/transaction/verify/${encodeURIComponent(reference)}`)
}

/** Paystack signs the raw request body with HMAC-SHA512 using the secret key. */
export function isValidWebhookSignature(rawBody: string, signature: string | null): boolean {
  const key = env.paystackSecretKey
  if (!key || !signature) return false
  const expected = createHmac('sha512', key).update(rawBody).digest('hex')
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(signature, 'utf8')
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function listBanks(): Promise<{ name: string; code: string }[]> {
  const data = await call<{ name: string; code: string; active: boolean }[]>('/bank?country=nigeria&perPage=200')
  return data.filter((b) => b.active).map((b) => ({ name: b.name, code: b.code }))
}

export async function resolveBankAccount(accountNumber: string, bankCode: string) {
  const data = await call<{ account_name: string; account_number: string }>(
    `/bank/resolve?account_number=${encodeURIComponent(accountNumber)}&bank_code=${encodeURIComponent(bankCode)}`,
  )
  return { accountName: data.account_name, accountNumber: data.account_number }
}
