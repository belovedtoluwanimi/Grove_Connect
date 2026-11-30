import type { ReactNode } from 'react'

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <article className="container-page max-w-3xl pb-24 pt-14 md:pt-20">
      <p className="eyebrow text-mute">Last updated {updated}</p>
      <h1 className="display mt-6 text-display-md">{title}</h1>
      <div className="prose-grove mt-12">{children}</div>
    </article>
  )
}
