import { NextResponse, type NextRequest } from 'next/server'
import { isReferralCode, REFERRAL_COOKIE, REFERRAL_COOKIE_DAYS } from '@/lib/services/affiliates'

/**
 * Affiliate links: /r/CODE?to=/courses/some-course. Remembers the referrer for 30 days (last click
 * wins) and forwards to the page. Only same-site paths are allowed as destinations.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const to = request.nextUrl.searchParams.get('to') ?? '/courses'
  const dest = to.startsWith('/') && !to.startsWith('//') && !to.startsWith('/\\') ? to : '/courses'
  const res = NextResponse.redirect(new URL(dest, request.nextUrl.origin))
  if (isReferralCode(code)) {
    res.cookies.set(REFERRAL_COOKIE, code.toUpperCase(), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: REFERRAL_COOKIE_DAYS * 86400 })
  }
  return res
}
