'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'

const LOGO_VIDEO = 'https://res.cloudinary.com/dxozkyy38/video/upload/q_auto,w_1280,ac_none/v1767498981/Cinematic_Logo_Motion_Design_Generated_gro1fh.mp4'
const KEY = 'grove-intro-seen'
const MAX_MS = 3600

/**
 * First-visit intro: Grove's cinematic logo animation (the same clip the original site opened with),
 * then a colour curtain wipes away. Shown once per browser session; click or press any key to skip.
 * An inline script hides it before paint on repeat visits; CSS hides it after a few seconds without JS.
 */
export function Intro() {
  const [show, setShow] = useState(true)

  useEffect(() => {
    let seen = false
    try {
      seen = sessionStorage.getItem(KEY) === '1' || window.matchMedia('(prefers-reduced-motion: reduce)').matches
      sessionStorage.setItem(KEY, '1')
    } catch {}
    const done = () => setShow(false)
    // Returning visitors: the pre-paint script already hid it; just unmount on the next tick.
    const timer = setTimeout(done, seen ? 0 : MAX_MS)
    if (seen) return () => clearTimeout(timer)
    document.documentElement.style.overflow = 'hidden'
    window.addEventListener('keydown', done, { once: true })
    return () => {
      clearTimeout(timer)
      window.removeEventListener('keydown', done)
    }
  }, [])

  useEffect(() => {
    if (!show) document.documentElement.style.overflow = ''
  }, [show])

  return (
    <>
      <script
        // Runs before paint so returning visitors never see the intro flash.
        dangerouslySetInnerHTML={{ __html: `try{if(sessionStorage.getItem('${KEY}')==='1'||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.dataset.introSeen='1'}catch(e){}` }}
      />
      <AnimatePresence>
        {show && (
          <motion.div
            id="grove-intro"
            className="fixed inset-0 z-[200] flex cursor-pointer items-center justify-center bg-black [[data-intro-seen]_&]:hidden"
            onClick={() => setShow(false)}
            exit={{ clipPath: 'inset(0 0 100% 0)' }}
            initial={{ clipPath: 'inset(0 0 0% 0)' }}
            transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
            role="presentation"
          >
            <video src={LOGO_VIDEO} autoPlay muted playsInline preload="auto" onEnded={() => setShow(false)} className="h-full w-full object-contain" />
            <motion.div
              aria-hidden
              className="absolute inset-x-0 bottom-0 h-1 origin-left bg-[linear-gradient(90deg,var(--color-grove-400),var(--color-sun-400),var(--color-flame-400),var(--color-violet-400))]"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: MAX_MS / 1000, ease: 'linear' }}
            />
            <span className="eyebrow absolute bottom-6 right-6 text-[0.65rem] text-white/50">Click to skip</span>
          </motion.div>
        )}
      </AnimatePresence>
      <style>{`@keyframes grove-intro-out{to{opacity:0;visibility:hidden}} #grove-intro{animation:grove-intro-out .4s ease ${MAX_MS + 1500}ms forwards}`}</style>
    </>
  )
}
