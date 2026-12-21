/**
 * How WatchBear is wired, drawn as a graph. PostgreSQL sits in the middle:
 * the example data seeds it, the rule engine reads transactions from it and
 * writes alerts back, and FastAPI is the only way out to the frontend.
 * Small dots travel along the edges to show which way data moves.
 * Two layouts of the same graph: wide for desktop, tall for phones.
 */

type NodeId = 'csv' | 'rules' | 'db' | 'api' | 'web'

interface GraphNode {
  title: string
  tech: string
  /** What the node keeps, shown under it. */
  holds?: string
  accent?: boolean
}

interface GraphEdge {
  from: NodeId
  to: NodeId
  label: string
  /** Shift sideways, so two edges between the same nodes don't overlap. */
  offset?: number
  /** Draw arrowheads on both ends. */
  bothWays?: boolean
}

interface Layout {
  edges: readonly GraphEdge[]
  width: number
  height: number
  nodeWidth: number
  nodeHeight: number
  positions: Record<NodeId, { x: number; y: number }>
}

const NODES: Record<NodeId, GraphNode> = {
  csv: { title: 'Example data', tech: 'CSV files' },
  rules: { title: 'Rule engine', tech: 'Python microservice' },
  db: { title: 'Database', tech: 'PostgreSQL', holds: 'clients, transactions, alerts', accent: true },
  api: { title: 'Backend', tech: 'FastAPI' },
  web: { title: 'Frontend', tech: 'Next.js' },
}

const EDGES: readonly GraphEdge[] = [
  { from: 'csv', to: 'db', label: 'clients, transactions' },
  { from: 'db', to: 'rules', label: 'transactions', offset: -26 },
  { from: 'rules', to: 'db', label: 'alerts', offset: -26 },
  { from: 'db', to: 'api', label: 'SQL' },
  { from: 'api', to: 'web', label: 'JSON' },
]

/** Phones: one two-way edge for the rule engine, shorter labels. */
const EDGES_TALL: readonly GraphEdge[] = [
  { from: 'csv', to: 'db', label: 'seed data' },
  { from: 'db', to: 'rules', label: 'transactions / alerts', bothWays: true },
  { from: 'db', to: 'api', label: 'SQL' },
  { from: 'api', to: 'web', label: 'JSON' },
]

const WIDE: Layout = {
  edges: EDGES,
  width: 1220,
  height: 440,
  nodeWidth: 200,
  nodeHeight: 84,
  positions: {
    csv: { x: 120, y: 90 },
    rules: { x: 120, y: 350 },
    db: { x: 500, y: 220 },
    api: { x: 810, y: 220 },
    web: { x: 1100, y: 220 },
  },
}

const TALL: Layout = {
  edges: EDGES_TALL,
  width: 360,
  height: 760,
  nodeWidth: 168,
  nodeHeight: 78,
  positions: {
    csv: { x: 96, y: 60 },
    rules: { x: 264, y: 170 },
    db: { x: 180, y: 330 },
    api: { x: 180, y: 500 },
    web: { x: 180, y: 690 },
  },
}

interface Point {
  x: number
  y: number
}

const HOLDS_EXTRA_HEIGHT = 30

function heightOf(layout: Layout, id: NodeId): number {
  return layout.nodeHeight + (NODES[id].holds ? HOLDS_EXTRA_HEIGHT : 0)
}

function anchors(layout: Layout, edge: GraphEdge): [Point, Point, Point, Point] {
  const a = layout.positions[edge.from]
  const b = layout.positions[edge.to]
  const halfW = layout.nodeWidth / 2
  const dx = b.x - a.x
  const dy = b.y - a.y
  const isHorizontal = Math.abs(dx) > Math.abs(dy) * 1.2
  const shift = edge.offset ?? 0
  // A back edge (rules to db) sits on the other side of its pair.
  const side = edge.from === 'rules' ? -1 : 1

  if (isHorizontal) {
    const dir = Math.sign(dx)
    const start = { x: a.x + dir * halfW, y: a.y + shift * side }
    const end = { x: b.x - dir * halfW, y: b.y + shift * side }
    const bend = (end.x - start.x) / 2
    return [start, { x: start.x + bend, y: start.y }, { x: end.x - bend, y: end.y }, end]
  }
  const dir = Math.sign(dy)
  const start = { x: a.x + shift * side, y: a.y + (dir * heightOf(layout, edge.from)) / 2 }
  const end = { x: b.x + shift * side, y: b.y - (dir * heightOf(layout, edge.to)) / 2 }
  const bend = (end.y - start.y) / 2
  return [start, { x: start.x, y: start.y + bend }, { x: end.x, y: end.y - bend }, end]
}

