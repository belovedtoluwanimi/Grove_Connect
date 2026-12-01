import { NextResponse, type NextRequest } from 'next/server'
import { suggest } from '@/lib/services/courses'

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q') ?? ''
  try {
    const results = await suggest(q)
    return NextResponse.json({ results }, { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } })
  } catch (error) {
    console.error('Search suggestions failed', error instanceof Error ? error.message : error)
    return NextResponse.json({ results: [] })
  }
}
