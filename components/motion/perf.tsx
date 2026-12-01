'use client'

import { useSyncExternalStore, type ReactNode } from 'react'
import { MotionConfig, useReducedMotion } from 'motion/react'

/**
 * Runs before paint and marks <html data-lite> on devices that can't keep heavy effects smooth:
 * ≤4 GB RAM, a dual-core CPU, Data Saver, or a slow connection. CSS and the motion hooks read it to
 * switch off continuous effects (drifting colour fields, animated gradients, autoplaying footage,
 * smooth-scroll) while keeping the layout and content identical.
 */
export const LITE_SCRIPT = `try{var n=navigator,c=n.connection||{},m=n.deviceMemory,h=n.hardwareConcurrency;if((m&&m<=4)||(h&&h<=2)||c.saveData||/(^|-)2g|3g/.test(c.effectiveType||'')||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.dataset.lite='1'}catch(e){}`

const subscribe = () => () => {}
const readLite = () => document.documentElement.dataset.lite === '1'

/** True on low-power devices (see LITE_SCRIPT). Always false during server rendering. */
export function useLiteDevice() {
  return useSyncExternalStore(subscribe, readLite, () => false)
}

/** Reduced-motion preference OR a low-power device: skip scroll-linked and decorative motion. */
export function useLowMotion() {
  const reduce = useReducedMotion()
  const lite = useLiteDevice()
  return Boolean(reduce) || lite
}

/** On low-power devices, motion animates opacity only (no transforms), which is far cheaper. */
export function MotionProvider({ children }: { children: ReactNode }) {
  const lite = useLiteDevice()
  return <MotionConfig reducedMotion={lite ? 'always' : 'user'}>{children}</MotionConfig>
}
