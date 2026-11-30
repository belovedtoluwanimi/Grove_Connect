import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentUser } from '@/lib/auth/session'
import { signUpload, UPLOAD_KINDS } from '@/lib/services/uploads'
import { ServiceError } from '@/lib/services/errors'
import { rateLimit } from '@/lib/rate-limit'
import { isSameOrigin } from '@/lib/http'

const bodySchema = z.object({ kind: z.enum(Object.keys(UPLOAD_KINDS) as [keyof typeof UPLOAD_KINDS]) })

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Sign in to upload files.' }, { status: 401 })
  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Unknown upload type.' }, { status: 400 })
  if (!(await rateLimit(`upload:${user.id}`, 120, 3600))) return NextResponse.json({ error: 'Upload limit reached. Try again later.' }, { status: 429 })
  try {
    return NextResponse.json(signUpload(user, parsed.data.kind), { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof ServiceError) return NextResponse.json({ error: error.message }, { status: error.code === 'forbidden' ? 403 : 503 })
    throw error
  }
}
