import type { Metadata } from 'next'
import { SITE } from '@/lib/site'
import { env } from '@/lib/env'
import { LegalPage } from '@/components/site/legal'

export const metadata: Metadata = { title: 'Terms of Service', alternates: { canonical: '/terms' } }

export default function TermsPage() {
  const fee = env.platformFeeBps / 100
  return (
    <LegalPage title="Terms of Service" updated="30 November 2026">
      <p>These terms govern your use of Grove Connect. By creating an account you agree to them. If you don’t agree, please don’t use the service.</p>
      <h2>Your account</h2>
      <p>Keep your sign-in details private and tell us if you think your account has been compromised. You’re responsible for activity on your account. You must be at least 13 years old, and have a parent or guardian’s permission if you’re under 18.</p>
      <h2>Courses and access</h2>
      <p>When you buy or enrol in a course you get a personal, non-transferable licence to watch it for as long as it is available on Grove. You may save video lessons in the app for offline viewing, but you may not copy, share, resell or publicly redistribute course content.</p>
      <h2>Payments and refunds</h2>
      <p>Prices are shown in naira and charged through Paystack. Access is granted once Paystack confirms the payment. If a course isn’t what was described, contact us within 14 days of purchase and we’ll review your request for a refund. Refunded purchases remove access to the course.</p>
      <h2>Teaching on Grove</h2>
      <ul>
        <li>You must own or have the rights to everything you upload, and courses must be your original work.</li>
        <li>Every course is reviewed before publication; we may decline or unpublish courses that are low quality, misleading, infringing or that break our community guidelines.</li>
        <li>Grove keeps a {fee}% platform fee on each sale; the remainder is credited to your tutor balance. Payouts require identity verification and a valid payout account, and are subject to the published minimum.</li>
        <li>You grant Grove a licence to host, stream, promote and display your course on the platform while it is published.</li>
      </ul>
      <h2>Acceptable use</h2>
      <p>Don’t use Grove to harass anyone, post unlawful or hateful content, attempt to access accounts or data that aren’t yours, interfere with the service, or misuse the AI tutor. We may suspend accounts that do.</p>
      <h2>Liability</h2>
      <p>Grove is provided “as is”. We work hard to keep it available and accurate but can’t guarantee it will always be error-free. To the extent the law allows, our liability is limited to the amount you paid us in the 12 months before the claim.</p>
      <h2>Changes</h2>
      <p>We may update these terms. If changes are significant we’ll let you know by email or in the app before they take effect.</p>
      <h2>Contact</h2>
      <p>Questions? Email <a href={`mailto:${SITE.email}`}>{SITE.email}</a>. These terms are governed by the laws of the Federal Republic of Nigeria.</p>
    </LegalPage>
  )
}
