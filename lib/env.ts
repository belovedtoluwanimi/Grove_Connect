/**
 * Server-side configuration. Read lazily so `next build` works without secrets, and so a missing
 * optional integration (email, AI, OAuth) disables that feature instead of crashing the app.
 * Never import this from a client component.
 */

function optional(name: string): string | undefined {
  const value = process.env[name]?.trim()
  return value ? value : undefined
}

function required(name: string): string {
  const value = optional(name)
  if (!value) throw new Error(`Missing required environment variable ${name}. See .env.example.`)
  return value
}

function integer(name: string, fallback: number, { min, max }: { min: number; max: number }): number {
  const raw = optional(name)
  if (raw === undefined) return fallback
  const value = Number(raw)
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}`)
  }
  return value
}

export const env = {
  get isProduction() {
    return process.env.NODE_ENV === 'production'
  },
  get databaseUrl() {
    return required('DATABASE_URL')
  },
  /** Canonical public origin, e.g. https://grove-connect.vercel.app (no trailing slash). */
  get appUrl() {
    const explicit = optional('NEXT_PUBLIC_APP_URL')
    if (explicit) return explicit.replace(/\/+$/, '')
    // Not set: on Vercel use the production domain it provides, so OAuth, Paystack and email links
    // never point at localhost on the live site.
    const vercel = optional('VERCEL_PROJECT_PRODUCTION_URL')
    if (vercel) return `https://${vercel.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`
    return this.isProduction ? 'https://grove-connect.vercel.app' : 'http://localhost:3000'
  },
  /** Grove's commission on course sales, in basis points. 2000 = 20% (tutors keep 80%). */
  get platformFeeBps() {
    return integer('PLATFORM_FEE_BPS', 2000, { min: 0, max: 10000 })
  },
  /** Smallest payout a tutor can request, in kobo. */
  get payoutMinimumAmount() {
    return integer('PAYOUT_MINIMUM_AMOUNT', 100_000, { min: 0, max: 1_000_000_000 })
  },
  /** Affiliate commission on a referred sale, in basis points of the sale. Paid from Grove's fee, capped at it. */
  get affiliateCommissionBps() {
    return integer('AFFILIATE_COMMISSION_BPS', 1000, { min: 0, max: 10000 })
  },
  /** Grove Plus prices, in kobo. Team pricing is per seat, per month. */
  get plusPrices() {
    return {
      monthly: integer('PLUS_MONTHLY_PRICE', 500_000, { min: 10_000, max: 1_000_000_000 }),
      annual: integer('PLUS_ANNUAL_PRICE', 4_800_000, { min: 10_000, max: 1_000_000_000 }),
      teamSeat: integer('PLUS_TEAM_SEAT_PRICE', 600_000, { min: 10_000, max: 1_000_000_000 }),
    }
  },
  /** Shared secret Vercel Cron sends as a Bearer token to /api/cron/* routes. */
  get cronSecret() {
    return optional('CRON_SECRET')
  },
  get paystackSecretKey() {
    return optional('PAYSTACK_SECRET_KEY')
  },
  get cloudinary() {
    const cloudName = optional('CLOUDINARY_CLOUD_NAME')
    const apiKey = optional('CLOUDINARY_API_KEY')
    const apiSecret = optional('CLOUDINARY_API_SECRET')
    return cloudName && apiKey && apiSecret ? { cloudName, apiKey, apiSecret } : undefined
  },
  /**
   * Outgoing email. Either SMTP (e.g. a Gmail account with an app password — no domain needed) or
   * Resend (needs a verified domain). SMTP wins when both are set.
   */
  get email():
    | { from: string; transport: { kind: 'smtp'; host: string; port: number; user: string; pass: string } }
    | { from: string; transport: { kind: 'resend'; apiKey: string } }
    | undefined {
    const smtpUser = optional('SMTP_USER')
    // Google shows app passwords in groups of four ("abcd efgh ijkl mnop"); spaces are not part of it.
    const smtpPass = optional('SMTP_PASSWORD')?.replace(/\s+/g, '')
    if (smtpUser && smtpPass) {
      return {
        from: optional('EMAIL_FROM') ?? `Grove Connect <${smtpUser}>`,
        transport: { kind: 'smtp', host: optional('SMTP_HOST') ?? 'smtp.gmail.com', port: integer('SMTP_PORT', 465, { min: 1, max: 65535 }), user: smtpUser, pass: smtpPass },
      }
    }
    const apiKey = optional('RESEND_API_KEY')
    const from = optional('EMAIL_FROM')
    return apiKey && from ? { from, transport: { kind: 'resend', apiKey } } : undefined
  },
  get contactInbox() {
    return optional('CONTACT_INBOX')
  },
  get openai() {
    const apiKey = optional('OPENAI_API_KEY')
    return apiKey ? { apiKey, model: optional('OPENAI_MODEL') ?? 'gpt-4o-mini' } : undefined
  },
  oauth(provider: 'google' | 'github') {
    const prefix = provider.toUpperCase()
    const clientId = optional(`${prefix}_CLIENT_ID`)
    const clientSecret = optional(`${prefix}_CLIENT_SECRET`)
    return clientId && clientSecret ? { clientId, clientSecret } : undefined
  },
}
