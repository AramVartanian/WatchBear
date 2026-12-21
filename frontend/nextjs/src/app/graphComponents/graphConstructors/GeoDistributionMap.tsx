"use client";

import { useMemo, useState } from "react";
import * as d3 from "d3";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import ChartSkeleton from "./ChartSkeleton";
import { useElementWidth } from "./useElementWidth";

export type GeoMetric = "amount" | "count";

export interface GeoStat {
  name: string;
  count: number;
  amount: number;
}

interface GeoDistributionMapProps {
  countries: FeatureCollection<Geometry, { name: string }>;
  stats: GeoStat[];
  metric: GeoMetric;
  /** Country names marked as high risk (drawn with a rose outline) */
  flaggedNames?: string[];
  onCountryClick?: (countryName: string) => void;
  /** Number of countries in the ranked list */
  topN?: number;
  /** Countries to emphasise (linked hover from other charts); others are dimmed */
  activeCountries?: ReadonlySet<string> | null;
  /** Fired when a country is hovered or focused on the map or in the list */
  onHoverCountry?: (countryName: string | null) => void;
}

const LAND = "#1E2352";
const LAND_STROKE = "rgb(255 255 255 / 0.12)";
const ROSE = "#FB7185";
const SCALE_STOPS = ["#3D3B9C", "#635BFF", "#9E7AFF", "#D3C4FF"];
const FALLBACK_HEIGHT = 250;
const DIM_OPACITY = 0.3;
const MAP_ASPECT_FALLBACK = 0.5;

const scaleInterpolator = d3.interpolateRgbBasis(SCALE_STOPS);
const gradientCss = `linear-gradient(90deg, ${SCALE_STOPS.join(", ")})`;

function pick(s: GeoStat, metric: GeoMetric): number {
  return metric === "amount" ? s.amount : s.count;
}

function formatValue(stat: GeoStat, metric: GeoMetric): string {
  return metric === "amount"
    ? `CHF ${stat.amount.toLocaleString("en-CH", { maximumFractionDigits: 0 })}`
    : `${stat.count} ${stat.count === 1 ? "transaction" : "transactions"}`;
}

function formatScaleEnd(value: number, metric: GeoMetric): string {
  return metric === "amount"
    ? `CHF ${Math.round(value).toLocaleString("en-CH")}`
    : String(Math.round(value));
}

