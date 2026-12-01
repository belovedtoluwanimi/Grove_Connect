import type { Metadata } from 'next'
import { SITE } from '@/lib/site'
import { env } from '@/lib/env'
import { LegalPage } from '@/components/site/legal'

export const metadata: Metadata = { title: 'Terms of Service', alternates: { canonical: '/terms' } }

export default function TermsPage() {
  const fee = env.platformFeeBps / 100
  return (
    <LegalPage title="Terms of Service" updated="1 December 2026">
      <p>These terms govern your use of Grove Connect. By creating an account you agree to them. If you don’t agree, please don’t use the service.</p>
      <h2>Your account</h2>
      <p>Keep your sign-in details private and tell us if you think your account has been compromised. You’re responsible for activity on your account. You must be at least 13 years old, and have a parent or guardian’s permission if you’re under 18.</p>
      <h2>Courses and access</h2>
      <p>When you buy or enrol in a course you get a personal, non-transferable licence to watch it for as long as it is available on Grove. You may save video lessons in the app for offline viewing, but you may not copy, share, resell or publicly redistribute course content.</p>
      <h2>Payments and refunds</h2>
      <p>Prices are shown in naira and charged through Paystack. Access is granted once Paystack confirms the payment. If a course isn’t what was described, contact us within 14 days of purchase and we’ll review your request for a refund. Refunded purchases remove access to the course.</p>
      <h2>Coupons and sales</h2>
      <p>Discount codes are issued by instructors (for their own courses) or by Grove (site-wide sales). Each code has its own discount, expiry and usage limit, can’t be exchanged for cash, and only one discount applies per course — the best one available.</p>
      <h2>Gifts</h2>
      <p>You can buy a course for someone else. We email them a link to redeem it; once redeemed, the course belongs to their account. Refunding a gift removes the recipient’s access.</p>
      <h2>Grove Plus and teams</h2>
      <p>Grove Plus gives access to every course its instructors have included in the plan, for the period you paid for (a month or a year; team plans are billed per seat, per month). Courses you take through Plus are available while your plan is active and the course stays in the plan; courses you buy outright are yours to keep. Plans don’t renew automatically — we’ll remind you before access ends. Team owners can invite people up to the number of seats paid for and can see their members’ course progress.</p>
      <h2>Affiliate programme</h2>
      <p>Signed-in members can share referral links. When someone who followed your link (within 30 days) buys a course or plan, you earn the commission shown on your affiliate page, paid out of Grove’s fee. Referring yourself doesn’t count, commission on refunded orders is reversed, and payouts follow the same identity-verification and minimum rules as tutor payouts.</p>
      <h2>Teaching on Grove</h2>
      <ul>
        <li>You must own or have the rights to everything you upload, and courses must be your original work.</li>
        <li>Every course is reviewed before publication; we may decline or unpublish courses that are low quality, misleading, infringing or that break our community guidelines.</li>
        <li>Grove keeps a {fee}% platform fee on each sale; the remainder is credited to your tutor balance. Payouts require identity verification and a valid payout account, and are subject to the published minimum.</li>
        <li>Coupons you create reduce the sale price; the fee and your share are calculated on the discounted price.</li>
        <li>If you include a course in Grove Plus, subscribers can take it while it stays in the plan. Each month, the instructor share of subscription revenue is divided between participating instructors in proportion to lessons completed by subscribers in their courses.</li>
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
