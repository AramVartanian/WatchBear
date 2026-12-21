"use client";

import { useEffect, useRef, useState } from "react";

export type BarAndGraphData = {
  labels: string[];
  values: number[];
  averages?: number[];
  cumulativeNet?: number[]; // For PASSTHROUGH mode
};

export enum GraphMode {
  SMURFING = "SMURFING",
  PASSTHROUGH = "PASSTHROUGH",
}

// Plotly type definitions
interface Plotly {
  newPlot: (
    element: HTMLElement,
    data: PlotlyData[],
    layout: PlotlyLayout,
    config?: PlotlyConfig,
  ) => void;
  restyle: (
    element: HTMLElement,
    update: Record<string, unknown>,
    indices?: number | number[],
  ) => void;
  purge: (element: HTMLElement) => void;
  Plots?: { resize: (element: HTMLElement) => void };
}

interface PlotlyData {
  x?: (string | number)[];
  y?: number[];
  type?: string;
  name?: string;
  mode?: string;
  marker?: {
    color?: string | string[];
  };
  line?: {
    color?: string;
    width?: number;
    dash?: string;
  };
  connectgaps?: boolean;
  yaxis?: string;
  hoverlabel?: {
    bgcolor?: string;
    bordercolor?: string;
    font?: {
      family?: string;
      color?: string;
      size?: number;
    };
  };
}

interface PlotlyLayout {
  autosize?: boolean;
  title?: {
    text?: string;
    font?: {
      size?: number;
      color?: string;
      family?: string;
    };
  };
  xaxis?: PlotlyAxis;
  yaxis?: PlotlyAxis;
  showlegend?: boolean;
  legend?: {
    orientation?: "h" | "v";
    xanchor?: "left" | "right" | "center";
    yanchor?: "top" | "bottom" | "middle";
    x?: number;
    y?: number;
    font?: {
      color?: string;
      family?: string;
    };
  };
  width?: number;
  height?: number;
  margin?: {
    l?: number;
    r?: number;
    t?: number;
    b?: number;
  };
  paper_bgcolor?: string;
  plot_bgcolor?: string;
  font?: {
    color?: string;
    family?: string;
  };
  hoverlabel?: {
    bgcolor?: string;
    bordercolor?: string;
    font?: {
      family?: string;
      color?: string;
      size?: number;
    };
  };
}

interface PlotlyAxis {
  title?: {
    text?: string;
  };
  type?: string;
  tickangle?: number;
  tickmode?: string;
  tickvals?: (string | number)[];
  ticktext?: string[];
  nticks?: number;
  gridcolor?: string;
  zerolinecolor?: string;
  linecolor?: string;
  tickfont?: {
    color?: string;
    family?: string;
  };
}

interface PlotlyConfig {
  responsive?: boolean;
  displayModeBar?: boolean;
}

interface PlotlyEventData {
  points?: Array<{
    x: string | number;
    y: number;
    data: PlotlyData;
    pointNumber?: number;
  }>;
}

interface PlotlyElement extends HTMLElement {
  on: (event: string, callback: (data: PlotlyEventData) => void) => void;
}

type BarAndGraphProps = {
  data: BarAndGraphData;
  width?: number;
  height?: number;
  title?: string;
  mode?: GraphMode;
  defaultThreshold?: number;
  onBarClick?: (label: string, value: number) => void; // callback when a bar is clicked
};

declare global {
  interface Window {
    Plotly?: Plotly;
  }
}

