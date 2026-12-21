"use client";

type ChartSkeletonProps = {
  /** Fixed pixel height so the skeleton occupies the same space as the chart */
  height: number;
  className?: string;
  label?: string;
};

/** Same-size placeholder shown while a chart measures its container or loads data. */
export default function ChartSkeleton({
  height,
  className = "",
  label = "Loading chart",
}: ChartSkeletonProps) {
  return (
    <div
      role="status"
      aria-label={label}
      className={`w-full animate-pulse rounded-xl border border-white/[0.08] bg-white/[0.03] ${className}`}
      style={{ height }}
    />
  );
}
