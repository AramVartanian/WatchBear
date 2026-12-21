"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import DateRangePicker from "@/components/DateRangePicker";
import CustomSelect from "@/components/CustomSelect";
import StatusDropdown from "@/components/StatusDropdown";
import { Skeleton, TableRowsSkeleton } from "@/components/Skeleton";
import type { AlertRow, AlertsPage, RuleOption } from "@/lib/alertTypes";

interface AlertsTableProps {
  clientId?: string | null; // If provided, filter alerts by this client
  showClientColumn?: boolean; // Whether to show the Client ID column
  title?: string;
  showFilters?: boolean;
  initialPageSize?: number;
  // Optional controlled date filter state
  dateStart?: string;
  dateEnd?: string;
  onDateStartChange?: (date: string) => void;
  onDateEndChange?: (date: string) => void;
  // Optional callback when alert is clicked
  onAlertClick?: (alertId: number, clientId: number) => void;
}

const number_of_entries = 20;

/** Fetches the rules for the type filter. Returns an empty list on failure. */
async function loadRuleOptions(): Promise<RuleOption[]> {
  try {
    const res = await fetch(`/api/rules`);
    const data = await res.json();
    // Handle both response formats: { rules: [...] } or [...]
    return Array.isArray(data) ? data : (data.rules || []);
  } catch (err) {
    console.error("Error fetching rules:", err);
    return [];
  }
}
const SKELETON_ROW_COUNT = 8;

