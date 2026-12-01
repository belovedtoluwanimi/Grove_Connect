import { NextResponse, type NextRequest } from 'next/server'
import { env } from '@/lib/env'
import { safeEqual } from '@/lib/auth/crypto'
import { runDailyReminders } from '@/lib/services/reminders'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** Daily job (see vercel.json): abandoned-checkout, keep-going and renewal emails. */
export async function GET(request: NextRequest) {
  const secret = env.cronSecret
  const given = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? ''
  if (!secret || !safeEqual(given, secret)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const results = await runDailyReminders()
  return NextResponse.json({ ok: true, ...results })
}
