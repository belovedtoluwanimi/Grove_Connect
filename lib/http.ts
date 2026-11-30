/**
 * CSRF defence for JSON route handlers: browsers always send Origin on cross-site POSTs, so we
 * require it to match the host we were addressed as. (Server Actions get this check from Next.js.)
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return false
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host')
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}
