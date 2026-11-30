import { NextResponse } from 'next/server'
import { isValidWebhookSignature } from '@/lib/services/paystack'
import { handlePaystackEvent } from '@/lib/services/orders'

/**
 * Paystack webhook. The signature is checked against the *raw* body before anything is parsed.
 * Point Paystack at: https://<your-domain>/api/webhooks/paystack
 */
export async function POST(request: Request) {
  const raw = await request.text()
  if (!isValidWebhookSignature(raw, request.headers.get('x-paystack-signature'))) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }
  let payload: unknown
  try {
    payload = JSON.parse(raw)
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }
  try {
    const outcome = await handlePaystackEvent(payload as Parameters<typeof handlePaystackEvent>[0])
    return NextResponse.json({ received: true, outcome })
  } catch (error) {
    console.error('Paystack webhook processing failed', error instanceof Error ? error.message : error)
    // Non-2xx makes Paystack retry later.
    return NextResponse.json({ error: 'Processing failed' }, { status: 500 })
  }
}
