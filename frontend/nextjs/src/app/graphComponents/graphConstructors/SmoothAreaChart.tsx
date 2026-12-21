"use client";

import { LineChart } from "@mui/x-charts/LineChart";
import { ChartEmpty, ChartFrame } from "../hooks/useChartSize";

type SmoothAreaChartProps = {
  dates: string[];
  raw_dates?: string[];
  counts: number[];
  width?: number;
  loading?: boolean;
  fill?: boolean;
  height?: number;
  label?: string;
};

export default function SmoothAreaChart({
  dates,
  raw_dates,
  counts,
  height = 300,
  loading = false,
  fill = false,
  label = "Alerts",
}: SmoothAreaChartProps) {
  if (
    !loading &&
    (!dates || dates.length === 0 || !counts || counts.length === 0)
  ) {
    return <ChartEmpty height={height} />;
  }

  // If width is still unknown, avoid rendering a wrongly sized chart that overflows
  return (
    <ChartFrame
      height={height}
      loading={loading}
      fill={fill}
      legend={
        <div className="flex items-center gap-2 text-sm font-semibold text-fg">
          <span style={{ color: "#635BFF", fontSize: "14px" }}>●</span>
          {label}
        </div>
      }
    >
      {({ width, height: plotHeight }) => (
        <>
          <LineChart
            xAxis={[
              {
                data: dates.map((_, idx) => idx),
                // R33 fine-hover fix: the x-data is DENSE (one point per DAY, from
                // the backend's DATE_TRUNC('day') timeline), while only month-start
                // indices carry a non-empty `dates` label. The AXIS TICKS must stay
                // monthly, but the TOOLTIP should read the exact day under the
                // cursor. So we branch on the render location:
                //   - 'tick'    -> monthly label (dates[value]); blank days render
                //                  nothing, keeping the axis exactly as before.
                //   - 'tooltip' -> the real per-day date from raw_dates, so hovering
                //                  ANY day shows that day (not a blank label).
                // Because the data already has a point per day, the highlight marker
                // and tooltip land on any day and glide smoothly along the line.
                valueFormatter: (value, context) => {
                  if (context.location === "tooltip") {
                    const iso = raw_dates?.[value];
                    if (iso) {
                      const d = new Date(iso);
                      if (!Number.isNaN(d.getTime())) {
                        return d.toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        });
                      }
                      return iso;
                    }
                    // No per-day data supplied: fall back to the monthly label.
                    return dates[value] || "";
                  }
                  return dates[value] || "";
                },
                scaleType: "point",
                // Show a tick only for the FIRST index carrying a given non-empty
                // label. This de-duplicates the last month label, which the data
                // can repeat across two adjacent indices (e.g. "Nov 25  Nov 25").
                tickInterval: (value, index) => {
                  const current = dates[index];
                  if (current === "" || current === null) return false;
                  const prev = dates
                    .slice(0, index)
                    .reverse()
                    .find((d) => d !== "" && d !== null);
                  return current !== prev;
                },
                tickLabelStyle: {
                  fontSize: 11,
                  fill: "#AEB6D6",
                  // Nudge labels down for more gap below the axis line.
                  transform: "translateY(4px)",
                },
              },
            ]}
            yAxis={[
              {
                min: 0,
                // Hide the "0" tick label so it does not overlap the bottom-left
                // date labels. Other ticks (200/400/…) are unaffected.
                valueFormatter: (value: number) =>
                  value === 0 ? "" : String(value),
                tickLabelStyle: { fontSize: 11, fill: "#AEB6D6" },
              },
            ]}
            series={[
              {
                data: counts,
                label: label,
                color: "#635BFF",
                area: true,
                showMark: false,
                curve: "monotoneX",
              },
            ]}
            width={width}
            height={plotHeight}
            grid={{ vertical: false, horizontal: false }}

            // Key fix: right margin >=48 so the last x-axis tick label renders fully
            // bottom margin gives the translated-down x-axis labels room to render
            margin={{ top: 8, right: 24, bottom: 0, left: 0 }}

            sx={{
              "& .MuiChartsLegend-root": {
                display: "none",
              },
              "& .MuiChartsAxis-directionX": {
                "& .MuiChartsAxis-tickContainer .MuiChartsAxis-tick": {
                  display: "none",
                },
              },

              "& .MuiLineElement-root": {
                strokeWidth: 1.5,
                stroke: "#635BFF",
              },

              "& .MuiMarkElement-root": {
                display: "none",
              },

              "& .MuiAreaElement-root": {
                fill: "url(#purple-gradient)",
                fillOpacity: 1,
              },

              "& .MuiChartsAxis-line": {
                stroke: "rgba(148, 140, 255, 0.16)",
                strokeWidth: 1,
              },

              "& .MuiChartsAxis-tick": {
                stroke: "rgba(148, 140, 255, 0.16)",
                strokeWidth: 1,
              },

              "& .MuiChartsAxis-tickLabel, & .MuiChartsAxis-tickLabel tspan, & .MuiChartsAxis-directionX .MuiChartsAxis-tickLabel, & .MuiChartsAxis-directionY .MuiChartsAxis-tickLabel":
                {
                  fill: "#AEB6D6 !important",
                  fontSize: "11px",
                  fontWeight: 500,
                  letterSpacing: "0.04em",
                },
            }}
          />

          <svg width="0" height="0">
            <defs>
              <linearGradient
                id="purple-gradient"
                x1="0%"
                y1="0%"
                x2="0%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#635BFF" stopOpacity="0.55" />
                <stop offset="55%" stopColor="#635BFF" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#635BFF" stopOpacity="0.02" />
              </linearGradient>
            </defs>
          </svg>
        </>
      )}
    </ChartFrame>
  );
}
