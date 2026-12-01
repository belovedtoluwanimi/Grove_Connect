import { SiteHeader } from '@/components/site/site-header'
import { SiteFooter } from '@/components/site/site-footer'
import { MotionProvider } from '@/components/motion/perf'
import { CursorGlow, ScrollProgress, SmoothScroll } from '@/components/motion/smooth-scroll'

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <MotionProvider>
      <SmoothScroll />
      <ScrollProgress />
      <CursorGlow />
      <SiteHeader />
      <main id="main" className="relative min-h-[60dvh]">
        {children}
      </main>
      <SiteFooter />
    </MotionProvider>
  )
}
