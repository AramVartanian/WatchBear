"use client";

import { useState } from "react";
import { PieChart } from "@mui/x-charts/PieChart";

// Define the type for a single piece of pie data
export type PieSlice = {
  id: number;
  value: number;
  label: string;
  color?: string;
};

export type PieDataProps = {
  data: PieSlice[]; // Array of slices
  /** Accepted for API compatibility; the pie sizes itself from `height`. */
  width?: number;
  height?: number;
};

// WatchBear categorical palette, stable order, high-legibility on navy.
const WB_SLICE_COLORS = [
  "#635BFF", // indigo
  "#FBBF24", // amber
  "#FB7185", // rose
  "#4CC9F0", // cyan
  "#34D399", // emerald
  "#9E7AFF", // violet
  "#C7D2FE", // ice
];

// Stable series id so the controlled-highlight prop can target this pie.
const DISTRIBUTION_SERIES_ID = "distribution";

// Pop distances. Cursor hover pops bigger; legend hover is deliberately
// moderate so the ring stays readable while a row is scanned.
const CURSOR_POP = 12;
const LEGEND_POP = 8;

export default function Donut({
  data,
  height = 200,
}: PieDataProps) {
  // Sort by descending value so the largest slice leads (legend follows the same order).
  const sorted = [...data]
    .sort((a, b) => b.value - a.value)
    .map((slice, i) => ({
      ...slice,
      color: slice.color ?? WB_SLICE_COLORS[i % WB_SLICE_COLORS.length],
    }));

  const pieSize = Math.min(height, 190);

  // Controlled highlight for LEGEND hover only. In MUI x-charts v8 the controlled
  // `highlightedItem` is treated as highlighted (not merely un-faded), so it DOES
  // apply the per-series `highlighted.additionalRadius`, i.e. the slice pops.
  // We keep a separate `legendHovered` index so we can (a) drive a moderate pop
  // and (b) render a bottom tooltip for the legend case (the built-in tooltip
  // only follows the cursor over the pie itself).
  const [legendHovered, setLegendHovered] = useState<number | null>(null);

  // When a legend row is active we shrink the pop so it stays moderate; cursor
  // hover (legendHovered === null) uses the larger pop.
  const additionalRadius = legendHovered !== null ? LEGEND_POP : CURSOR_POP;

  const highlightedItem =
    legendHovered !== null
      ? { seriesId: DISTRIBUTION_SERIES_ID, dataIndex: legendHovered }
      : null;

  const activeSlice = legendHovered !== null ? sorted[legendHovered] : null;

  return (
    <div className="flex items-center gap-8 w-full">
      <div className="relative shrink-0">
        <PieChart
          series={[
            {
              id: DISTRIBUTION_SERIES_ID,
              data: sorted,
              // Leave headroom so the popped slice never clips the viewbox.
              outerRadius: pieSize / 2 - 12,
              highlightScope: { fade: "global", highlight: "item" },
              // v8: grow the highlighted slice (cursor OR controlled legend item)
              // so it visibly pops out of the ring.
              highlighted: { additionalRadius },
            },
          ]}
          highlightedItem={highlightedItem}
          width={pieSize}
          height={pieSize}
          hideLegend
        />

        {/* Legend-hover tooltip: the built-in tooltip follows the cursor over
            the pie, but legend hovering never enters the SVG, so we render our
            own navy pill anchored to the BOTTOM of the chart (not over the pie). */}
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
              <span className="text-[#C7D2FE]">{activeSlice.label}</span>
              <span className="font-medium tabular-nums">
                {activeSlice.value.toLocaleString()}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Custom navy legend, sorted, equal marks, ice labels. Hovering a row
          pops the matching slice (controlled highlightedItem) and shows the
          bottom tooltip. */}
      <ul className="flex-1 min-w-0 space-y-3 pl-2">
        {sorted.map((slice, index) => (
          <li
            key={slice.id}
            className="flex items-center gap-3 text-[13px] cursor-default"
            onMouseEnter={() => setLegendHovered(index)}
            onMouseLeave={() => setLegendHovered(null)}
          >
            <span
              className="w-3 h-3 rounded-[3px] shrink-0"
              style={{ background: slice.color }}
            />
            <span className="text-[#C7D2FE] whitespace-normal break-words leading-snug">
              {slice.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
