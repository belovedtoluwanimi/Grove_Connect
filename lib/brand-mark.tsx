/** Inline SVG of the Grove mark for next/og image generation. */
export function BrandMarkSvg({ size, color = '#3cc489' }: { size: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M24 5.5H11.5a6 6 0 0 0-6 6v9a6 6 0 0 0 6 6h9a6 6 0 0 0 6-6v-1.5" />
      <path d="M12 21v-9h7" />
      <path d="M16 16l5 5" />
    </svg>
  )
}
