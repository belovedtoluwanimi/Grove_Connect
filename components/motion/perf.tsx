'use client'

import { useSyncExternalStore, type ReactNode } from 'react'
import { MotionConfig, useReducedMotion } from 'motion/react'

/**
 * Runs before paint and marks <html data-lite> only on genuinely weak devices: ≤2 GB RAM, a
 * dual-core CPU with ≤4 GB, Data Saver, or a 2G connection. (Most mid-range Android phones report
 * 4 GB — Chrome caps the value — so RAM alone must not switch effects off.) Lite mode drops the
 * continuous work (drifting colour fields, blur, autoplaying footage, smooth-scroll); one-off
 * entrance animations stay on everywhere. Reduced-motion users are handled separately.
 */
export const LITE_SCRIPT = `try{var n=navigator,c=n.connection||{},m=n.deviceMemory,h=n.hardwareConcurrency;if((m&&m<=2)||(h&&h<=2&&(!m||m<=4))||c.saveData||/(^|-)2g/.test(c.effectiveType||''))document.documentElement.dataset.lite='1'}catch(e){}`

const subscribe = () => () => {}
const readLite = () => document.documentElement.dataset.lite === '1'

/** True on low-power devices (see LITE_SCRIPT). Always false during server rendering. */
export function useLiteDevice() {
  return useSyncExternalStore(subscribe, readLite, () => false)
}

/** Reduced-motion preference OR a low-power device: skip continuous, scroll-linked and decorative motion. */
export function useLowMotion() {
  const reduce = useReducedMotion()
  const lite = useLiteDevice()
  return Boolean(reduce) || lite
}

/** Entrance animations are one-off and cheap, so they run everywhere unless the user asked for reduced motion. */
export function useNoEntrance() {
  return Boolean(useReducedMotion())
}

export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>
}
