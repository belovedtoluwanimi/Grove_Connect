import Link from 'next/link'
import { SITE } from '@/lib/site'
import { Wordmark } from './logo'

const COLUMNS = [
  { title: 'Learn', links: [['Grove Academy', '/courses'], ['Free lessons on Grove+', SITE.social.youtube], ['Certificates', '/dashboard']] },
  { title: 'Create', links: [['Teach on Grove', '/teach'], ['Tutor studio', '/studio'], ['Mentorship', '/mentorship']] },
  { title: 'Grove', links: [['About', '/about'], ['Community', '/community'], ['Careers', '/careers'], ['Contact', '/contact']] },
] as const

export function SiteFooter() {
  return (
    <footer className="border-t hairline bg-ink">
      <div className="container-page grid gap-12 py-16 md:grid-cols-12">
        <div className="md:col-span-5">
          <Wordmark />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-mute">
            A creator and technology learning community, rooted in {SITE.location.split(',').slice(0, 2).join(',')}. Built for Africa’s next generation of makers.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {Object.entries(SITE.social).map(([name, href]) => (
              <li key={name}>
                <a href={href} target="_blank" rel="noopener noreferrer" className="capitalize text-paper/70 hover:text-paper">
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
                    <a href={href} target="_blank" rel="noopener noreferrer" className="text-paper/80 hover:text-paper">{label}</a>
                  ) : (
                    <Link href={href} className="text-paper/80 hover:text-paper">{label}</Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t hairline">
        <div className="container-page flex flex-col gap-3 py-6 text-xs text-mute sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Grove Connect. Made in Kwara.</p>
          <div className="flex gap-5">
            <Link href="/terms" className="hover:text-paper">Terms</Link>
            <Link href="/privacy" className="hover:text-paper">Privacy</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
