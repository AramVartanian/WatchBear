"use client";

import { useId, useMemo, useState } from "react";
import {
  sankey,
  sankeyJustify,
  sankeyLinkHorizontal,
  SankeyNode,
  SankeyLink,
} from "d3-sankey";
import ChartSkeleton from "./ChartSkeleton";
import { useElementWidth } from "./useElementWidth";

const PANEL = "#0A0C1F";
const FG = "#EDF0FF";
const MUTED = "#8E96BD";
const INDIGO = "#635BFF";
const VIOLET = "#9E7AFF";
const ROSE = "#FB7185";
const EMERALD = "#34D399";
const AMBER = "#FBBF24";

const NODE_WIDTH = 12;
const MIN_RENDER_WIDTH = 200;
const PAD_Y = 20;
const MIN_HEIGHT = 340;
const MAX_HEIGHT = 760;
const ROW_HEIGHT = 42;
const LABEL_LINE = 15;

export type SankeyNodeDate = {
  name: string;
  category: string;
};

export type SankeyLinkDate = {
  source: string;
  target: string;
  value: number;
  isTriggering?: boolean;
};

export type Data = {
  nodes: SankeyNodeDate[];
  links: SankeyLinkDate[];
};

type SankeyProps = {
  /** Preferred width; the diagram actually fills its container. */
  width: number;
  /** Preferred maximum height; the diagram sizes itself to its node count. */
  height: number;
  data: Data;
  /** Link keys (source|target) for the link that triggered the alert */
  triggeringLinkKeys?: Set<string>;
  onLinkClick?: (
    sourceName: string,
    targetName: string,
    sourceCategory: string,
    targetCategory: string,
    value: number
  ) => void;
  /** Node names to emphasise (linked hover from other charts); others are dimmed */
  activeNodeNames?: ReadonlySet<string> | null;
  /** Fired with the counterparty node name when a counterparty node or its link is hovered */
  onHoverCounterparty?: (nodeName: string | null) => void;
};

type SNode = SankeyNode<SankeyNodeDate, SankeyLinkDate>;
type SLink = SankeyLink<SankeyNodeDate, SankeyLinkDate>;

type Active = { kind: "link"; index: number } | { kind: "node"; index: number };

const isSummaryName = (name: string) =>
  name.includes("Total Received") || name.includes("Total Sent");

const isHubNode = (n: SNode) =>
  n.category === "client" ||
  n.category === "summary_sent" ||
  n.category === "summary_received" ||
  n.name.includes("Client #") ||
  isSummaryName(n.name);

function nodeColor(category: string): string {
  switch (category) {
    case "client":
      return INDIGO;
    case "summary_received":
    case "counterparty_incoming":
      return EMERALD;
    case "summary_sent":
    case "counterparty_outgoing":
      return ROSE;
    default:
      return VIOLET;
  }
}

function formatAmount(value: number, compact = false): string {
  if (compact && value >= 1000) {
    return `CHF ${(value / 1000).toLocaleString("en-CH", {
      maximumFractionDigits: 1,
    })}k`;
  }
  return `CHF ${value.toLocaleString("en-CH", { maximumFractionDigits: 0 })}`;
}