export default function GeoDistributionMap({
  countries,
  stats,
  metric,
  flaggedNames = [],
  onCountryClick,
  topN = 8,
  activeCountries = null,
  onHoverCountry,
}: GeoDistributionMapProps) {
  const [wrapRef, width] = useElementWidth<HTMLDivElement>();
  const [hovered, setHovered] = useState<string | null>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);

  const statByName = useMemo(
    () => new Map(stats.map((s) => [s.name, s])),
    [stats]
  );
  const flagged = useMemo(() => new Set(flaggedNames), [flaggedNames]);

  const valueOf = (s: GeoStat) => pick(s, metric);
  const maxValue = Math.max(1, ...stats.map(valueOf));
  const minValue = Math.min(maxValue, ...stats.map(valueOf));

  const color = (value: number) =>
    scaleInterpolator(Math.pow(Math.max(0, value) / maxValue, 0.55));

  const layout = useMemo(() => {
    if (width <= 0) return null;
    const land: FeatureCollection<Geometry, { name: string }> = {
      type: "FeatureCollection",
      features: countries.features.filter(
        (f) => f.properties.name !== "Antarctica"
      ),
    };
    const sphere = { type: "Sphere" } as d3.GeoPermissibleObjects;
    const projection = d3.geoEqualEarth().fitWidth(width, sphere);
    const path = d3.geoPath(projection);
    // Crop the empty polar bands so the map fills the card top to bottom.
    const top = Math.floor(projection([0, 84])?.[1] ?? 0);
    const bottom = Math.ceil(projection([0, -57])?.[1] ?? width * MAP_ASPECT_FALLBACK);
    const height = Math.max(1, bottom - top);
    const shapes = land.features.map((f: Feature<Geometry, { name: string }>) => ({
      name: f.properties.name,
      d: path(f) ?? "",
    }));
    return { height, top, shapes };
  }, [countries, width]);

  const ranked = useMemo(
    () =>
      [...stats]
        .sort((a, b) => pick(b, metric) - pick(a, metric))
        .slice(0, topN),
    [stats, metric, topN]
  );
  const rankedMax = ranked.length > 0 ? valueOf(ranked[0]) : 1;

  const hoveredStat = hovered ? statByName.get(hovered) : undefined;

  const trackPointer = (e: React.MouseEvent) => {
    const box = wrapRef.current?.getBoundingClientRect();
    if (!box) return;
    setPointer({ x: e.clientX - box.left, y: e.clientY - box.top });
  };

  // Draw flagged countries last so their outline sits above neighbours.
  const orderedShapes = layout
    ? [...layout.shapes].sort(
        (a, b) => Number(flagged.has(a.name)) - Number(flagged.has(b.name))
      )
    : [];

  return (
    <div className="@container w-full">
     <div className="grid gap-6 @3xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="min-w-0">
      <div ref={wrapRef} className="relative w-full">
        {layout ? (
          <svg
            width={width}
            height={layout.height}
            viewBox={`0 ${layout.top} ${width} ${layout.height}`}
            role="img"
            aria-label="Map of counterparty activity by country"
            style={{ display: "block" }}
            onMouseLeave={() => {
              setHovered(null);
              setPointer(null);
              onHoverCountry?.(null);
            }}
          >
            {orderedShapes.map((shape) => {
              const stat = statByName.get(shape.name);
              const isFlagged = flagged.has(shape.name);
              const isHover = hovered === shape.name;
              const hasActivity = Boolean(stat);
              const isActive = activeCountries?.has(shape.name) ?? false;
              const isDimmed =
                activeCountries !== null && !isActive && (hasActivity || isFlagged);
              const fill = stat ? color(valueOf(stat)) : isFlagged ? "rgb(251 113 133 / 0.18)" : LAND;
              return (
                <path
                  key={shape.name}
                  d={shape.d}
                  fill={fill}
                  stroke={isFlagged ? ROSE : (isHover || isActive) && hasActivity ? "rgb(255 255 255 / 0.7)" : LAND_STROKE}
                  strokeWidth={isFlagged || ((isHover || isActive) && hasActivity) ? 1.25 : 0.5}
                  strokeLinejoin="round"
                  style={{
                    cursor: hasActivity && onCountryClick ? "pointer" : "default",
                    opacity: isDimmed ? DIM_OPACITY : 1,
                    transition: "fill 140ms ease, opacity 150ms ease-out",
                  }}
                  onMouseEnter={() => {
                    if (!stat && !isFlagged) return;
                    setHovered(shape.name);
                    if (stat) onHoverCountry?.(shape.name);
                  }}
                  onMouseMove={trackPointer}
                  onMouseLeave={() => {
                    setHovered(null);
                    onHoverCountry?.(null);
                  }}
                  onClick={() => stat && onCountryClick?.(shape.name)}
                />
              );
            })}
          </svg>
        ) : (
          <ChartSkeleton height={FALLBACK_HEIGHT} label="Loading map" />
        )}

        {hovered && pointer && (
          <div
            className="pointer-events-none absolute z-10 rounded-lg border px-3 py-2 text-xs shadow-[0_8px_30px_rgba(0,0,0,0.5)]"
            style={{
              left: Math.min(Math.max(8, pointer.x + 12), Math.max(8, width - 190)),
              top: Math.max(8, pointer.y - 56),
              background: "#0A0C1F",
              borderColor: "rgba(148,140,255,0.22)",
              color: "#EDF0FF",
            }}
          >
            <div className="font-medium">{hovered}</div>
            <div className="mt-0.5 tabular-nums text-[#C7D2FE]">
              {hoveredStat ? formatValue(hoveredStat, metric) : "No activity in this alert"}
            </div>
            {flagged.has(hovered) && (
              <div className="mt-0.5" style={{ color: ROSE }}>
                High risk
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
        <div className="flex items-center gap-2">
          <span className="tabular-nums">{formatScaleEnd(minValue, metric)}</span>
          <span
            className="h-2 w-28 rounded-full"
            style={{ background: gradientCss }}
            aria-hidden
          />
          <span className="tabular-nums">{formatScaleEnd(maxValue, metric)}</span>
        </div>
        <span className="inline-flex items-center gap-2">
          <span
            className="h-3 w-3 rounded-[3px] border"
            style={{ borderColor: ROSE, background: "rgb(251 113 133 / 0.18)" }}
            aria-hidden
          />
          High risk
        </span>
      </div>

      </div>

      {ranked.length > 0 && (
        <ol className="min-w-0 space-y-1 @3xl:pt-1">
          {ranked.map((s, i) => (
            <li
              key={s.name}
              style={{
                opacity:
                  activeCountries !== null && !activeCountries.has(s.name) ? DIM_OPACITY : 1,
                transition: "opacity 150ms ease-out",
              }}
            >
              <button
                type="button"
                onClick={() => onCountryClick?.(s.name)}
                onMouseEnter={() => {
                  setHovered(s.name);
                  onHoverCountry?.(s.name);
                }}
                onMouseLeave={() => {
                  setHovered(null);
                  onHoverCountry?.(null);
                }}
                onFocus={() => onHoverCountry?.(s.name)}
                onBlur={() => onHoverCountry?.(null)}
                className="grid w-full grid-cols-[1.25rem_minmax(0,1fr)_8.5rem] items-center gap-x-3 rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/60"
              >
                <span className="text-xs tabular-nums text-muted">{i + 1}</span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-fg">{s.name}</span>
                    {flagged.has(s.name) && (
                      <span
                        className="inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[11px] leading-none"
                        style={{ background: "rgb(251 113 133 / 0.14)", color: ROSE }}
                      >
                        High risk
                      </span>
                    )}
                  </span>
                  <span className="mt-1 block h-1 overflow-hidden rounded-full bg-white/[0.06]">
                    <span
                      className="block h-full rounded-full"
                      style={{
                        width: `${Math.max(4, (valueOf(s) / rankedMax) * 100)}%`,
                        background: color(valueOf(s)),
                      }}
                    />
                  </span>
                </span>
                <span className="text-right text-[#C7D2FE] tabular-nums">
                  {formatValue(s, metric)}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
     </div>
    </div>
  );
}
