/** Small drawings, one per rule, that show the shape each rule looks for. */

export type RuleGlyphKind = 'large' | 'jurisdiction' | 'smurfing' | 'passthrough' | 'unusual'

import { WorldMap } from './WorldMap'

const INDIGO = '#635BFF'
const VIOLET = '#9E7AFF'
const ROSE = '#FB7185'
const AMBER = '#FBBF24'
const QUIET = 'rgb(199 210 254 / 0.35)'

function LargeValue() {
  const heights = [14, 20, 12, 18, 64, 16, 22]
  return (
    <>
      {heights.map((height, index) => (
        <rect key={index} x={10 + index * 15} y={80 - height} width="9" height={height} rx="2" fill={height > 50 ? ROSE : QUIET} />
      ))}
    </>
  )
}

/** Counterparty countries of a typical demo client, by share of volume. */
const COUNTERPARTIES = { CH: 1, DE: 0.7, GB: 0.55, FR: 0.4, IT: 0.35, AT: 0.3, NL: 0.3, US: 0.6, SG: 0.35, AE: 0.45, TR: 0.25 } as const

function Jurisdiction() {
  return <WorldMap x={2} y={16} width={116} shaded={COUNTERPARTIES} flagged={['IR', 'KP']} />
}

function Smurfing() {
  const heights = [20, 28, 16, 30, 22, 26, 18, 29, 21, 25]
  return (
    <>
      <line x1="6" y1="40" x2="114" y2="40" stroke={AMBER} strokeWidth="1.5" strokeDasharray="4 4" />
      {heights.map((height, index) => (
        <rect key={index} x={8 + index * 10.6} y={80 - height} width="6" height={height} rx="1.5" fill={INDIGO} />
      ))}
      <polyline points="8,80 30,64 52,50 74,34 96,20 114,10" fill="none" stroke={ROSE} strokeWidth="2" />
    </>
  )
}

function PassThrough() {
  return (
    <>
      <path d="M 6 30 C 40 30, 40 46, 60 46" stroke={VIOLET} strokeWidth="12" fill="none" strokeOpacity="0.7" />
      <path d="M 60 46 C 80 46, 80 62, 114 62" stroke={ROSE} strokeWidth="11" fill="none" strokeOpacity="0.8" />
      <rect x="54" y="28" width="12" height="36" rx="3" fill={INDIGO} />
    </>
  )
}

function Unusual() {
  return (
    <>
      <polyline points="6,22 22,19 38,21 54,18 70,20 84,17 98,4 114,8" fill="none" stroke={VIOLET} strokeWidth="2" strokeLinejoin="round" />
      <circle cx="98" cy="4" r="3" fill={ROSE} />
      <WorldMap x={2} y={30} width={116} shaded={{ ...COUNTERPARTIES, PA: 0.9, CY: 0.8, MT: 0.7, LU: 0.8 }} />
    </>
  )
}

const GLYPHS: Record<RuleGlyphKind, () => React.JSX.Element> = {
  large: LargeValue,
  jurisdiction: Jurisdiction,
  smurfing: Smurfing,
  passthrough: PassThrough,
  unusual: Unusual,
}

export function RuleGlyph({ kind, className = 'h-auto w-28' }: { kind: RuleGlyphKind; className?: string }) {
  const Glyph = GLYPHS[kind]
  return (
    <svg viewBox="0 0 120 90" aria-hidden="true" className={className}>
      <Glyph />
    </svg>
  )
}
