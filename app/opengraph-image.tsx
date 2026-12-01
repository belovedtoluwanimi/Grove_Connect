import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

export const alt = 'Grove Connect — practical online courses'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function OpengraphImage() {
  // The original Grove logo file, embedded as-is.
  const logo = `data:image/png;base64,${(await readFile(path.join(process.cwd(), 'public/grove-logo.png'))).toString('base64')}`
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#0a0b0a', color: '#f3f1ea', padding: 72 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <img src={logo} width={64} height={64} alt="" />
          <span style={{ fontSize: 40, fontWeight: 700, letterSpacing: -1 }}>Grove Connect</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: 96, fontWeight: 700, letterSpacing: -5, lineHeight: 1 }}>Learn skills that</span>
          <span style={{ fontSize: 96, fontWeight: 700, letterSpacing: -5, lineHeight: 1, color: '#3cc489' }}>pay off.</span>
        </div>
        <span style={{ fontSize: 28, color: '#a3a69f' }}>Practical courses · Free previews · Lifetime access · Certificates</span>
      </div>
    ),
    size,
  )
}
