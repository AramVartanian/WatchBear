"use client";

import { LineChart } from "@mui/x-charts/LineChart";
import { ChartEmpty, ChartFrame } from "../hooks/useChartSize";

type MonetaryVolumeChartProps = {
  dates: string[];
  amounts: number[];
  width?: number;
  loading?: boolean;
  height?: number;
};

export default function MonetaryVolumeChart({
  dates,
  amounts,
  height = 300,
  loading = false,
}: MonetaryVolumeChartProps) {
  if (
    !loading &&
    (!dates || dates.length === 0 || !amounts || amounts.length === 0)
  ) {
    return <ChartEmpty height={height} />;
  }

  return (
    <ChartFrame
      height={height}
      loading={loading}
      legend={
        <div className="flex items-center gap-2 text-sm font-semibold text-[#EDF0FF]">
          <span style={{ color: "#4CC9F0", fontSize: "14px" }}>●</span>
          Total Volume (CHF)
        </div>
      }
    >
      {({ width, height: plotHeight }) => (
        <>
          <LineChart
            xAxis={[
              {
                data: dates.map((_, idx) => idx),
                // R33 fine-hover fix: use a CONTINUOUS (linear) scale over the
                // numeric index instead of a categorical "point" scale. On a point
                // scale the pointer/tooltip snaps hard between sparse categories; on
                // a continuous scale the highlight line tracks the cursor and, when
                // the series carries denser (e.g. per-day) points, the tooltip lands
                // on any of them. The AXIS LABELS stay unchanged: `tickInterval` is
                // an explicit array of only the indices that carry a non-empty label
                // (month boundaries), so exactly those months are labelled.
                scaleType: "linear",
                min: 0,
                max: dates.length - 1,
                tickInterval: dates
                  .map((label, idx) =>
                    label !== "" && label !== null ? idx : -1,
                  )
                  .filter((idx) => idx >= 0),
                // `value` is the numeric index (an integer at ticks, and the nearest
                // data index in tooltips). Round defensively before indexing.
                valueFormatter: (value) => dates[Math.round(value)] || "",
                tickLabelStyle: { fontSize: 11, fill: "#AEB6D6" },
              },
            ]}
            axisHighlight={{ x: "line" }}
            yAxis={[
              {
                min: 0,
                tickLabelStyle: { fontSize: 11, fill: "#AEB6D6" },
                valueFormatter: (value: number) => {
                  if (value >= 1000000) {
                    return `${(value / 1000000).toFixed(1)}M`;
                  } else if (value >= 1000) {
                    return `${(value / 1000).toFixed(0)}K`;
                  }
                  return value.toFixed(0);
                },
              },
            ]}
            series={[
              {
                data: amounts,
                label: "Total Volume",
                color: "#4CC9F0",
                area: true,
                showMark: false,
                curve: "monotoneX",
              },
            ]}
            width={width}
            height={plotHeight}
            grid={{ vertical: false, horizontal: false }}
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
                stroke: "#4CC9F0",
              },

              "& .MuiMarkElement-root": {
                display: "none",
              },

              "& .MuiAreaElement-root": {
                fill: "url(#cyan-gradient)",
                fillOpacity: 1,
              },

              "& .MuiChartsAxis-line": {
                stroke: "rgba(148,140,255,0.16)",
                strokeWidth: 1,
              },

              "& .MuiChartsAxis-tick": {
                stroke: "rgba(148,140,255,0.16)",
                strokeWidth: 1,
              },

              "& .MuiChartsAxis-tickLabel": {
                fill: "#AEB6D6 !important",
                fontSize: "11px",
                fontWeight: 500,
              },
            }}
          />

          <svg width="0" height="0">
            <defs>
              <linearGradient
                id="cyan-gradient"
                x1="0%"
                y1="0%"
                x2="0%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#4CC9F0" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#4CC9F0" stopOpacity="0.02" />
              </linearGradient>
            </defs>
          </svg>
        </>
      )}
    </ChartFrame>
  );
}
