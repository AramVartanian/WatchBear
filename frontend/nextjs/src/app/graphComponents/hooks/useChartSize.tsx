"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export type ChartSize = { width: number; height: number };

/**
 * Measures an element's content box with a ResizeObserver. Returns null until
 * the first non-empty measurement so callers can show a skeleton instead of a
 * wrongly sized chart.
 */
export function useChartSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState<ChartSize | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const update = () => {
      const width = Math.floor(el.clientWidth);
      const height = Math.floor(el.clientHeight);
      if (width <= 0 || height <= 0) return;
      setSize((prev) =>
        prev && prev.width === width && prev.height === height
          ? prev
          : { width, height },
      );
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    // Safety net for charts mounted inside a hidden (display: none) tab:
    // visibility flips fire the IntersectionObserver even if no resize is seen.
    const io = new IntersectionObserver(update);
    io.observe(el);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  return [ref, size] as const;
}

type ChartFrameProps = {
  /** Total height of the card body in px (legend included). */
  height: number;
  legend?: ReactNode;
  loading?: boolean;
  /** Grow to fill a flex-column parent; `height` becomes the minimum. */
  fill?: boolean;
  children: (size: ChartSize) => ReactNode;
};

/**
 * One wrapper for every chart: fixed height, width follows the container,
 * the plot gets exactly the space left after the legend. Skeleton while the
 * container is unmeasured or data is loading, same size, no layout jump.
 */
export function ChartFrame({
  height,
  legend,
  loading = false,
  fill = false,
  children,
}: ChartFrameProps) {
  const [plotRef, size] = useChartSize<HTMLDivElement>();
  const showSkeleton = loading || size === null;

  return (
    <div
      className={`flex w-full min-w-0 flex-col overflow-hidden ${fill ? "flex-1" : ""}`}
      style={fill ? { minHeight: height } : { height }}
    >
      {legend ? <div className="mb-2 shrink-0">{legend}</div> : null}
      <div ref={plotRef} className="relative min-h-0 flex-1">
        {size && !loading ? (
          <div className="absolute inset-0">{children(size)}</div>
        ) : null}
        {showSkeleton ? <ChartSkeleton /> : null}
      </div>
    </div>
  );
}

export function ChartSkeleton() {
  return (
    <div
      className="absolute inset-0 flex flex-col justify-end gap-2"
      aria-hidden="true"
    >
      <div className="h-full w-full animate-pulse rounded-lg bg-white/[0.04]" />
      <div className="h-3 w-full animate-pulse rounded bg-white/[0.04]" />
    </div>
  );
}

export function ChartEmpty({ height }: { height: number }) {
  return (
    <div
      className="flex w-full items-center justify-center text-sm text-muted"
      style={{ height }}
    >
      No data available for selected time range
    </div>
  );
}