function truncate(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

/** Splits "Total Sent: CHF 1,234.00" into title and amount; leaf nodes use their value. */
function labelParts(node: SNode, compact = false): { title: string; amount: string } {
  const colon = node.name.indexOf(": CHF");
  const title = colon > -1 ? node.name.slice(0, colon) : node.name;
  return { title, amount: formatAmount(node.value ?? 0, compact) };
}

const LABEL_GAP = 30;

/** Keeps labels in the same column from overlapping by nudging them apart vertically. */
function spreadLabels(nodes: SNode[], height: number): Map<number, number> {
  const result = new Map<number, number>();
  const columns = new Map<number, { index: number; y: number }[]>();
  nodes.forEach((n, index) => {
    const y = ((n.y0 ?? 0) + (n.y1 ?? 0)) / 2;
    const col = n.depth ?? 0;
    columns.set(col, [...(columns.get(col) ?? []), { index, y }]);
  });
  columns.forEach((items) => {
    const sorted = [...items].sort((a, b) => a.y - b.y);
    const placed = sorted.map((it) => it.y);
    for (let i = 1; i < placed.length; i++) {
      placed[i] = Math.max(placed[i], placed[i - 1] + LABEL_GAP);
    }
    const overflow = placed.length
      ? placed[placed.length - 1] - (height - PAD_Y)
      : 0;
    if (overflow > 0) {
      for (let i = placed.length - 1; i >= 0; i--) {
        placed[i] -= overflow;
        if (i > 0) placed[i - 1] = Math.min(placed[i - 1], placed[i] - LABEL_GAP);
      }
    }
    sorted.forEach((it, i) => result.set(it.index, placed[i]));
  });
  return result;
}

function maxColumnSize(data: Data): number {
  const counts: Record<string, number> = {};
  data.nodes.forEach((n) => {
    counts[n.category] = (counts[n.category] ?? 0) + 1;
  });
  return Math.max(1, ...Object.values(counts));
}

export const Sankey = ({
  width: preferredWidth,
  height: preferredHeight,
  data,
  onLinkClick,
  triggeringLinkKeys,
  activeNodeNames = null,
  onHoverCounterparty,
}: SankeyProps) => {
  const [wrapRef, measuredWidth] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<Active | null>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const gradientPrefix = useId().replace(/:/g, "");

  const height = Math.round(
    Math.min(
      Math.max(MIN_HEIGHT, (maxColumnSize(data) + 1) * ROW_HEIGHT + 80),
      Math.max(MAX_HEIGHT, preferredHeight)
    )
  );
  const width = measuredWidth;
  const isNarrow = width > 0 && width < 560;
  const labelRoom = isNarrow
    ? Math.max(78, Math.round(width * 0.24))
    : Math.min(190, Math.max(120, Math.round(width * 0.17)));
  const maxChars = Math.floor((labelRoom - 14) / 7.2);

  const graph = useMemo(() => {
    if (width < MIN_RENDER_WIDTH) return null;
    const generator = sankey<SankeyNodeDate, SankeyLinkDate>()
      .nodeWidth(NODE_WIDTH)
      .nodePadding(isNarrow ? 12 : 16)
      .extent([
        [labelRoom, PAD_Y],
        [width - labelRoom, height - PAD_Y - 14],
      ])
      .nodeId((node) => node.name)
      .nodeAlign(sankeyJustify);
    // d3-sankey mutates its input, so hand it a copy
    return generator({
      nodes: data.nodes.map((n) => ({ ...n })),
      links: data.links.map((l) => ({ ...l })),
    });
  }, [data, width, height, labelRoom, isNarrow]);

  if (!graph) {
    return (
      <div ref={wrapRef} className="w-full" style={{ minHeight: height }}>
        <ChartSkeleton height={height} label="Loading cash flow" />
      </div>
    );
  }

  const { nodes, links } = graph;
  const maxDepth = Math.max(...nodes.map((n) => n.depth ?? 0));

  const linkMeta = links.map((link: SLink, i) => {
    const source = link.source as SNode;
    const target = link.target as SNode;
    const key = `${source.name}|${target.name}`;
    const isTriggering = Boolean(link.isTriggering) || Boolean(triggeringLinkKeys?.has(key));
    const isIncoming =
      source.category.includes("counterparty") && target.category === "client";
    const isOutgoing =
      target.category.includes("counterparty") &&
      (source.category === "summary_sent" || source.category === "client");
    const isHubBand = isHubNode(source) && isHubNode(target);
    const isClickable = Boolean(onLinkClick) && !isSummaryName(target.name) && !isHubBand;
    const from = isIncoming ? EMERALD : isHubBand ? INDIGO : ROSE;
    const to = isIncoming ? INDIGO : isOutgoing ? ROSE : nodeColor(target.category);
    return { i, link, source, target, key, isTriggering, from, to, isHubBand, isClickable };
  });

  const isCounterparty = (n: SNode) => n.category.includes("counterparty");
  const externalActive = active === null && activeNodeNames !== null;
  const litLinks = new Set<number>();
  if (externalActive) {
    linkMeta.forEach((m) => {
      if (activeNodeNames.has(m.source.name) || activeNodeNames.has(m.target.name)) {
        litLinks.add(m.i);
      }
    });
  }
  if (active?.kind === "link") litLinks.add(active.index);
  if (active?.kind === "node") {
    const hovered = nodes[active.index];
    linkMeta.forEach((m) => {
      if (m.source === hovered || m.target === hovered) litLinks.add(m.i);
    });
  }
  const litNodes = new Set<number>();
  litLinks.forEach((i) => {
    litNodes.add(linkMeta[i].source.index ?? -1);
    litNodes.add(linkMeta[i].target.index ?? -1);
  });
  if (active?.kind === "node") litNodes.add(active.index);
  const hasActive = active !== null || externalActive;

  const hoveredLink = active?.kind === "link" ? linkMeta[active.index] : null;
  const hoveredNode = active?.kind === "node" ? nodes[active.index] : null;
  const tooltipTitle = hoveredLink
    ? `${labelParts(hoveredLink.source).title} → ${labelParts(hoveredLink.target).title}`
    : hoveredNode
      ? labelParts(hoveredNode).title
      : "";
  const tooltipAmount = hoveredLink
    ? formatAmount(hoveredLink.link.value)
    : hoveredNode
      ? formatAmount(hoveredNode.value ?? 0)
      : "";

  const trackPointer = (e: React.MouseEvent<SVGElement>) => {
    const box = wrapRef.current?.getBoundingClientRect();
    if (!box) return;
    setPointer({ x: e.clientX - box.left, y: e.clientY - box.top });
  };

  const labelY = spreadLabels(nodes, height);
  const linkGenerator = sankeyLinkHorizontal<SankeyNodeDate, SankeyLinkDate>();

  return (
    <div
      ref={wrapRef}
      className="relative w-full overflow-hidden rounded-xl border border-white/[0.08]"
      style={{ background: PANEL, height }}
      data-preferred-width={preferredWidth}
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Cash flow diagram"
        style={{ display: "block", fontFamily: "inherit" }}
        onMouseLeave={() => {
          setActive(null);
          setPointer(null);
          onHoverCounterparty?.(null);
        }}
      >
        <defs>
          {linkMeta.map((m) => (
            <linearGradient
              key={m.i}
              id={`${gradientPrefix}-g${m.i}`}
              gradientUnits="userSpaceOnUse"
              x1={m.source.x1 ?? 0}
              x2={m.target.x0 ?? 0}
            >
              <stop offset="0%" stopColor={m.from} />
              <stop offset="100%" stopColor={m.to} />
            </linearGradient>
          ))}
        </defs>

        <g fill="none">
          {linkMeta.map((m) => {
            const lit = litLinks.has(m.i);
            const base = m.isTriggering ? 0.5 : 0.22;
            const opacity = hasActive ? (lit ? 0.62 : 0.06) : base;
            return (
              <path
                key={m.i}
                d={linkGenerator(m.link) ?? ""}
                stroke={`url(#${gradientPrefix}-g${m.i})`}
                strokeWidth={Math.max(1, m.link.width ?? 1)}
                strokeOpacity={opacity}
                style={{
                  cursor: m.isClickable ? "pointer" : "default",
                  transition: "stroke-opacity 160ms ease",
                }}
                onMouseEnter={() => {
                  setActive({ kind: "link", index: m.i });
                  const cp = isCounterparty(m.source) ? m.source : isCounterparty(m.target) ? m.target : null;
                  onHoverCounterparty?.(cp ? cp.name : null);
                }}
                onMouseMove={trackPointer}
                onClick={(e) => {
                  e.stopPropagation();
                  if (m.isClickable && onLinkClick) {
                    onLinkClick(
                      m.source.name,
                      m.target.name,
                      m.source.category,
                      m.target.category,
                      m.link.value
                    );
                  }
                }}
              />
            );
          })}
        </g>

        <g>
          {nodes.map((node: SNode, i) => {
            const x0 = node.x0 ?? 0;
            const y0 = node.y0 ?? 0;
            const y1 = node.y1 ?? y0;
            const triggers = linkMeta.some(
              (m) =>
                m.isTriggering && (m.source === node || m.target === node) && !isHubNode(node)
            );
            const dim = hasActive && !litNodes.has(i);
            return (
              <rect
                key={i}
                x={x0}
                y={y0}
                width={NODE_WIDTH}
                height={Math.max(2, y1 - y0)}
                rx={4}
                fill={nodeColor(node.category)}
                fillOpacity={dim ? 0.3 : 1}
                stroke={triggers ? AMBER : "none"}
                strokeWidth={triggers ? 2 : 0}
                style={{ transition: "fill-opacity 160ms ease" }}
                onMouseEnter={() => {
                  setActive({ kind: "node", index: i });
                  onHoverCounterparty?.(isCounterparty(node) ? node.name : null);
                }}
                onMouseMove={trackPointer}
              />
            );
          })}
        </g>

        <g style={{ pointerEvents: "none" }}>
          {nodes.map((node: SNode, i) => {
            const x0 = node.x0 ?? 0;
            const y0 = node.y0 ?? 0;
            const y1 = node.y1 ?? y0;
            const depth = node.depth ?? 0;
            const onLeft = depth === 0;
            const onRight = depth === maxDepth && depth !== 0;
            const { title, amount } = labelParts(node, isNarrow);
            if (isNarrow && !onLeft && !onRight) return null;
            const cy = labelY.get(i) ?? (y0 + y1) / 2;
            const dim = hasActive && !litNodes.has(i);

            let x: number;
            let anchor: "start" | "end";
            if (onLeft) {
              x = x0 - 9;
              anchor = "end";
            } else if (onRight) {
              x = x0 + NODE_WIDTH + 9;
              anchor = "start";
            } else {
              x = x0 + NODE_WIDTH + 9;
              anchor = "start";
            }
            return (
              <g key={i} opacity={dim ? 0.35 : 1} style={{ transition: "opacity 160ms ease" }}>
                <text
                  x={x}
                  y={cy - LABEL_LINE / 2 + 4}
                  textAnchor={anchor}
                  fontSize={12.5}
                  fontWeight={600}
                  fill={FG}
                  stroke={PANEL}
                  strokeWidth={3}
                  paintOrder="stroke"
                >
                  {truncate(title, onLeft || onRight ? maxChars : 22)}
                </text>
                <text
                  x={x}
                  y={cy + LABEL_LINE / 2 + 3}
                  textAnchor={anchor}
                  fontSize={11.5}
                  fill={MUTED}
                  stroke={PANEL}
                  strokeWidth={3}
                  paintOrder="stroke"
                >
                  {truncate(amount, maxChars + 2)}
                </text>
              </g>
            );
          })}
        </g>
      </svg>

      {active && pointer && (
        <div
          className="pointer-events-none absolute z-10 max-w-[260px] rounded-lg border px-3 py-2 text-xs shadow-[0_8px_30px_rgba(0,0,0,0.5)]"
          style={{
            left: Math.min(Math.max(8, pointer.x + 14), Math.max(8, width - 200)),
            top: Math.max(8, pointer.y - 52),
            background: PANEL,
            borderColor: "rgba(148,140,255,0.22)",
            color: FG,
          }}
        >
          <div className="font-medium leading-snug">{tooltipTitle}</div>
          <div className="mt-0.5 tabular-nums" style={{ color: "#C7D2FE" }}>
            {tooltipAmount}
          </div>
          {hoveredLink?.isTriggering && (
            <div className="mt-0.5" style={{ color: AMBER }}>
              Triggered the alert
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Sankey;
