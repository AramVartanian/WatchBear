"use client";

import { LineChart } from "@mui/x-charts/LineChart";
import { ChartEmpty, ChartFrame } from "../hooks/useChartSize";

type NetCashFlowChartProps = {
  dates: string[];
  inflows: number[];
  outflows: number[];
  net: number[];
  width?: number;
  loading?: boolean;
  height?: number;
};

export default function NetCashFlowChart({
  dates,
  inflows,
  outflows,
  net,
  height = 400,
  loading = false,
}: NetCashFlowChartProps) {
  if (!loading && (!dates || dates.length === 0)) {
    return <ChartEmpty height={height} />;
  }

  // Calculate y-axis bounds to accommodate both positive and negative values
  const maxInflow = Math.max(...inflows, 0);
  const maxOutflow = Math.max(...outflows.map((v) => Math.abs(v)), 0);
  const maxAbsolute = Math.max(maxInflow, maxOutflow);
  const yMin = -maxAbsolute * 1.1;
  const yMax = maxAbsolute * 1.1;

  return (
    <ChartFrame
      height={height}
      loading={loading}
      legend={
        <div className="flex items-center gap-4 text-sm font-semibold text-[#EDF0FF]">
          <div className="flex items-center gap-2">
            <span style={{ color: "#34D399", fontSize: "14px" }}>●</span>
            Inflows (Positive)
          </div>
          <div className="flex items-center gap-2">
            <span style={{ color: "#FB7185", fontSize: "14px" }}>●</span>
            Outflows (Negative)
          </div>
          <div className="flex items-center gap-2">
            <span style={{ color: "#9E7AFF", fontSize: "14px" }}>●</span>
            Net Cash Flow
          </div>
        </div>
      }
    >
      {({ width, height: plotHeight }) => (
        <>
          <LineChart
            xAxis={[
              {
                data: dates.map((_, idx) => idx),
                // R33 fine-hover fix: continuous (linear) scale over the numeric
                // index so the highlight line tracks the cursor and the tooltip
                // lands on any point the series carries (per-day when the data is
                // day-level), instead of snapping between sparse categories on a
                // "point" scale. AXIS LABELS are unchanged: `tickInterval` is an
                // explicit array of only the indices carrying a non-empty (month)
                // label, so exactly those months are labelled.
                scaleType: "linear",
                min: 0,
                max: dates.length - 1,
                tickInterval: dates
                  .map((label, idx) =>
                    label !== "" && label !== null ? idx : -1,
                  )
                  .filter((idx) => idx >= 0),
                valueFormatter: (value) => dates[Math.round(value)] || "",
                tickLabelStyle: { fontSize: 11, fill: "#AEB6D6" },
              },
            ]}
            axisHighlight={{ x: "line" }}
            yAxis={[
              {
                min: yMin,
                max: yMax,
                tickLabelStyle: { fontSize: 11, fill: "#AEB6D6" },
                valueFormatter: (value: number) => {
                  const absValue = Math.abs(value);
                  if (absValue >= 1000000) {
                    return `${(value / 1000000).toFixed(1)}M`;
                  } else if (absValue >= 1000) {
                    return `${(value / 1000).toFixed(0)}K`;
                  }
                  return value.toFixed(0);
                },
              },
            ]}
            series={[
              {
                data: inflows,
                label: "Inflows",
                color: "#34D399",
                area: true,
                showMark: false,
                curve: "monotoneX",
              },
              {
                data: outflows,
                label: "Outflows",
                color: "#FB7185",
                area: true,
                showMark: false,
                curve: "monotoneX",
              },
              {
                data: net,
                label: "Net",
                color: "#9E7AFF",
                area: false,
                showMark: false,
                curve: "monotoneX",
              },
            ]}
            width={width}
            height={plotHeight}
            grid={{ vertical: false, horizontal: true }}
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
              },

              "& .MuiMarkElement-root": {
                display: "none",
              },

              "& .MuiAreaElement-root": {
                fillOpacity: 0.12,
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
        </>
      )}
    </ChartFrame>
  );
}
