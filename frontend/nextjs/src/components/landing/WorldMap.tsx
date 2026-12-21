import { WORLD_COUNTRIES, WORLD_VIEWBOX } from './worldPaths'

const BASE_FILL = 'rgb(199 210 254 / 0.16)'
const SHADE = '#9E7AFF'
const FLAG = '#FB7185'

interface WorldMapProps {
  x: number
  y: number
  width: number
  /** Country code to shade strength between 0 and 1, like the demo's counterparty map. */
  shaded?: Readonly<Record<string, number>>
  /** Country codes drawn and outlined in red, like high-risk jurisdictions in the demo. */
  flagged?: readonly string[]
}

/** The demo's world map, drawn small inside the landing page illustrations. */
export function WorldMap({ x, y, width, shaded = {}, flagged = [] }: WorldMapProps) {
  const height = (width * WORLD_VIEWBOX.height) / WORLD_VIEWBOX.width
  const flaggedSet = new Set(flagged)

  return (
    <svg x={x} y={y} width={width} height={height} viewBox={`0 0 ${WORLD_VIEWBOX.width} ${WORLD_VIEWBOX.height}`}>
      {WORLD_COUNTRIES.map(([code, path], index) => {
        const isFlagged = flaggedSet.has(code)
        const strength = shaded[code]
        const fill = isFlagged ? FLAG : strength !== undefined ? SHADE : BASE_FILL
        const fillOpacity = isFlagged ? 0.55 : strength !== undefined ? 0.25 + strength * 0.65 : 1
        return (
          <path
            key={`${code}-${index}`}
            d={path}
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={isFlagged ? FLAG : 'none'}
            strokeWidth={isFlagged ? 1.2 : 0}
            strokeLinejoin="round"
          />
        )
      })}
    </svg>
  )
}
