import type { JSX } from 'react'

import type { PainGlyphKind } from './painPoints'
import { WorldMap } from './WorldMap'

/**
 * Line drawings for the pain points. Each kind has a "problem" drawing (grey,
 * cluttered) and a "solution" drawing (WatchBear colours, ordered). The card
 * cross-fades between them and recolours the pixel field underneath.
 */

const INK = 'rgb(199 210 254 / 0.5)'
const FAINT = 'rgb(199 210 254 / 0.22)'
const INDIGO = '#635BFF'
const VIOLET = '#9E7AFF'
const ROSE = '#FB7185'
const AMBER = '#FBBF24'
const EMERALD = '#34D399'

function Lines({ x, y, widths }: { x: number; y: number; widths: number[] }) {
  return (
    <>
      {widths.map((width, index) => (
        <line key={index} x1={x} y1={y + index * 7} x2={x + width} y2={y + index * 7} stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
      ))}
    </>
  )
}

function Panel({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return <rect x={x} y={y} width={w} height={h} rx="5" fill="#0A0C1F" stroke={INK} strokeWidth="1.2" />
}

const PROBLEM: Record<PainGlyphKind, () => JSX.Element> = {
  text: () => (
    <>
      <Panel x={30} y={8} w={100} h={84} />
      <Lines x={40} y={20} widths={[70, 58, 76, 50, 66, 72, 44, 62, 70, 52]} />
    </>
  ),
  systems: () => (
    <>
      <Panel x={10} y={14} w={56} h={44} />
      <Lines x={18} y={26} widths={[30, 38, 24]} />
      <Panel x={96} y={6} w={54} h={40} />
      <Lines x={104} y={18} widths={[34, 26, 30]} />
      <Panel x={58} y={54} w={58} h={42} />
      <Lines x={66} y={66} widths={[28, 40, 22]} />
    </>
  ),
  pattern: () => (
    <>
      <Panel x={24} y={6} w={112} h={88} />
      {Array.from({ length: 10 }, (_, index) => (
        <g key={index}>
          <line x1={34} y1={16 + index * 7.6} x2={62} y2={16 + index * 7.6} stroke={FAINT} strokeWidth="1.6" strokeLinecap="round" />
          <line x1={74} y1={16 + index * 7.6} x2={124} y2={16 + index * 7.6} stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      ))}
    </>
  ),
  geography: () => (
    <>
      <Panel x={40} y={6} w={80} h={88} />
      {Array.from({ length: 10 }, (_, index) => (
        <g key={index}>
          <rect x={50} y={13 + index * 7.8} width="10" height="4" rx="1" fill={INK} />
          <line x1={68} y1={15 + index * 7.8} x2={108} y2={15 + index * 7.8} stroke={FAINT} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      ))}
    </>
  ),
  decisions: () => (
    <>
      <g transform="rotate(-8 46 40)">
        <Panel x={16} y={16} w={56} h={44} />
        <Lines x={24} y={28} widths={[36, 28, 40]} />
      </g>
      <g transform="rotate(6 112 56)">
        <Panel x={86} y={30} w={54} h={44} />
        <Lines x={94} y={42} widths={[30, 38, 22]} />
      </g>
      <path d="M 60 82 l 18 0 l -6 -5 m 6 5 l -6 5" stroke={FAINT} strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </>
  ),
}

const SOLUTION: Record<PainGlyphKind, () => JSX.Element> = {
  text: () => (
    <>
      <path d="M 22 30 C 60 30, 60 50, 80 50" stroke={EMERALD} strokeWidth="10" fill="none" strokeOpacity="0.55" />
      <path d="M 22 70 C 60 70, 60 54, 80 54" stroke={EMERALD} strokeWidth="6" fill="none" strokeOpacity="0.55" />
      <path d="M 80 50 C 104 50, 104 36, 138 36" stroke={ROSE} strokeWidth="11" fill="none" strokeOpacity="0.65" />
      <path d="M 80 54 C 104 54, 104 72, 138 72" stroke={ROSE} strokeWidth="4" fill="none" strokeOpacity="0.65" />
      <rect x={74} y={34} width="12" height="32" rx="3" fill={INDIGO} />
      <rect x={136} y={28} width="6" height="16" rx="2" fill="none" stroke={AMBER} strokeWidth="1.6" />
    </>
  ),
  systems: () => (
    <>
      <rect x={14} y={8} width={132} height={86} rx="7" fill="#0A0C1F" stroke={INDIGO} strokeOpacity="0.7" strokeWidth="1.3" />
      <rect x={24} y={18} width={112} height={16} rx="3" fill={INDIGO} fillOpacity="0.25" />
      <rect x={24} y={40} width={52} height={44} rx="3" fill={VIOLET} fillOpacity="0.18" />
      <polyline points="30,74 40,66 50,70 60,56 70,60" fill="none" stroke={VIOLET} strokeWidth="1.8" />
      <rect x={84} y={40} width={52} height={44} rx="3" fill={INDIGO} fillOpacity="0.12" />
      {[48, 56, 64, 72].map((y) => (
        <line key={y} x1={90} y1={y} x2={130} y2={y} stroke={INDIGO} strokeOpacity="0.6" strokeWidth="1.6" strokeLinecap="round" />
      ))}
    </>
  ),
  pattern: () => {
    const heights = [34, 46, 28, 50, 38, 44, 32, 48, 36, 42]
    return (
      <>
        <line x1="16" y1="30" x2="144" y2="30" stroke={AMBER} strokeWidth="1.5" strokeDasharray="4 4" />
        {heights.map((height, index) => (
          <rect key={index} x={20 + index * 12.4} y={90 - height} width="7" height={height} rx="1.5" fill={INDIGO} />
        ))}
        <polyline points="20,90 46,76 72,60 98,44 124,28 144,16" fill="none" stroke={ROSE} strokeWidth="2" />
      </>
    )
  },
  geography: () => (
    <WorldMap x={2} y={4} width={156} shaded={{ CH: 1, DE: 0.7, GB: 0.5, US: 0.6, AE: 0.45, SG: 0.35, FR: 0.4, TR: 0.25 }} flagged={['IR', 'KP']} />
  ),

  decisions: () => (
    <>
      <rect x={20} y={8} width={120} height={86} rx="7" fill="#0A0C1F" stroke={INDIGO} strokeOpacity="0.7" strokeWidth="1.3" />
      <rect x={30} y={18} width={44} height={12} rx="6" fill={AMBER} fillOpacity="0.25" stroke={AMBER} strokeOpacity="0.7" />
      <line x1={86} y1={24} x2={128} y2={24} stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
      {[42, 62].map((y) => (
        <g key={y}>
          <circle cx={36} cy={y + 6} r="5" fill={VIOLET} fillOpacity="0.6" />
          <rect x={46} y={y} width={84} height={14} rx="4" fill={INDIGO} fillOpacity="0.16" />
          <line x1={52} y1={y + 7} x2={112} y2={y + 7} stroke={INDIGO} strokeOpacity="0.7" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      ))}
    </>
  ),
}

export function PainGlyph({ kind, state }: { kind: PainGlyphKind; state: 'problem' | 'solution' }) {
  const Drawing = state === 'problem' ? PROBLEM[kind] : SOLUTION[kind]
  return (
    <svg viewBox="0 0 160 100" aria-hidden="true" className="h-auto w-full">
      <Drawing />
    </svg>
  )
}

const FIELD_COLUMNS = 22
const FIELD_ROWS = 7

/** Deterministic 0..1 noise per cell, so server and client render the same field. */
function cellNoise(index: number): number {
  const value = Math.sin(index * 12.9898) * 43758.5453
  return value - Math.floor(value)
}

/** A field of small squares under the drawing, denser towards the bottom. */
/** How a card's pixel field is shaped and in which direction it lights up. */
const FIELD_VARIANTS = [
  { shape: (c: number, r: number) => 0.25 + (r / FIELD_ROWS) * 0.7, origin: [0, 0.5] },
  { shape: (c: number, r: number) => 0.3 + 0.5 * Math.abs(Math.sin(c / 3.2)) * (r / FIELD_ROWS + 0.3), origin: [0.5, 1] },
  { shape: (c: number, r: number) => (c / FIELD_COLUMNS) * 0.55 + (r / FIELD_ROWS) * 0.45, origin: [1, 1] },
  { shape: (c: number, r: number) => 0.85 - Math.hypot(c / FIELD_COLUMNS - 0.5, (r / FIELD_ROWS - 0.6) * 0.6) * 1.4, origin: [0.5, 0.6] },
  { shape: (c: number, r: number) => 0.2 + ((c + r) % 5 === 0 ? 0.6 : 0.25) + (r / FIELD_ROWS) * 0.3, origin: [1, 0] },
] as const

const SWEEP_MS = 420

/** A field of small squares under each card's drawing; each card has its own shape and light-up direction. */
export function PixelField({ variant = 0 }: { variant?: number }) {
  const { shape, origin } = FIELD_VARIANTS[variant % FIELD_VARIANTS.length]
  const cells: Array<{ x: number; y: number; delay: number }> = []
  for (let row = 0; row < FIELD_ROWS; row += 1) {
    for (let column = 0; column < FIELD_COLUMNS; column += 1) {
      const index = row * FIELD_COLUMNS + column + variant * 211
      if (cellNoise(index) < shape(column, row)) {
        const distance = Math.hypot(column / FIELD_COLUMNS - origin[0], (row / FIELD_ROWS - origin[1]) * 0.5)
        const jitter = cellNoise(index + 999) * 60
        cells.push({ x: column * 7.4, y: row * 7.4, delay: Math.round(distance * SWEEP_MS + jitter) })
      }
    }
  }
  return (
    <svg viewBox={`0 0 ${FIELD_COLUMNS * 7.4} ${FIELD_ROWS * 7.4}`} aria-hidden="true" className="pain-field h-auto w-full">
      {cells.map((cell) => (
        <rect
          key={`${cell.x}-${cell.y}`}
          x={cell.x}
          y={cell.y}
          width="5.4"
          height="5.4"
          rx="0.8"
          style={{ transitionDelay: `${cell.delay}ms` }}
        />
      ))}
    </svg>
  )
}