function pathOf([p0, p1, p2, p3]: [Point, Point, Point, Point]): string {
  return `M ${p0.x} ${p0.y} C ${p1.x} ${p1.y}, ${p2.x} ${p2.y}, ${p3.x} ${p3.y}`
}

function midpoint([p0, p1, p2, p3]: [Point, Point, Point, Point]): Point {
  return { x: (p0.x + 3 * p1.x + 3 * p2.x + p3.x) / 8, y: (p0.y + 3 * p1.y + 3 * p2.y + p3.y) / 8 }
}

function Graph({ layout, idPrefix, className }: { layout: Layout; idPrefix: string; className: string }) {
  const { nodeWidth } = layout
  return (
    <svg
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      className={`arch-graph h-auto w-full ${className}`}
      role="img"
      aria-label="Example data seeds PostgreSQL. The rule engine reads transactions from PostgreSQL and writes alerts back. FastAPI is the only part that reads PostgreSQL, and the Next.js frontend gets JSON from FastAPI."
    >
      <defs>
        <marker id={`${idPrefix}-arrow`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 1 L 9 5 L 0 9" fill="none" stroke="rgb(199 210 254 / 0.6)" strokeWidth="1.5" />
        </marker>
      </defs>

      {layout.edges.map((edge, index) => {
        const points = anchors(layout, edge)
        const d = pathOf(points)
        const id = `${idPrefix}-edge-${index}`
        const label = midpoint(points)
        return (
          <g key={id}>
            <path id={id} d={d} fill="none" stroke="rgb(148 140 255 / 0.35)" strokeWidth="1.5" markerEnd={`url(#${idPrefix}-arrow)`} markerStart={edge.bothWays ? `url(#${idPrefix}-arrow)` : undefined} />
            <circle r="4" className="arch-dot">
              <animateMotion dur="3.2s" begin={`${index * 0.6}s`} repeatCount="indefinite">
                <mpath href={`#${id}`} />
              </animateMotion>
            </circle>
            <g className="arch-edge-label">
              <rect x={label.x - edge.label.length * 3.9 - 10} y={label.y - 13} width={edge.label.length * 7.8 + 20} height="26" rx="13" />
              <text x={label.x} y={label.y + 4.5} textAnchor="middle">
                {edge.label}
              </text>
            </g>
          </g>
        )
      })}

      {(Object.keys(NODES) as NodeId[]).map((id) => {
        const node = NODES[id]
        const { x, y } = layout.positions[id]
        const height = heightOf(layout, id)
        const titleY = node.holds ? y - 18 : y - 4
        return (
          <g key={id} className={node.accent ? 'arch-node arch-node-accent' : 'arch-node'}>
            <rect x={x - nodeWidth / 2} y={y - height / 2} width={nodeWidth} height={height} rx="16" />
            <text x={x} y={titleY} textAnchor="middle" className="arch-node-title">
              {node.title}
            </text>
            <text x={x} y={titleY + 24} textAnchor="middle" className="arch-node-tech">
              {node.tech}
            </text>
            {node.holds && (
              <text x={x} y={titleY + 50} textAnchor="middle" className="arch-node-holds">
                {node.holds}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

export function ArchitectureGraph() {
  return (
    <div className="row-card px-4 py-6 sm:px-8 sm:py-10">
      <Graph layout={WIDE} idPrefix="wide" className="hidden md:block" />
      <Graph layout={TALL} idPrefix="tall" className="mx-auto max-w-sm md:hidden" />
    </div>
  )
}