export default function BarAndGraph({
  data,
  // width is accepted for API compatibility but intentionally unused: the chart
  // now sizes responsively to its container so it never overflows horizontally.
  height = 400,
  title = "Bar Chart with Average Line",
  mode,
  defaultThreshold = 10000,
  onBarClick,
}: BarAndGraphProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const plotlyRef = useRef<Plotly | null>(null);
  const [threshold, setThreshold] = useState<number>(defaultThreshold);
  const originalColorsRef = useRef<string[] | string | null>(null);

  // Reset threshold when defaultThreshold changes, e.g. from the rules context
  // (adjusted during render, not in an effect).
  const [prevDefaultThreshold, setPrevDefaultThreshold] = useState(defaultThreshold);
  if (prevDefaultThreshold !== defaultThreshold) {
    setPrevDefaultThreshold(defaultThreshold);
    setThreshold(defaultThreshold);
  }

  useEffect(() => {
    if (!chartRef.current || !data.labels.length) return;

    // Load Plotly from CDN to avoid build-time analysis issues
    const loadPlotly = () => {
      if (window.Plotly) {
        plotlyRef.current = window.Plotly;
        renderChart();
        return;
      }

      // Check if script is already loading
      if (document.querySelector('script[src*="plotly"]')) {
        const checkInterval = setInterval(() => {
          if (window.Plotly) {
            clearInterval(checkInterval);
            plotlyRef.current = window.Plotly;
            renderChart();
          }
        }, 100);
        return;
      }

      // Load Plotly from CDN
      const script = document.createElement("script");
      script.src = "https://cdn.plot.ly/plotly-2.27.1.min.js";
      script.async = true;
      script.onload = () => {
        plotlyRef.current = window.Plotly || undefined;
        renderChart();
      };
      script.onerror = () => {
        console.error("Failed to load Plotly from CDN");
      };
      document.head.appendChild(script);
    };

    const renderChart = () => {
      if (!chartRef.current || !plotlyRef.current) return;

      // Plotly does NOT understand font-family "inherit", it needs a literal family
      // string. Resolve the app's actual computed font stack from the container so the
      // chart text matches the rest of the UI.
      const appFontFamily =
        (typeof window !== "undefined" &&
          getComputedStyle(chartRef.current).fontFamily) ||
        "system-ui, sans-serif";

      // Check if labels contain dates with transaction IDs (by transaction mode)
      // Format: "YYYY-MM-DD (ID: xxx)"
      const isByTransactionMode =
        data.labels.length > 0 &&
        /^\d{4}-\d{2}-\d{2}\s*\(ID:\s*\d+\)/.test(data.labels[0]);

      // Format an ISO date (YYYY-MM-DD, optionally with trailing text) into a
      // short, legible label like "Sep 23".
      const MONTHS = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ];
      const toShortDate = (label: string): string => {
        const match = label.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (!match) return label;
        const monthIndex = parseInt(match[2], 10) - 1;
        const day = parseInt(match[3], 10);
        if (monthIndex < 0 || monthIndex > 11) return label;
        return `${MONTHS[monthIndex]} ${day}`;
      };

      let xValues: (string | number)[] = data.labels;
      const axisTheme = {
        gridcolor: "rgba(148,140,255,0.12)",
        zerolinecolor: "rgba(148,140,255,0.2)",
        linecolor: "rgba(148,140,255,0.2)",
        tickfont: { color: "#AEB6D6", family: appFontFamily },
      };

      // By-day mode: labels are ISO dates as categories. Map each category to a
      // short "MMM DD" tick, shown horizontally (no rotation).
      const isByDayDates =
        data.labels.length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(data.labels[0]);

      let xAxisConfig: PlotlyAxis = {
        title: {
          text: "Transaction Date",
        },
        type: "category",
        tickangle: 0,
        tickmode: isByDayDates ? "array" : "auto",
        ...(isByDayDates
          ? {
              tickvals: data.labels,
              ticktext: data.labels.map(toShortDate),
            }
          : { nticks: Math.min(20, data.labels.length) }),
        ...axisTheme,
      };

      if (isByTransactionMode) {
        // Normalize x-axis: each day gets equal space (1 unit per day)
        // Extract dates and group transactions by day
        const dateToTransactions = new Map<string, number[]>();
        const dateOrder: string[] = [];

        data.labels.forEach((label, index) => {
          const dateMatch = label.match(/^(\d{4}-\d{2}-\d{2})/);
          if (dateMatch) {
            const dateKey = dateMatch[1];
            if (!dateToTransactions.has(dateKey)) {
              dateToTransactions.set(dateKey, []);
              dateOrder.push(dateKey);
            }
            dateToTransactions.get(dateKey)!.push(index);
          }
        });

        // Create x positions: each day gets 1 unit, transactions within day are evenly distributed
        xValues = new Array(data.labels.length);
        const tickLabels: string[] = [];
        const tickPositions: number[] = [];

        dateOrder.forEach((dateKey, dayIndex) => {
          const transactionIndices = dateToTransactions.get(dateKey)!;
          const transactionsPerDay = transactionIndices.length;

          transactionIndices.forEach((originalIndex, txIndex) => {
            // Position: dayIndex + (txIndex / transactionsPerDay)
            // This distributes transactions evenly within each day's space
            const position = dayIndex + txIndex / transactionsPerDay;
            xValues[originalIndex] = position;
          });

          // Add tick at the start of each day (short "MMM DD" label)
          tickPositions.push(dayIndex);
          tickLabels.push(toShortDate(dateKey));
        });

        xAxisConfig = {
          title: {
            text: "Transaction Date",
          },
          type: "linear",
          tickmode: "array",
          tickvals: tickPositions,
          ticktext: tickLabels,
          tickangle: 0,
          ...axisTheme,
        };
      }

      // Navy-themed hover tooltip shared across every trace so both the bar
      // hover boxes and the line/threshold hover boxes match the app theme.
      const hoverLabelTheme = {
        bgcolor: "#0A0C1F",
        bordercolor: "#635BFF",
        font: { family: appFontFamily, color: "#EDF0FF", size: 12 },
      };

      let barTrace: PlotlyData;

      if (mode === GraphMode.PASSTHROUGH) {
        // Color bars based on sign: green for positive (incoming), red for negative (outgoing)
        const colors = data.values.map((val) =>
          val >= 0 ? "#34D399" : "#FB7185",
        );

        // Store original colors for hover effects
        originalColorsRef.current = [...colors];

        barTrace = {
          x: xValues,
          y: data.values,
          type: "bar",
          name: "Transactions",
          marker: {
            color: colors,
          },
          hoverlabel: hoverLabelTheme,
        };
      } else {
        // Smurfing mode: use indigo accent to match navy theme
        // Store original color for hover effects
        originalColorsRef.current = "#635BFF";

        barTrace = {
          x: xValues,
          y: data.values,
          type: "bar",
          name: "Data",
          marker: {
            color: "#635BFF", // Indigo accent
          },
          hoverlabel: hoverLabelTheme,
        };
      }

      const plotData: PlotlyData[] = [barTrace];

      if (mode === GraphMode.SMURFING) {
        // Calculate cumulative sum (running total)
        const cumulativeSum: number[] = [];
        let runningTotal = 0;
        for (let i = 0; i < data.values.length; i++) {
          runningTotal += data.values[i];
          cumulativeSum.push(runningTotal);
        }

        // Create step function for cumulative line
        // Build x and y arrays that create a proper step function
        // Works for both date strings (by day) and numbers (by transaction)
        const stepX: (string | number)[] = [];
        const stepY: number[] = [];

        if (cumulativeSum.length > 0) {
          // Start from 0 at the first x position
          stepX.push(xValues[0]);
          stepY.push(0);

          // For each data point, create a step
          for (let i = 0; i < cumulativeSum.length; i++) {
            const xVal = xValues[i];
            const prevCumulative = i > 0 ? cumulativeSum[i - 1] : 0;
            const currentCumulative = cumulativeSum[i];

            // Horizontal segment: extend from previous cumulative value to current x
            stepX.push(xVal);
            stepY.push(prevCumulative);

            // Vertical segment: step up to new cumulative value at current x
            stepX.push(xVal);
            stepY.push(currentCumulative);
          }
        }

        const cumulativeTrace: PlotlyData = {
          x: stepX,
          y: stepY,
          type: "scatter",
          mode: "lines",
          name: `Cumulative Total: ${
            cumulativeSum[cumulativeSum.length - 1]?.toLocaleString() || 0
          }`,
          line: {
            color: "#FB7185", // Rose - cumulative total
            width: 2,
            dash: "dash",
          },
          connectgaps: false,
          hoverlabel: hoverLabelTheme,
        };
        plotData.push(cumulativeTrace);

        const thresholdTrace: PlotlyData = {
          x: xValues,
          y: new Array(data.labels.length).fill(threshold),
          type: "scatter",
          mode: "lines",
          name: `Current Transaction Threshold: ${threshold.toLocaleString()}`,
          line: {
            color: "#FBBF24", // Amber - threshold
            width: 2,
            dash: "dot",
          },
          hoverlabel: hoverLabelTheme,
        };
        plotData.push(thresholdTrace);
      } else if (mode === GraphMode.PASSTHROUGH && data.cumulativeNet) {
        // Add cumulative net total line
        const cumulativeNetTrace: PlotlyData = {
          x: xValues,
          y: data.cumulativeNet,
          type: "scatter",
          mode: "lines",
          name: `Current Net Total: ${
            data.cumulativeNet[data.cumulativeNet.length - 1]?.toLocaleString(
              "en-CH",
              {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              },
            ) || 0
          }`,
          line: {
            color: "#635BFF", // Indigo accent - net total
            width: 3,
            dash: "solid",
          },
          yaxis: "y",
          hoverlabel: hoverLabelTheme,
        };
        plotData.push(cumulativeNetTrace);
      }

      const layout: PlotlyLayout = {
        // The chart title is now rendered as a section header above the plot
        // by the parent component, so no in-plot Plotly title is set here.
        xaxis: xAxisConfig,
        yaxis: {
          title: {
            text: "Total Abs Value",
          },
          ...axisTheme,
        },
        // No fixed width: let Plotly's responsive mode fit the container so the
        // chart compresses instead of forcing horizontal scroll.
        // Fill the plot box exactly: height comes from the container.
        autosize: true,
        margin: { l: 56, r: 16, t: 32, b: 44 },
        showlegend: true,
        legend: {
          orientation: "h",
          x: 1,
          xanchor: "right",
          y: 1.02,
          yanchor: "bottom",
          font: { color: "#C7D2FE", family: appFontFamily },
        },
        paper_bgcolor: "rgba(0,0,0,0)",
        plot_bgcolor: "rgba(0,0,0,0)",
        font: { color: "#AEB6D6", family: appFontFamily },
        // Navy hover tooltips replace Plotly's default yellow/grey boxes for
        // both bar-hover and line/threshold-hover.
        hoverlabel: {
          bgcolor: "#0A0C1F",
          bordercolor: "#635BFF",
          font: { family: appFontFamily, color: "#EDF0FF", size: 12 },
        },
      };

      const config: PlotlyConfig = {
        // Hide the junky Plotly modebar (camera/zoom/pan/home icons).
        displayModeBar: false,
        responsive: true,
      };

      plotlyRef.current.newPlot(chartRef.current, plotData, layout, config);

      // Add hover and click event handlers for bars
      if (chartRef.current) {
        const chartElement = chartRef.current as unknown as PlotlyElement;

        // Helper function to get darker color
        const getDarkerColor = (color: string): string => {
          if (color === "#34D399") return "#059669"; // darker emerald
          if (color === "#FB7185") return "#E11D48"; // darker rose
          if (color === "#635BFF") return "#4B45D0"; // darker indigo
          return color;
        };

        // Helper function to restore original colors
        const restoreColors = () => {
          if (
            !originalColorsRef.current ||
            !plotlyRef.current ||
            !chartRef.current
          )
            return;

          const update: Record<string, unknown> = {};
          if (Array.isArray(originalColorsRef.current)) {
            // Pass-Through mode: regenerate colors from data values to ensure correctness
            // This ensures colors match the data order exactly
            const restoredColors = data.values.map((val) =>
              val >= 0 ? "#34D399" : "#FB7185",
            );
            update["marker.color"] = [restoredColors];
            // Update the ref to match what we just restored
            originalColorsRef.current = [...restoredColors];
          } else {
            // Smurfing mode: restore single color (create array for all bars)
            const singleColor = originalColorsRef.current as string;
            update["marker.color"] = [
              new Array(data.values.length).fill(singleColor),
            ];
          }

          // Use restyle with trace index 0 (the bar trace)
          if (chartRef.current && plotlyRef.current) {
            plotlyRef.current.restyle(chartRef.current, update, 0);
          }
        };

        // Hover event handler
        chartElement.on("plotly_hover", (eventData: PlotlyEventData) => {
          if (eventData.points && eventData.points.length > 0) {
            const point = eventData.points[0];
            // Only handle bar traces
            if (point.data.type === "bar" && point.pointNumber !== undefined) {
              const pointIndex = point.pointNumber;
              let currentColor: string | null = null;

              if (Array.isArray(originalColorsRef.current)) {
                // Pass-Through mode: get color for specific bar
                currentColor = originalColorsRef.current[pointIndex];
              } else if (originalColorsRef.current) {
                // Smurfing mode: all bars have same color
                currentColor = originalColorsRef.current as string;
              }

              if (currentColor) {
                const darkerColor = getDarkerColor(currentColor);
                const update: Record<string, unknown> = {};

                if (Array.isArray(originalColorsRef.current)) {
                  // For Pass-Through: update specific bar color
                  const newColors = [...originalColorsRef.current];
                  newColors[pointIndex] = darkerColor;
                  update["marker.color"] = [newColors];
                } else {
                  // For Smurfing: create array with darker color for hovered bar only
                  const newColors = new Array(data.values.length).fill(
                    originalColorsRef.current,
                  );
                  newColors[pointIndex] = darkerColor;
                  update["marker.color"] = [newColors];
                }

                if (chartRef.current && plotlyRef.current) {
                  plotlyRef.current.restyle(chartRef.current, update, 0);
                }
              }
            }
          }
        });

        // Unhover event handler - restore original colors
        chartElement.on("plotly_unhover", () => {
          restoreColors();
        });

        // Click event handler for bars
        if (onBarClick) {
          chartElement.on("plotly_click", (eventData: PlotlyEventData) => {
            // Only trigger for bar traces (not line traces)
            if (eventData.points && eventData.points.length > 0) {
              const point = eventData.points[0];
              // Check if it's a bar trace (trace type is "bar")
              if (point.data.type === "bar") {
                // If using normalized x values, map back to original label
                let label: string | number = point.x;
                if (isByTransactionMode && typeof point.x === "number") {
                  // Find the closest index in xValues array
                  const xPos = point.x;
                  let closestIndex = 0;
                  let minDiff = Infinity;
                  xValues.forEach((xVal, index) => {
                    if (typeof xVal === "number") {
                      const diff = Math.abs(xVal - xPos);
                      if (diff < minDiff) {
                        minDiff = diff;
                        closestIndex = index;
                      }
                    }
                  });
                  label = data.labels[closestIndex];
                }
                const value = point.y;
                onBarClick(String(label), value);
              }
            }
          });
        }
      }
    };

    loadPlotly();

    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps
      const currentChart = chartRef.current;
      if (currentChart && plotlyRef.current) {
        plotlyRef.current.purge(currentChart);
      }
    };
  }, [data, title, threshold, mode, onBarClick]);

  // Re-fit Plotly whenever the plot box changes size (sidebar, tabs, cards).
  useEffect(() => {
    const el = chartRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      if (
        plotlyRef.current?.Plots &&
        el.clientWidth > 0 &&
        el.clientHeight > 0
      ) {
        plotlyRef.current.Plots.resize(el);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="flex w-full min-w-0 flex-col" style={{ height }}>
      {mode === GraphMode.SMURFING && (
        <div className="mb-3 flex shrink-0 items-center justify-start gap-3">
          <label
            htmlFor="threshold-input"
            className="text-sm font-medium text-fg"
          >
            Current Transaction Threshold:
          </label>
          <input
            id="threshold-input"
            type="number"
            value={threshold}
            onChange={(e) => {
              const value = parseFloat(e.target.value);
              if (!isNaN(value) && value >= 0) {
                setThreshold(value);
              }
            }}
            className="px-3 py-1 text-sm text-fg bg-white/[0.02] border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-[#635BFF]/50 w-32"
            min="0"
            step="1000"
          />
        </div>
      )}
      <div ref={chartRef} className="min-h-0 w-full flex-1" />
    </div>
  );
}
