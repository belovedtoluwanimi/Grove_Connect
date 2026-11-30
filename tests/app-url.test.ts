import { afterEach, expect, it, vi } from 'vitest'
import { env } from '@/lib/env'
afterEach(() => vi.unstubAllEnvs())
it('explicit wins', () => { vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://x.com/'); expect(env.appUrl).toBe('https://x.com') })
it('vercel fallback', () => { vi.stubEnv('NEXT_PUBLIC_APP_URL', ''); vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'grove-connect.vercel.app'); expect(env.appUrl).toBe('https://grove-connect.vercel.app') })
it('prod fallback', () => { vi.stubEnv('NEXT_PUBLIC_APP_URL', ''); vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', ''); vi.stubEnv('NODE_ENV', 'production'); expect(env.appUrl).toBe('https://grove-connect.vercel.app') })
it('dev fallback', () => { vi.stubEnv('NEXT_PUBLIC_APP_URL', ''); vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', ''); vi.stubEnv('NODE_ENV', 'development'); expect(env.appUrl).toBe('http://localhost:3000') })
