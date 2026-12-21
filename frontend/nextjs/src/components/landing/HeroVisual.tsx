/**
 * Illustration for the hero: an abstract picture of a smurfing case.
 * Left, money flows from five senders through one client and out again,
 * with one flagged route. Right, ten small transfers stay under the
 * reporting threshold while their running total climbs past it.
 * Drawn, not a screenshot, so it reads at any size.
 */

const SENDER_Y = [130, 215, 300, 385, 470] as const
const RECEIVER_Y = [150, 240, 320, 400, 480] as const
const SENDER_WIDTH = [10, 22, 12, 6, 14] as const
const RECEIVER_WIDTH = [8, 18, 4, 12, 20] as const
const FLAGGED_RECEIVER = 4
const CLIENT = { x: 400, y: 305 } as const

const BARS = [62, 88, 54, 96, 71, 83, 47, 92, 66, 79] as const // share of the threshold
const CHART = { left: 820, right: 1150, top: 250, bottom: 520 } as const
const THRESHOLD_Y = 330

function flowPath(fromX: number, fromY: number, toX: number, toY: number): string {
  const mid = (fromX + toX) / 2
  return `M ${fromX} ${fromY} C ${mid} ${fromY}, ${mid} ${toY}, ${toX} ${toY}`
}

export function HeroVisual() {
  const barSlot = (CHART.right - CHART.left) / BARS.length
  const chartHeight = CHART.bottom - THRESHOLD_Y
  const cumulative = BARS.map((_, index) => BARS.slice(0, index + 1).reduce((sum, share) => sum + share, 0))
  const maxTotal = cumulative[cumulative.length - 1]
  const cumulativePoints = cumulative
    .map((total, index) => {
      const x = CHART.left + barSlot * (index + 1)
      const y = CHART.bottom - (total / maxTotal) * (CHART.bottom - CHART.top + 20)
      return `${x},${y}`
    })
    .join(' ')

  return (
    <svg
      viewBox="0 0 1200 600"
      role="img"
      aria-label="Illustration: money from five senders flows through one client and straight out again, while ten transfers each stay under the reporting threshold"
      className="hero-visual block h-auto w-full"
    >
      <defs>
        <linearGradient id="hv-in" x1="0" x2="1">
          <stop offset="0" stopColor="#4CC9F0" stopOpacity="0.55" />
          <stop offset="1" stopColor="#635BFF" stopOpacity="0.75" />
        </linearGradient>
        <linearGradient id="hv-out" x1="0" x2="1">
          <stop offset="0" stopColor="#635BFF" stopOpacity="0.75" />
          <stop offset="1" stopColor="#9E7AFF" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id="hv-flag" x1="0" x2="1">
          <stop offset="0" stopColor="#635BFF" stopOpacity="0.8" />
          <stop offset="1" stopColor="#FB7185" stopOpacity="0.95" />
        </linearGradient>
        <radialGradient id="hv-glow">
          <stop offset="0" stopColor="#9E7AFF" stopOpacity="0.55" />
          <stop offset="1" stopColor="#9E7AFF" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect x="0.5" y="0.5" width="1199" height="599" rx="22" fill="#080A1C" stroke="rgb(255 255 255 / 0.12)" />

      <text x="48" y="64" className="hv-title">Smurfing: money split to stay unseen</text>
      <text x="48" y="92" className="hv-sub">Five senders pay one client, who passes it on to five receivers</text>

      {SENDER_Y.map((y, index) => (
        <g key={`in-${y}`}>
          <path d={flowPath(110, y, CLIENT.x - 30, CLIENT.y - 40 + index * 20)} stroke="url(#hv-in)" strokeWidth={SENDER_WIDTH[index]} fill="none" strokeLinecap="round" />
          <path d={flowPath(110, y, CLIENT.x - 30, CLIENT.y - 40 + index * 20)} className="hv-pulse" style={{ animationDelay: `${index * 0.35}s` }} />
          <circle cx="104" cy={y} r="9" fill="#C7D2FE" />
        </g>
      ))}

      {RECEIVER_Y.map((y, index) => {
        const isFlagged = index === FLAGGED_RECEIVER
        return (
          <g key={`out-${y}`}>
            <path
              d={flowPath(CLIENT.x + 30, CLIENT.y - 40 + index * 20, 690, y)}
              stroke={isFlagged ? 'url(#hv-flag)' : 'url(#hv-out)'}
              strokeWidth={RECEIVER_WIDTH[index]}
              fill="none"
              strokeLinecap="round"
            />
            <path
              d={flowPath(CLIENT.x + 30, CLIENT.y - 40 + index * 20, 690, y)}
              className={isFlagged ? 'hv-pulse hv-pulse-flag' : 'hv-pulse'}
              style={{ animationDelay: `${1.2 + index * 0.35}s` }}
            />
            <circle cx="696" cy={y} r={isFlagged ? 11 : 9} fill={isFlagged ? '#FB7185' : '#C7D2FE'} />
          </g>
        )
      })}

      <circle cx={CLIENT.x} cy={CLIENT.y} r="90" fill="url(#hv-glow)" />
      <rect x={CLIENT.x - 30} y={CLIENT.y - 70} width="60" height="140" rx="14" fill="#635BFF" />
      <text x={CLIENT.x} y={CLIENT.y + 108} textAnchor="middle" className="hv-label">Client</text>

      <line x1="772" y1="70" x2="772" y2="540" stroke="rgb(255 255 255 / 0.08)" />

      <text x={CHART.left} y="110" className="hv-big">
        <tspan x={CHART.left}>Always just under</tspan>
        <tspan x={CHART.left} dy="40">the limit</tspan>
      </text>
      <text x={CHART.left} y="186" className="hv-sub">
        <tspan x={CHART.left}>10 transfers in 7 days, each below</tspan>
        <tspan x={CHART.left} dy="22">CHF 10,000. Together far above.</tspan>
      </text>

      {BARS.map((share, index) => {
        const height = (share / 100) * chartHeight
        const x = CHART.left + barSlot * index + barSlot * 0.2
        return (
          <rect
            key={`bar-${index}`}
            x={x}
            y={CHART.bottom - height}
            width={barSlot * 0.6}
            height={height}
            rx="4"
            fill="#635BFF"
            fillOpacity="0.75"
          />
        )
      })}

      <line x1={CHART.left - 10} y1={THRESHOLD_Y} x2={CHART.right} y2={THRESHOLD_Y} stroke="#FBBF24" strokeWidth="2" strokeDasharray="6 6" />
      <text x={CHART.right} y={THRESHOLD_Y - 10} textAnchor="end" className="hv-amber">CHF 10,000</text>

      <polyline points={`${CHART.left},${CHART.bottom} ${cumulativePoints}`} fill="none" stroke="#FB7185" strokeWidth="3" strokeLinejoin="round" />
      <text x={CHART.right} y={CHART.top - 4} textAnchor="end" className="hv-rose">Running total</text>
      <line x1={CHART.left - 10} y1={CHART.bottom} x2={CHART.right} y2={CHART.bottom} stroke="rgb(255 255 255 / 0.15)" />
    </svg>
  )
}
