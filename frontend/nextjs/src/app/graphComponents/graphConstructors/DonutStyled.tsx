"use client";

import { useState } from "react";
import { PieChart } from "@mui/x-charts/PieChart";
import ChartSkeleton from "./ChartSkeleton";
import { useElementWidth } from "./useElementWidth";

// Define the type for a single piece of pie data
export type PieSlice = {
  id: number;
  value: number;
  label: string;
  color?: string;
};

export type PieDataProps = {
  data: PieSlice[]; // Array of slices
  width?: number;
  height?: number;
  onItemClick?: (itemId: string | number, value: number) => void;
  /** Slice labels to emphasise (linked hover from other charts); others are dimmed */
  activeLabels?: ReadonlySet<string> | null;
  /** Fired when a slice or legend row is hovered or focused */
  onHoverLabel?: (label: string | null) => void;
  /** Formats slice values in the legend; defaults to a plain number */
  formatValue?: (value: number) => string;
};

// WatchBear categorical palette, used as fallback when a slice has no explicit color.
const WB_SLICE_COLORS = [
  "#635BFF", // indigo
  "#FBBF24", // amber
  "#FB7185", // rose
  "#4CC9F0", // cyan
  "#34D399", // emerald
  "#9E7AFF", // violet
  "#C7D2FE", // ice
];

// Stable series id so the controlled-highlight prop can target this ring.
const COUNTERPARTY_SERIES_ID = "counterparty";

// Pop distances. Cursor hover pops bigger; legend hover is deliberately
// moderate so the ring stays readable while a row is scanned.
const CURSOR_POP = 12;
const MAX_DIAMETER = 320;
const ROW_LAYOUT_MIN_WIDTH = 540;
const DIM_OPACITY = 0.3;
const OUTGOING = "#FB7185";
const INCOMING = "#34D399";

/** Direction is shown by colour (see the key), so drop the "(incoming)" suffix from labels. */
function displayLabel(label: string): string {
  const stripped = label.replace(/\s*\((incoming|outgoing)\)$/, "");
  return stripped === "" ? label : stripped;
}
const LEGEND_POP = 8;

