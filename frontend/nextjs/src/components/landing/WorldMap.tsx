import { WORLD_COUNTRIES, WORLD_VIEWBOX } from './worldPaths'

const BASE_FILL = 'rgb(199 210 254 / 0.16)'
const SHADE = '#9E7AFF'
const FLAG = '#FB7185'

const countryId = (index: number) => `wb-world-${index}`

/**
 * The country shapes, written into the page once. Every WorldMap reuses them
 * with <use>, so six small maps cost one copy of the outlines instead of six.
 * Render it once per page, before any WorldMap.
 */
export function WorldMapDefs() {
  return (
    <svg aria-hidden="true" focusable="false" width="0" height="0" className="absolute">
      <defs>
        {WORLD_COUNTRIES.map(([code, path], index) => (
          <path key={`${code}-${index}`} id={countryId(index)} d={path} />
        ))}
      </defs>
    </svg>
  )
}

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
      <g fill={BASE_FILL}>
        {WORLD_COUNTRIES.map(([code], index) => {
          const key = `${code}-${index}`
          const href = `#${countryId(index)}`
          if (flaggedSet.has(code)) {
            return (
              <use key={key} href={href} fill={FLAG} fillOpacity={0.55} stroke={FLAG} strokeWidth={1.2} strokeLinejoin="round" />
            )
          }
          const strength = shaded[code]
          if (strength !== undefined) {
            return <use key={key} href={href} fill={SHADE} fillOpacity={0.25 + strength * 0.65} />
          }
          return <use key={key} href={href} />
        })}
      </g>
    </svg>
  )
}
