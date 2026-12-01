import Link from 'next/link'
import { SITE } from '@/lib/site'
import { Wordmark } from './logo'

const cat = (c: string) => `/courses?category=${encodeURIComponent(c)}`

const COLUMNS = [
  { title: 'Browse', links: [['All courses', '/courses'], ['Free courses', '/courses?price=free'], ['Top rated', '/courses?sort=rating'], ['Grove Plus', '/plus'], ['Grove for teams', '/teams']] },
  { title: 'Categories', links: [['Development', cat('Development')], ['Design', cat('Design')], ['Video & Film', cat('Video & Film')], ['Marketing', cat('Marketing')], ['Business', cat('Business')]] },
  { title: 'More', links: [['My learning', '/dashboard'], ['Gift a course', '/courses'], ['Affiliate program', '/affiliate'], ['Teach on Grove', '/teach'], ['Help & support', '/contact']] },
] as const

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-ink">
      <div aria-hidden className="h-px bg-[linear-gradient(90deg,transparent,var(--color-grove-400),var(--color-sun-400),var(--color-flame-400),var(--color-violet-400),transparent)]" />
      <div aria-hidden className="pointer-events-none absolute -bottom-40 left-1/2 h-80 w-[90%] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(60,196,137,0.25),rgba(155,123,255,0.12)_50%,transparent_70%)] blur-2xl" />
      <div className="container-page relative grid gap-12 py-16 md:grid-cols-12">
        <div className="md:col-span-5">
          <Wordmark />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-mute">
            Practical online courses in development, design, video, marketing and business. Preview free, learn at your own pace, and earn a certificate you can share.
          </p>
          <ul className="mt-6 flex flex-wrap gap-2 text-sm">
            {Object.entries(SITE.social).map(([name, href], i) => (
              <li key={name}>
                <a href={href} target="_blank" rel="noopener noreferrer" className={`inline-block rounded-full border border-white/15 px-4 py-1.5 capitalize text-paper/80 transition-all duration-300 hover:-translate-y-0.5 hover:border-transparent hover:text-ink ${['hover:bg-flame-400', 'hover:bg-sky-400', 'hover:bg-sun-400', 'hover:bg-violet-400'][i % 4]}`}>
                  {name === 'twitter' ? 'X / Twitter' : name}
                </a>
              </li>
            ))}
          </ul>
        </div>
        {COLUMNS.map((col) => (
          <div key={col.title} className="md:col-span-2">
            <p className="eyebrow text-mute">{col.title}</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {col.links.map(([label, href]) => (
                <li key={label}>
                  {href.startsWith('http') ? (
                    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-block text-paper/75 transition-all hover:translate-x-1 hover:text-grove-300">{label}</a>
                  ) : (
                    <Link href={href} className="inline-block text-paper/75 transition-all hover:translate-x-1 hover:text-grove-300">{label}</Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div aria-hidden className="container-page relative select-none overflow-hidden">
        {/* SVG so the wordmark always spans exactly the container width, never clipped. */}
        <svg viewBox="0 0 1000 178" className="block h-auto w-full overflow-visible" role="presentation">
          <defs>
            <linearGradient id="footer-wordmark" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#3cc489" />
              <stop offset="45%" stopColor="#d8ff5c" />
              <stop offset="100%" stopColor="#ffbe2e" />
            </linearGradient>
          </defs>
          <text x="0" y="140" textLength="1000" lengthAdjust="spacingAndGlyphs" fill="url(#footer-wordmark)" className="display" style={{ fontSize: 176, letterSpacing: '-0.05em' }}>
            Grove Connect
          </text>
        </svg>
      </div>
      <div className="relative border-t hairline">
        <div className="container-page flex flex-col gap-3 py-6 text-xs text-mute sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {SITE.name}. All rights reserved.</p>
          <div className="flex gap-5">
            <Link href="/terms" className="hover:text-paper">Terms</Link>
            <Link href="/privacy" className="hover:text-paper">Privacy</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
