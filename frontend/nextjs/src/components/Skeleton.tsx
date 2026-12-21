interface SkeletonProps {
  className?: string;
}

/** Pulsing placeholder block. Size it with className so it matches the final content. */
export function Skeleton({ className = "" }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-white/[0.06] ${className}`}
    />
  );
}

function CardSkeleton({ height }: { height: string }) {
  return (
    <div className="rounded-2xl border border-line bg-[#07091A] p-6">
      <Skeleton className="h-5 w-48 mb-2" />
      <Skeleton className="h-4 w-72 mb-6" />
      <Skeleton className={`w-full ${height}`} />
    </div>
  );
}

function HeaderSkeleton() {
  return (
    <div className="mb-6 flex items-center justify-between">
      <div>
        <Skeleton className="h-9 w-56 mb-2" />
        <Skeleton className="h-5 w-80" />
      </div>
      <Skeleton className="h-11 w-11" />
    </div>
  );
}

export function ClientPageSkeleton() {
  return (
    <div className="p-8 max-w-[1600px] mx-auto" role="status" aria-label="Loading client">
      <HeaderSkeleton />
      <div className="rounded-2xl border border-line bg-[#07091A] p-8 mb-8">
        <Skeleton className="h-7 w-40 mb-2" />
        <Skeleton className="h-4 w-56 mb-6" />
        <div className="grid grid-cols-3 gap-8">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-5">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-6 mb-6">
        <CardSkeleton height="h-[380px]" />
        <CardSkeleton height="h-[380px]" />
      </div>
      <CardSkeleton height="h-[300px]" />
    </div>
  );
}

export function AlertPanelSkeleton() {
  return (
    <div role="status" aria-label="Loading alert">
      <div className="rounded-2xl border border-line bg-white/[0.02] p-6 mb-6">
        <Skeleton className="h-6 w-40 mb-2" />
        <Skeleton className="h-4 w-64 mb-4" />
        <Skeleton className="h-[88px] w-full" />
      </div>
      <CardSkeleton height="h-[420px]" />
    </div>
  );
}

interface TableRowsSkeletonProps {
  rows: number;
  /** Tailwind width class for each column, in order. */
  columnWidths: readonly string[];
  /** Index of the column that renders a pill (status-like cell), if any. */
  pillColumn?: number;
}

/**
 * Skeleton body rows for a table. Render inside a <tbody>.
 * Cells use the same padding as real rows, and a pill cell is 32px tall,
 * so row height matches the loaded table and nothing shifts on load.
 */
export function TableRowsSkeleton({ rows, columnWidths, pillColumn }: TableRowsSkeletonProps) {
  return (
    <>
      {Array.from({ length: rows }, (_, rowIndex) => (
        <tr key={rowIndex} aria-hidden="true">
          {columnWidths.map((width, colIndex) => (
            <td key={colIndex} className="px-6 py-4">
              {colIndex === pillColumn ? (
                <Skeleton className={`h-8 ${width} rounded-full`} />
              ) : (
                <Skeleton className={`h-5 ${width}`} />
              )}
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

const OVERLAY_PROFILE_FIELDS = 5;
const OVERLAY_TABLE_ROWS = 5;

function ProfileFieldSkeleton() {
  return (
    <div className="mb-4">
      <Skeleton className="h-4 w-28 mb-2" />
      <Skeleton className="h-5 w-40" />
    </div>
  );
}

/** Placeholder for AlertDetailOverlay body: profile, three charts, related alerts table. */
export function AlertOverlayBodySkeleton() {
  return (
    <div className="p-6 space-y-6" role="status" aria-label="Loading client data">
      <div className="bg-white/[0.02] rounded-lg p-6">
        <Skeleton className="h-6 w-40 mb-4" />
        <div className="grid grid-cols-2 gap-6">
          <div>
            {Array.from({ length: OVERLAY_PROFILE_FIELDS }, (_, i) => (
              <ProfileFieldSkeleton key={i} />
            ))}
          </div>
          <div>
            {Array.from({ length: OVERLAY_PROFILE_FIELDS }, (_, i) => (
              <ProfileFieldSkeleton key={i} />
            ))}
          </div>
        </div>
      </div>

      <div>
        <Skeleton className="h-6 w-56 mb-4" />
        <div className="grid grid-cols-2 gap-6 mb-6">
          <div className="bg-[#07091A] rounded-lg border border-line p-6">
            <Skeleton className="h-5 w-40 mb-2" />
            <Skeleton className="h-4 w-64 mb-4" />
            <Skeleton className="h-[250px] w-full" />
          </div>
          <div className="bg-[#07091A] rounded-lg border border-line p-6">
            <Skeleton className="h-5 w-40 mb-2" />
            <Skeleton className="h-4 w-64 mb-4" />
            <Skeleton className="h-[250px] w-full" />
          </div>
        </div>
        <div className="bg-[#07091A] rounded-lg border border-line p-6">
          <Skeleton className="h-5 w-40 mb-2" />
          <Skeleton className="h-4 w-64 mb-4" />
          <Skeleton className="h-[300px] w-full" />
        </div>
      </div>

      <div>
        <Skeleton className="h-6 w-48 mb-4" />
        <div className="bg-[#07091A] rounded-lg border border-line overflow-hidden">
          <table className="w-full">
            <tbody className="divide-y divide-[color:var(--line)]">
              <TableRowsSkeleton
                rows={OVERLAY_TABLE_ROWS}
                columnWidths={["w-20", "w-24", "w-32", "w-24", "w-20"]}
                pillColumn={4}
              />
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