export default function DonutStyled({
  data,
  width = 200,
  height = 200,
  onItemClick,
  activeLabels = null,
  onHoverLabel,
  formatValue = (v) => v.toLocaleString("en-CH", { maximumFractionDigits: 0 }),
}: PieDataProps) {
  // Preserve explicit slice.color (direction/triggering semantics);
  // fall back to the WB categorical palette when none is set.
  const styledData = data.map((slice, index) => ({
    ...slice,
    color: slice.color ?? WB_SLICE_COLORS[index % WB_SLICE_COLORS.length],
  }));

  const [wrapRef, wrapWidth] = useElementWidth<HTMLDivElement>();
  const isRow = wrapWidth >= ROW_LAYOUT_MIN_WIDTH;
  const available = isRow ? Math.min(width, wrapWidth * 0.42) : wrapWidth;
  const pieSize = Math.max(
    160,
    Math.floor(Math.min(available, height, MAX_DIAMETER))
  );

  // Controlled highlight for LEGEND hover. In MUI x-charts v8 the controlled
  // `highlightedItem` counts as highlighted, so it applies the per-series
  // `highlighted.additionalRadius`, the matching slice pops out. We keep the
  // hovered index in state so we can drive a moderate pop and a bottom tooltip
  // (the built-in tooltip only follows the cursor over the ring itself).
  const [legendHovered, setLegendHovered] = useState<number | null>(null);

  const additionalRadius = legendHovered !== null ? LEGEND_POP : CURSOR_POP;

  const highlightedItem =
    legendHovered !== null
      ? { seriesId: COUNTERPARTY_SERIES_ID, dataIndex: legendHovered }
      : null;

  const activeSlice = legendHovered !== null ? styledData[legendHovered] : null;
  const total = styledData.reduce((sum, slice) => sum + slice.value, 0) || 1;
  const isDimmed = (label: string) =>
    activeLabels !== null && !activeLabels.has(label);
  const dimSx = Object.fromEntries(
    styledData.map((slice, index) => [
      `& .MuiPieArc-series-${COUNTERPARTY_SERIES_ID}.MuiPieArc-data-index-${index}`,
      {
        opacity: isDimmed(slice.label) ? DIM_OPACITY : 1,
        transition: "opacity 150ms ease-out",
      },
    ])
  );

  if (wrapWidth <= 0) {
    return (
      <div ref={wrapRef} className="w-full">
        <ChartSkeleton height={pieSize} label="Loading chart" />
      </div>
    );
  }

  return (
    <div
      ref={wrapRef}
      className={`flex w-full gap-6 ${isRow ? "flex-row items-center" : "flex-col items-center"}`}
    >
      <div className="relative shrink-0" style={{ width: pieSize, height: pieSize }}>
        <PieChart
          series={[
            {
              id: COUNTERPARTY_SERIES_ID,
              data: styledData,
              innerRadius: pieSize * 0.26,
              // Leave headroom (−12) so the popped slice never clips the viewbox.
              outerRadius: pieSize / 2 - 12,
              paddingAngle: 2,
              cornerRadius: 4,
              highlightScope: { fade: "global", highlight: "item" },
              // v8: grow the highlighted slice (cursor OR controlled legend item)
              // so it clearly "pops" out of the ring.
              highlighted: { additionalRadius },
            },
          ]}
          highlightedItem={highlightedItem}
          onHighlightChange={(item) => {
            const index = item?.dataIndex;
            onHoverLabel?.(
              index !== undefined && index !== null && styledData[index]
                ? styledData[index].label
                : null
            );
          }}
          sx={dimSx}
          width={pieSize}
          height={pieSize}
          hideLegend
          onItemClick={
            onItemClick
              ? (event, item) => {
                  const dataIndex = (item as { dataIndex?: number }).dataIndex;
                  if (dataIndex !== undefined && styledData[dataIndex]) {
                    const slice = styledData[dataIndex];
                    onItemClick(slice.label, slice.value);
                  }
                }
              : undefined
          }
        />

        {/* Legend-hover tooltip anchored to the BOTTOM of the ring (not over
            the center), mirroring the built-in cursor tooltip's navy pill. */}
        {activeSlice && (
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-center gap-2 rounded-xl border border-[rgba(148,140,255,0.22)] bg-[#0A0C1F] px-3 py-1.5 text-[12px] text-[#EDF0FF] shadow-[0_8px_30px_rgba(0,0,0,0.5)]">
              <span
                className="h-2.5 w-2.5 rounded-[3px]"
                style={{ background: activeSlice.color }}
              />
              <span className="text-[#C7D2FE]">{displayLabel(activeSlice.label)}</span>
              <span className="font-medium tabular-nums">
                {activeSlice.value.toLocaleString()}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Custom navy legend, top-aligned vertical list, ice labels. Hovering a
          row pops the matching slice and shows the bottom tooltip. */}
      <div className="min-w-0 w-full flex-1">
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: OUTGOING }} />
          Outgoing
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: INCOMING }} />
          Incoming
        </span>
      </div>
      <ul className="divide-y divide-white/[0.06]">
        {styledData.map((slice, index) => (
          <li
            key={slice.id}
            tabIndex={0}
            className="flex cursor-default items-center gap-3 rounded-md px-2 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/60"
            style={{
              opacity: isDimmed(slice.label) ? DIM_OPACITY : 1,
              transition: "opacity 150ms ease-out",
            }}
            onMouseEnter={() => {
              setLegendHovered(index);
              onHoverLabel?.(slice.label);
            }}
            onMouseLeave={() => {
              setLegendHovered(null);
              onHoverLabel?.(null);
            }}
            onFocus={() => {
              setLegendHovered(index);
              onHoverLabel?.(slice.label);
            }}
            onBlur={() => {
              setLegendHovered(null);
              onHoverLabel?.(null);
            }}
          >
            <span
              className="h-3 w-3 shrink-0 rounded-[3px]"
              style={{ background: slice.color }}
            />
            <span className="min-w-0 flex-1 truncate text-[#C7D2FE]" title={displayLabel(slice.label)}>
              {displayLabel(slice.label)}
            </span>
            <span className="w-12 shrink-0 text-right text-xs tabular-nums text-muted">
              {((slice.value / total) * 100).toFixed(1)}%
            </span>
            <span className="w-28 shrink-0 text-right tabular-nums text-fg">
              {formatValue(slice.value)}
            </span>
          </li>
        ))}
      </ul>
      </div>
    </div>
  );
}
