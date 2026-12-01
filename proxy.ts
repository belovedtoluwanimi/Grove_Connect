import { NextResponse, type NextRequest } from 'next/server'

/**
 * Optimistic gate only: bounces signed-out visitors away from private areas before rendering.
 * Real authorisation happens server-side in every page, action and route handler.
 */
const PRIVATE = ['/dashboard', '/settings', '/notifications', '/studio', '/admin', '/learn', '/checkout', '/wishlist', '/teams', '/affiliate']

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  if (PRIVATE.some((p) => pathname === p || pathname.startsWith(`${p}/`)) && !request.cookies.has('gc_session')) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    url.search = `?next=${encodeURIComponent(pathname + search)}`
    return NextResponse.redirect(url)
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/dashboard/:path*', '/settings/:path*', '/notifications/:path*', '/studio/:path*', '/admin/:path*', '/learn/:path*', '/checkout/:path*', '/wishlist/:path*', '/teams/:path*', '/affiliate/:path*'],
}
