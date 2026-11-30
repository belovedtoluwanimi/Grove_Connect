import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth/session'
import { isPaystackConfigured, listBanks } from '@/lib/services/paystack'

export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 })
  if (user.role !== 'tutor' && user.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  if (!isPaystackConfigured()) return NextResponse.json({ error: 'Bank lookup is not configured yet.' }, { status: 503 })
  try {
    const banks = await listBanks()
    return NextResponse.json({ banks }, { headers: { 'Cache-Control': 'private, max-age=3600' } })
  } catch {
    return NextResponse.json({ error: 'Could not load banks. Try again shortly.' }, { status: 502 })
  }
}
