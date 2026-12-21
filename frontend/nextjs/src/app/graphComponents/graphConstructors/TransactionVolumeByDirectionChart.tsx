"use client";

import { LineChart } from "@mui/x-charts/LineChart";
import { ChartEmpty, ChartFrame } from "../hooks/useChartSize";

type TransactionVolumeByDirectionChartProps = {
  dates: string[];
  totalCounts: number[];
  incomingCounts: number[];
  outgoingCounts: number[];
  width?: number;
  loading?: boolean;
  height?: number;
};

export default function TransactionVolumeByDirectionChart({
  dates,
  totalCounts,
  incomingCounts,
  outgoingCounts,
  height = 300,
  loading = false,
}: TransactionVolumeByDirectionChartProps) {
  if (!loading && (!dates || dates.length === 0)) {
    return <ChartEmpty height={height} />;
  }

  return (
    <ChartFrame
      height={height}
      loading={loading}
      legend={
        <div className="flex items-center gap-4 text-sm font-semibold text-[#EDF0FF]">
          <div className="flex items-center gap-2">
            <span style={{ color: "#9E7AFF", fontSize: "14px" }}>●</span>
            Total
          </div>
          <div className="flex items-center gap-2">
            <span style={{ color: "#34D399", fontSize: "14px" }}>●</span>
            Incoming
          </div>
          <div className="flex items-center gap-2">
            <span style={{ color: "#FB7185", fontSize: "14px" }}>●</span>
            Outgoing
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
                min: 0,
                tickLabelStyle: { fontSize: 11, fill: "#AEB6D6" },
              },
            ]}
            series={[
              {
                data: totalCounts,
                label: "Total",
                color: "#9E7AFF",
                area: true,
                showMark: false,
                curve: "monotoneX",
              },
              {
                data: incomingCounts,
                label: "Incoming",
                color: "#34D399",
                area: true,
                showMark: false,
                curve: "monotoneX",
              },
              {
                data: outgoingCounts,
                label: "Outgoing",
                color: "#FB7185",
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
