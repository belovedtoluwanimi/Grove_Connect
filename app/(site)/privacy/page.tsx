import type { Metadata } from 'next'
import { SITE } from '@/lib/site'
import { LegalPage } from '@/components/site/legal'

export const metadata: Metadata = { title: 'Privacy Policy', alternates: { canonical: '/privacy' } }

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="30 November 2026">
      <p>This policy explains what personal data Grove Connect (“Grove”, “we”) collects when you use grove-connect.vercel.app and related services, why we use it, and the choices you have. We process personal data in line with the Nigeria Data Protection Act 2023.</p>
      <h2>What we collect</h2>
      <ul>
        <li><strong>Account details</strong> — name, email address, password (stored only as a one-way hash), and optional profile information such as photo, bio, links, nationality and phone number.</li>
        <li><strong>Learning activity</strong> — courses you enrol in, lessons you complete, reviews you write and certificates you earn.</li>
        <li><strong>Purchases</strong> — what you bought, amounts and payment status. Card and bank details are handled by Paystack; we never receive or store them.</li>
        <li><strong>Tutor information</strong> — courses you create and upload, payout account details, and the identity details you submit for verification before payouts.</li>
        <li><strong>Messages</strong> — what you send through our contact form or waitlists.</li>
        <li><strong>Technical data</strong> — IP address and browser information used to keep you signed in securely and to prevent abuse.</li>
      </ul>
      <h2>How we use it</h2>
      <ul>
        <li>To provide your account, courses, progress tracking and certificates.</li>
        <li>To process payments, pay tutors, and keep financial records we’re legally required to keep.</li>
        <li>To secure the service — sign-in codes, rate limiting and fraud prevention.</li>
        <li>To review courses before publication, and to answer your messages.</li>
        <li>If you use the AI tutor, your question and the lesson context are sent to our AI provider to generate an answer.</li>
      </ul>
      <h2>Who we share it with</h2>
      <p>We use trusted processors only for the purposes above: Paystack (payments), Cloudinary (file and video storage), Neon (database hosting), Vercel (hosting), Resend (email) and OpenAI (AI tutor, only when you use it). Your name and photo appear publicly next to reviews you post and on certificates you share. Tutors don’t receive students’ contact details. We don’t sell personal data.</p>
      <h2>How long we keep it</h2>
      <p>We keep account data while your account is open. Financial records are kept for as long as Nigerian law requires. Identity-verification details are kept only as long as needed to support payouts and meet legal obligations.</p>
      <h2>Your rights</h2>
      <p>You can access and download your data at any time from <a href="/settings?tab=data">Settings → Data</a>, correct it from your profile, and ask us to delete your account or object to processing by contacting <a href={`mailto:${SITE.email}`}>{SITE.email}</a>. We’ll respond within 30 days.</p>
      <h2>Cookies and storage</h2>
      <p>We use one essential cookie to keep you signed in, plus short-lived cookies during sign-in. Your cart, lesson notes and offline videos are stored in your browser on your device. We don’t use advertising cookies.</p>
      <h2>Contact</h2>
      <p>Grove Connect, {SITE.location}. Email <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.</p>
    </LegalPage>
  )
}
