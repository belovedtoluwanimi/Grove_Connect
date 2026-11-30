import Link from 'next/link'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

const base =
  'inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50 select-none'

const variants = {
  primary: 'bg-grove-500 text-ink hover:bg-grove-400',
  solid: 'bg-paper text-ink hover:bg-paper-2',
  dark: 'bg-ink text-paper hover:bg-coal-3',
  outline: 'border border-current/25 hover:border-current/60 hover:bg-current/5',
  ghost: 'hover:bg-current/8',
  danger: 'bg-danger-500 text-white hover:bg-danger-400',
  link: 'underline underline-offset-4 decoration-current/40 hover:decoration-current px-0! h-auto!',
} as const

const sizes = {
  sm: 'h-9 px-3.5 text-sm',
  md: 'h-11 px-5 text-[0.95rem]',
  lg: 'h-13 px-7 text-base',
  icon: 'h-10 w-10',
} as const

export type ButtonVariant = keyof typeof variants
export type ButtonSize = keyof typeof sizes

export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', className?: string) {
  return cn(base, variants[variant], sizes[size], className)
}

export function Button({ variant, size, className, type = 'button', ...props }: ComponentProps<'button'> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />
}

export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />
}
