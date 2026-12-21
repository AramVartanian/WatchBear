"use client";

import { useMemo, useState } from "react";

export type DirectionData = {
  id: number;
  value: number;
  label: string;
};

export type DirectionChartProps = {
  data: DirectionData[];
  width?: number;
  height?: number;
};

type HoverSource = "arc" | "legend";

export default function TransactionDirectionChart({
  data,
  width = 300,
  height = 300,
}: DirectionChartProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [hoverSource, setHoverSource] = useState<HoverSource>("arc");
  const [cursor, setCursor] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const donutSize = Math.max(Math.min(170, height), 96);
  const total = useMemo(
    () => data.reduce((sum, item) => sum + item.value, 0),
    [data],
  );

  const percentages = useMemo(
    () =>
      data.map((item) => ({
        ...item,
        percentage: total > 0 ? (item.value / total) * 100 : 0,
      })),
    [data, total],
  );

  // Calculate stroke dash array for SVG circle
  const radius = 50;
  const circumference = 2 * Math.PI * radius;

  // Colors: vivid emerald for incoming, vivid rose for outgoing, crisp and saturated
  const colors = ["#2DE0A6", "#FF5C7A"];

  // Calculate offsets for each segment using useMemo to avoid mutation during render
  const segmentsWithOffsets = useMemo(() => {
    return percentages.map((item, index) => {
      const dashArray = (item.percentage / 100) * circumference;
      // Calculate cumulative offset from all previous segments
      const currentOffset = percentages
        .slice(0, index)
        .reduce(
          (sum, prev) => sum + (prev.percentage / 100) * circumference,
          0,
        );
      const dashOffset = -currentOffset;
      return { ...item, dashArray, dashOffset };
    });
  }, [percentages, circumference]);

  return (
    <div
      className="flex w-full flex-row items-center justify-center gap-7"
      style={{ maxWidth: width, height }}
    >
      {/* SVG Donut Chart */}
      <div
        className="relative shrink-0"
        style={{ width: donutSize, height: donutSize }}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setCursor({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        }}
      >
        <svg width={donutSize} height={donutSize} viewBox="0 0 150 150">
          {/* Background circle */}
          <circle
            cx="75"
            cy="75"
            r={radius}
            fill="none"
            stroke="rgba(148,140,255,0.12)"
            strokeWidth="18"
          />

          {/* Data segments */}
          {segmentsWithOffsets.map((item, index) => {
            const dashArray = item.dashArray;
            const dashOffset = item.dashOffset;
            const isHovered = hovered === index;
            const strokeWidth = isHovered ? 22 : 18;

            return (
              <g key={item.id}>
                {/* Faint white border around the hovered arc (like the pie hover) */}
                {isHovered && (
                  <circle
                    cx="75"
                    cy="75"
                    r={radius}
                    fill="none"
                    stroke="rgba(255,255,255,0.9)"
                    strokeWidth={strokeWidth + 3}
                    strokeLinecap="round"
                    strokeDasharray={`${dashArray} ${circumference - dashArray}`}
                    strokeDashoffset={dashOffset}
                    transform="rotate(-90 75 75)"
                    style={{ pointerEvents: "none" }}
                  />
                )}
                <circle
                  cx="75"
                  cy="75"
                  r={radius}
                  fill="none"
                  stroke={colors[index % colors.length]}
                  strokeWidth={strokeWidth}
                  strokeLinecap="butt"
                  /* Leave a ~2.5px gap at the arc end so a thin seam separates the two arcs */
                  strokeDasharray={`${Math.max(dashArray - 2.5, 0)} ${circumference - Math.max(dashArray - 2.5, 0)}`}
                  strokeDashoffset={dashOffset - 1.25}
                  transform="rotate(-90 75 75)"
                  onMouseEnter={() => {
                    setHovered(index);
                    setHoverSource("arc");
                  }}
                  onMouseLeave={() => setHovered(null)}
                  style={{
                    cursor: "pointer",
                    transition: "stroke-width 200ms ease, filter 200ms ease",
                    filter: isHovered ? "brightness(1.15)" : "none",
                    opacity: hovered === null || isHovered ? 1 : 0.6,
                  }}
                />
              </g>
            );
          })}

          {/* Center text */}
          <text
            x="75"
            y="72"
            textAnchor="middle"
            className="text-xl font-bold"
            fill="#EDF0FF"
          >
            {total}
          </text>
          <text
            x="75"
            y="90"
            textAnchor="middle"
            className="text-[10px]"
            fill="#AEB6D6"
          >
            Total
          </text>
        </svg>

        {/* Hover tooltip, follows the cursor over an arc; sits below center when hovering a legend row */}
        {hovered !== null && percentages[hovered] && (
          <div
            className="pointer-events-none absolute z-10 whitespace-nowrap rounded-lg border border-[#635BFF]/30 bg-[#0A0C1F]/95 px-3 py-1.5 text-xs font-medium text-[#EDF0FF] shadow-[0_10px_40px_rgba(0,0,0,0.6)] backdrop-blur-sm"
            style={
              hoverSource === "arc"
                ? { left: cursor.x + 14, top: cursor.y + 14 }
                : { left: "50%", top: "68%", transform: "translateX(-50%)" }
            }
          >
            <span className="inline-flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: colors[hovered % colors.length] }}
              />
              {percentages[hovered].label}: {percentages[hovered].value} (
              {percentages[hovered].percentage.toFixed(1)}%)
            </span>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-col gap-4">
        {percentages.map((item, index) => (
          <div
            key={item.id}
            className="flex items-center gap-2.5 cursor-pointer"
            onMouseEnter={() => {
              setHovered(index);
              setHoverSource("legend");
            }}
            onMouseLeave={() => setHovered(null)}
          >
            <div
              className="w-3 h-3 rounded-full shrink-0"
              style={{ backgroundColor: colors[index % colors.length] }}
            />
            <div className="flex flex-col">
              <span className="text-sm font-semibold text-[#EDF0FF]">
                {item.label}
              </span>
              <span className="text-xs text-[#C7D2FE]">
                {item.value} ({item.percentage.toFixed(1)}%)
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