export default function AlertsTable({
  clientId = null,
  showClientColumn = true,
  title = "AML Alerts",
  showFilters = true,
  initialPageSize = number_of_entries,
  dateStart: externalDateStart,
  dateEnd: externalDateEnd,
  onDateStartChange,
  onDateEndChange,
  onAlertClick,
}: AlertsTableProps) {
  const router = useRouter();
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [statusFilter, setStatusFilter] = useState(0);
  const [ruleFilter, setRuleFilter] = useState(0);
  const [page, setPage] = useState(1);
  const [totalEntries, setTotalEntries] = useState(1);
  const [shownEntries, setShownEntries] = useState(initialPageSize);
  const [rules, setRules] = useState<RuleOption[]>([]);
  const [internalDateStart, setInternalDateStart] = useState<string>("");
  const [internalDateEnd, setInternalDateEnd] = useState<string>("");
  const [sortColumn, setSortColumn] = useState<'timestamp' | 'amount' | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  // hasLoaded: first response received (until then show skeleton rows).
  // isFetching: a refetch is in flight (keep old rows visible, dimmed).
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isFetching, setIsFetching] = useState(false);

  // Use controlled state if provided, otherwise use internal state
  const dateStart = externalDateStart !== undefined ? externalDateStart : internalDateStart;
  const dateEnd = externalDateEnd !== undefined ? externalDateEnd : internalDateEnd;

  const setDateStart = (value: string) => {
    if (onDateStartChange) onDateStartChange(value);
    else setInternalDateStart(value);
  };

  const setDateEnd = (value: string) => {
    if (onDateEndChange) onDateEndChange(value);
    else setInternalDateEnd(value);
  };

  const totalPages = Math.ceil(totalEntries / initialPageSize);

  // Column widths for the skeleton rows, matching the real columns in order.
  const skeletonColumnWidths = [
    "w-40",
    ...(showClientColumn ? ["w-24"] : []),
    "w-32",
    "w-64",
    "w-24",
    "w-24",
  ];

  const handleSort = (column: 'timestamp' | 'amount') => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('desc');
    }
    setPage(1);
  };

  // Reset to the first page when a filter changes (adjusted during render, not in an effect).
  const filterKey = `${statusFilter}|${ruleFilter}|${dateStart}|${dateEnd}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (prevFilterKey !== filterKey) {
    setPrevFilterKey(filterKey);
    setPage(1);
  }

  useEffect(() => {
    // Refetch whenever a filter, sort or page changes. A response from a
    // superseded request is dropped so the table never shows stale rows.
    let isCurrent = true;

    const loadAlerts = async () => {
      setIsFetching(true);
      try {
        const params = new URLSearchParams({
          page: page.toString(),
          number_of_entries: initialPageSize.toString(),
        });

        if (statusFilter != 0) params.append("status", statusFilter.toString());
        if (ruleFilter != 0) params.append("rule", ruleFilter.toString());
        if (dateStart) params.append("date_start", dateStart);
        if (dateEnd) params.append("date_end", dateEnd);
        if (sortColumn) {
          params.append("sort_by", sortColumn);
          params.append("sort_direction", sortDirection);
        }
        if (clientId) {
          // Extract numeric ID from "CLI000001" format
          params.append("client_id", clientId.replace(/\D/g, ""));
        }

        const res = await fetch(`/api/alerts?${params}`);
        const data: AlertsPage = await res.json();
        if (!isCurrent) return;
        setAlerts(data.alerts);
        setShownEntries(data.alerts.length);
        setTotalEntries(data.totalEntries);
      } catch (err) {
        console.error("Error fetching alerts:", err);
      } finally {
        if (isCurrent) {
          setIsFetching(false);
          setHasLoaded(true);
        }
      }
    };

    loadAlerts();
    return () => {
      isCurrent = false;
    };
  }, [
    page,
    sortColumn,
    sortDirection,
    statusFilter,
    ruleFilter,
    dateStart,
    dateEnd,
    clientId,
    initialPageSize,
  ]);

  useEffect(() => {
    // Fetch rules on mount
    let isCurrent = true;
    loadRuleOptions().then((loaded) => {
      if (isCurrent) setRules(loaded);
    });
    return () => {
      isCurrent = false;
    };
  }, []);

  const generatePageNumbers = () => {
    const pages = [];
    const maxVisible = 5;

    if (totalPages <= maxVisible + 2) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      if (page <= 3) {
        for (let i = 1; i <= maxVisible; i++) {
          pages.push(i);
        }
        pages.push("end");
        pages.push(totalPages);
      } else if (page >= totalPages - 2) {
        pages.push(1);
        pages.push("start");
        for (let i = totalPages - maxVisible + 1; i <= totalPages; i++) {
          pages.push(i);
        }
      } else {
        pages.push(1);
        pages.push("start");
        for (let i = page - 1; i <= page + 1; i++) {
          pages.push(i);
        }
        pages.push("end");
        pages.push(totalPages);
      }
    }
    return pages;
  };

  return (
    <div className="bg-[#07091A] rounded-lg shadow-sm">
      <div className="p-6 border-b border-line">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-2xl font-bold text-fg">{title}</h2>
            {!clientId && (
              <div className="text-sm text-green-600 mt-1">
                Last update <span className="font-medium">5 minutes ago</span>
              </div>
            )}
          </div>

          {showFilters && (
            <div className="flex items-end gap-3">
              <DateRangePicker
                startDate={dateStart}
                endDate={dateEnd}
                onStartDateChange={setDateStart}
                onEndDateChange={setDateEnd}
                onClear={() => {
                  setDateStart("");
                  setDateEnd("");
                }}
              />

              <div className="flex flex-col">
                <label className="text-xs text-muted font-medium mb-1">Alert Type</label>
                <CustomSelect
                  className="[&>button]:h-10"
                  value={ruleFilter}
                  onChange={(value) => setRuleFilter(value as number)}
                  options={[
                    { value: 0, label: 'All Types' },
                    ...(Array.isArray(rules) ? rules.map((rule) => ({
                      value: rule.id,
                      label: rule.name,
                    })) : []),
                  ]}
                />
              </div>

              <div className="flex flex-col">
                <label className="text-xs text-muted font-medium mb-1">Status</label>
                <CustomSelect
                  className="[&>button]:h-10"
                  value={statusFilter}
                  onChange={(value) => setStatusFilter(value as number)}
                  options={[
                    { value: 0, label: "All" },
                    { value: 1, label: "New" },
                    { value: 2, label: "Escalated" },
                    { value: 3, label: "False Positive"},
                    { value: 4, label: "Resolved"},
                  ]}
                />
              </div>

              <div className="flex flex-col">
                <label className="text-xs font-medium mb-1 block invisible select-none" aria-hidden>Reset</label>
                <button
                  onClick={() => {
                    setDateStart("");
                    setDateEnd("");
                    setRuleFilter(0);
                    setStatusFilter(0);
                    setPage(1);
                  }}
                  className="h-10 px-4 text-xs font-medium text-muted bg-white/[0.04] border border-line rounded-lg hover:bg-white/[0.08] hover:text-[#C7D2FE] hover:border-[#635BFF]/40 transition-colors flex items-center gap-1.5"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Reset
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-white/[0.02] border-b border-line">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-muted ">
                Rule
              </th>
              {showClientColumn && (
                <th className="px-6 py-3 text-left text-xs font-medium text-muted ">
                  Client ID
                </th>
              )}
              <th
                className="px-6 py-3 text-left text-xs font-medium text-muted  cursor-pointer hover:bg-white/[0.06]"
                onClick={() => handleSort('amount')}
              >
                <div className="flex items-center gap-2">
                  Amount in CHF
                  <svg className={`w-4 h-4 transition-opacity ${sortColumn === 'amount' ? 'opacity-100' : 'opacity-30'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    {sortDirection === 'desc' && sortColumn === 'amount' ? (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    ) : (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                    )}
                  </svg>
                </div>
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-muted ">
                Remark
              </th>
              <th
                className="px-6 py-3 text-left text-xs font-medium text-muted  cursor-pointer hover:bg-white/[0.06]"
                onClick={() => handleSort('timestamp')}
              >
                <div className="flex items-center gap-2">
                  Date
                  <svg className={`w-4 h-4 transition-opacity ${sortColumn === 'timestamp' ? 'opacity-100' : 'opacity-30'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    {sortDirection === 'desc' && sortColumn === 'timestamp' ? (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    ) : (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                    )}
                  </svg>
                </div>
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-muted ">
                Status
              </th>
            </tr>
          </thead>
          <tbody
            aria-busy={!hasLoaded || isFetching}
            className={`bg-[#07091A] divide-y divide-[color:var(--line)] transition-opacity duration-200 ${
              hasLoaded && isFetching ? "opacity-50" : "opacity-100"
            }`}
          >
            {!hasLoaded && (
              <TableRowsSkeleton
                rows={SKELETON_ROW_COUNT}
                columnWidths={skeletonColumnWidths}
                pillColumn={skeletonColumnWidths.length - 1}
              />
            )}
            {hasLoaded && alerts.map((alert) => (
              <tr
                key={alert.alert_id}
                className="hover:bg-white/[0.06] cursor-pointer transition-colors"
                onClick={() => {
                  if (onAlertClick) {
                    onAlertClick(alert.alert_id, alert.client_id);
                  } else {
                    router.push(`/client/${alert.client_id}?alert_id=${alert.alert_id}&view=alert`);
                  }
                }}
              >
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-fg">
                  {alert.rule_name
                    ?.replace(/_/g, ' ')
                    .replace(/\b\w/g, (l: string) => l.toUpperCase())}
                </td>

                {showClientColumn && (
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-fg">
                    Client{alert.client_id}
                  </td>
                )}

                <td className="px-6 py-4 whitespace-nowrap text-sm text-fg">
                  {alert?.total_amount_received ? (
                    <span className="relative group cursor-help inline-block">
                      <span className="font-medium">{alert.total_amount_received.toLocaleString()}</span>
                      <span className="text-muted mx-1">/</span>
                      <span className="font-medium">{alert.total_amount_sent?.toLocaleString()}</span>
                      <span className="invisible group-hover:visible opacity-0 group-hover:opacity-100 absolute z-[100] bg-[#0A0C1F] border border-[#635BFF]/25 shadow-2xl rounded-xl py-3 px-4 bottom-full left-1/2 transform -translate-x-1/2 mb-3 whitespace-nowrap pointer-events-none transition-all duration-200">
                        <div className="mono-label text-muted mb-2">Money Streams</div>
                        <div className="flex items-center gap-3 text-sm">
                          <div className="flex items-center gap-1.5">
                            <div className="w-2 h-2 rounded-full" style={{ background: '#34D399' }}></div>
                            <span className="font-semibold" style={{ color: '#34D399' }}>Incoming</span>
                          </div>
                          <span className="text-muted">/</span>
                          <div className="flex items-center gap-1.5">
                            <div className="w-2 h-2 rounded-full" style={{ background: '#FB7185' }}></div>
                            <span className="font-semibold" style={{ color: '#FB7185' }}>Outgoing</span>
                          </div>
                        </div>
                        <span className="absolute top-full left-1/2 transform -translate-x-1/2 -mt-[2px]">
                          <svg width="18" height="8" viewBox="0 0 18 8" style={{ color: '#0A0C1F' }}>
                            <path d="M9 8L0 0h18z" fill="currentColor" />
                          </svg>
                        </span>
                      </span>
                    </span>
                  ) : (
                    alert?.amount_chf ?? "-"
                  )}
                </td>

                <td className="px-6 py-4 text-sm text-muted">
                  {alert.summary ?? alert?.evidence_json?.rationale ?? "-"}
                </td>

                <td className="px-6 py-4 whitespace-nowrap text-sm text-muted">
                  {(() => {
                    const timestamp = alert.window_end ?? alert?.date;
                    if (!timestamp) return "-";
                    try {
                      const date = new Date(timestamp);
                      return date.toLocaleDateString('en-GB', {
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit'
                      });
                    } catch {
                      return timestamp;
                    }
                  })()}
                </td>

                <td
                  className="px-6 py-4 whitespace-nowrap"
                  onClick={(e) => e.stopPropagation()}
                >
                  <StatusDropdown
                    alertId={alert.alert_id}
                    currentStatus={alert.status}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="px-6 py-4 border-t border-line flex items-center justify-between">
        <div className="text-sm text-muted">
          {hasLoaded ? (
            <>Showing {shownEntries} entries of {totalEntries} entries</>
          ) : (
            <Skeleton className="h-5 w-56" />
          )}
        </div>
        {!hasLoaded && <Skeleton className="h-[34px] w-44" />}
        <div className={`flex gap-1 ${hasLoaded ? "" : "hidden"}`}>
          <button
            className={`px-3 py-1 border rounded ${
              page === 1 ? "opacity-50 cursor-not-allowed" : "hover:bg-white/[0.06]"
            }`}
            onClick={() => page > 1 && setPage(page - 1)}
            disabled={page === 1}
          >
            &lt;
          </button>

          {generatePageNumbers().map((p, idx) =>
            p === "start" || p === "end" || p === "mid" ? (
              <span key={`ellipsis-${idx}`} className="px-3 py-1">
                ...
              </span>
            ) : (
              <button
                key={p}
                onClick={() => setPage(p as number)}
                className={`px-3 py-1 border rounded ${
                  p === page ? "bg-purple-600 text-white" : "hover:bg-white/[0.06]"
                }`}
              >
                {p}
              </button>
            )
          )}

          <button
            className={`px-3 py-1 border rounded ${
              page === totalPages ? "opacity-50 cursor-not-allowed" : "hover:bg-white/[0.06]"
            }`}
            onClick={() => page < totalPages && setPage(page + 1)}
            disabled={page === totalPages}
          >
            &gt;
          </button>
        </div>
      </div>
    </div>
  );
}
