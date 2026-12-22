import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { ImageResponse } from 'next/og'

export const alt = 'WatchBear: visualizing the invisible. Anti-money-laundering alerts as pictures.'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

/** Share card for links on LinkedIn, Slack, X and messengers, in the landing page palette. */
export default async function OpengraphImage() {
  const logo = await readFile(join(process.cwd(), 'public/images/logo.png'))
  const logoSrc = `data:image/png;base64,${logo.toString('base64')}`

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px 80px',
          background: 'radial-gradient(ellipse at 20% 0%, #2A2470 0%, #0C0E21 60%)',
          color: '#FFFFFF',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <img src={logoSrc} width={46} height={60} alt="" />
          <div style={{ fontSize: 40, fontWeight: 600, color: '#A5A0FF' }}>WatchBear</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ fontSize: 88, letterSpacing: -3, lineHeight: 1 }}>Visualizing the invisible.</div>
          <div style={{ fontSize: 34, color: 'rgba(255,255,255,0.75)', maxWidth: 900, lineHeight: 1.3 }}>
            Anti-money-laundering alerts as pictures, so a case can be judged at a glance.
          </div>
        </div>
        <div style={{ fontSize: 26, color: 'rgba(255,255,255,0.55)' }}>watchbear.ch</div>
      </div>
    ),
    size,
  )
}
