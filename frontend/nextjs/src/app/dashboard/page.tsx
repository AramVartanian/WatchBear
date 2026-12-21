"use client";

import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import Donut, { PieSlice } from "../graphComponents/graphConstructors/Donut";
import type { AlertsPage, CategoryCount, RuleOption } from "@/lib/alertTypes";
import SmoothAreaChart from "../graphComponents/graphConstructors/SmoothAreaChart";
import DateRangePicker from "@/components/DateRangePicker";
import CustomSelect from "@/components/CustomSelect";
import StatusDropdown from "@/components/StatusDropdown";
import { WB, WB_THEME } from "@/components/watchbear/palette";
import { Skeleton, TableRowsSkeleton } from "@/components/Skeleton";
import { useDemoState } from "@/lib/demoStore";

const number_of_entries = 20;
const TABLE_SKELETON_WIDTHS = ["w-40", "w-20", "w-28", "w-64", "w-24", "w-28"] as const;
const TABLE_SKELETON_PILL_COLUMN = 5;

// Canonical status ids used across the dashboard tallies.
// Mirrors the ids the StatusDropdown writes: 1=new, 2=escalated,
// 3=false positive, 4=resolved/reviewed.
const STATUS_ID = {
  new: 1,
  escalated: 2,
  falsePositive: 3,
  resolved: 4,
} as const;

// Shared surface treatment, lifted from the design kit's DashboardMock.
const PANEL =
  "relative overflow-hidden rounded-2xl border border-line bg-[#07091A]";

export default function Home() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState(0); // 0 = All
  const [ruleFilter, setRuleFilter] = useState(0); // 0 = All Types
  const [page, setPage] = useState(1);
  // Default time frame on load: 5 May 2025 → 30 Sep 2025.
  const [dateStart, setDateStart] = useState<string>("2025-05-05");
  const [dateEnd, setDateEnd] = useState<string>("2025-09-30");
  const [sortColumn, setSortColumn] = useState<"timestamp" | "amount" | null>(
    null,
  );
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");

  const { data: alertsData, isLoading: alertsLoading } = useQuery({
    queryKey: [
      "alerts",
      page,
      sortColumn,
      sortDirection,
      statusFilter,
      ruleFilter,
      dateStart,
      dateEnd,
    ],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        number_of_entries: number_of_entries.toString(),
      });
      if (statusFilter != 0) params.append("status", statusFilter.toString());
      if (ruleFilter != 0) params.append("rule", ruleFilter.toString());
      if (dateStart) params.append("date_start", dateStart);
      if (dateEnd) params.append("date_end", dateEnd);
      if (sortColumn) {
        params.append("sort_by", sortColumn);
        params.append("sort_direction", sortDirection);
      }
      const res = await fetch(`/api/alerts?${params}`);
      if (!res.ok) throw new Error("Failed to fetch alerts");
      return (await res.json()) as AlertsPage;
    },
  });

  const { data: categoryData = [] } = useQuery({
    queryKey: ["categories", dateStart, dateEnd],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (dateStart) params.append("date_start", dateStart);
      if (dateEnd) params.append("date_end", dateEnd);
      const res = await fetch(`/api/categories?${params}`);
      if (!res.ok) throw new Error("Failed to fetch categories");
      const data = await res.json();
      return (data as CategoryCount[]).map((category) => ({
        id: category?.rule_id,
        value: category?.count,
        label: category?.name
          .replace(/_/g, " ")
          .replace(/\b\w/g, (l: string) => l.toUpperCase()),
      })) as PieSlice[];
    },
  });

  // When an alert type is chosen, the Distribution panel shows a by-status
  // breakdown instead of by-alert-type. Derived client-side (4 status counts),
  // always respecting the active rule + timeframe filters.
  const STATUS_DIST = [
    { id: 1, label: "New", color: "#C7D2FE" },
    { id: 2, label: "Escalated", color: "#FBBF24" },
    { id: 4, label: "Reviewed", color: "#4CC9F0" },
    { id: 3, label: "False Positive", color: "#34D399" },
  ];
  const { data: statusDistData = [] } = useQuery({
    queryKey: ["statusDist", ruleFilter, dateStart, dateEnd],
    enabled: ruleFilter !== 0,
    queryFn: async () => {
      const base = new URLSearchParams({ number_of_entries: "1" });
      if (ruleFilter != 0) base.append("rule", ruleFilter.toString());
      if (dateStart) base.append("date_start", dateStart);
      if (dateEnd) base.append("date_end", dateEnd);
      const results = await Promise.all(
        STATUS_DIST.map(async (s) => {
          const p = new URLSearchParams(base);
          p.set("status", s.id.toString());
          const r = await fetch(`/api/alerts?${p}`);
          const d = await r.json();
          return {
            id: s.id,
            value: d.totalEntries ?? 0,
            label: s.label,
            color: s.color,
          };
        }),
      );
      // Keep all four buckets (even zero-valued) so live overrides can lift a
      // previously-empty status above zero. Filtering happens after deltas.
      return results as PieSlice[];
    },
  });

  const {
    data: timelineData = { dates: [], raw_dates: [], counts: [] },
    isFetching: timelineFetching,
  } = useQuery({
    queryKey: ["timeline", statusFilter, ruleFilter, dateStart, dateEnd],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (ruleFilter != 0) params.append("rule", ruleFilter.toString());
      if (statusFilter != 0) params.append("status", statusFilter.toString());
      if (dateStart) params.append("date_start", dateStart);
      if (dateEnd) params.append("date_end", dateEnd);
      const res = await fetch(`/api/timeline?${params}`);
      if (!res.ok) throw new Error("Failed to fetch timeline");
      const data = await res.json();
      return {
        dates: data.dates || [],
        raw_dates: data.raw_dates || [],
        counts: data.counts || [],
      };
    },
  });

  const { data: stats = { total: 0, newCount: 0, escalated: 0 } } = useQuery({
    queryKey: ["stats", ruleFilter, dateStart, dateEnd],
    queryFn: async () => {
      const baseParams = new URLSearchParams({ number_of_entries: "1" });
      if (ruleFilter != 0) baseParams.append("rule", ruleFilter.toString());
      if (dateStart) baseParams.append("date_start", dateStart);
      if (dateEnd) baseParams.append("date_end", dateEnd);

      const newParams = new URLSearchParams(baseParams);
      newParams.set("status", "1");
      const escalatedParams = new URLSearchParams(baseParams);
      escalatedParams.set("status", "2");

      const [totalRes, newRes, escalatedRes] = await Promise.all([
        fetch(`/api/alerts?${baseParams}`),
        fetch(`/api/alerts?${newParams}`),
        fetch(`/api/alerts?${escalatedParams}`),
      ]);

      const [totalData, newData, escalatedData] = await Promise.all([
        totalRes.json(),
        newRes.json(),
        escalatedRes.json(),
      ]);
      return {
        total: totalData.totalEntries,
        newCount: newData.totalEntries,
        escalated: escalatedData.totalEntries,
      };
    },
  });

  const { data: rulesData, isLoading: rulesLoading } = useQuery({
    queryKey: ["rules"],
    queryFn: async () => {
      const res = await fetch(`/api/rules`);
      if (!res.ok) throw new Error("Failed to fetch rules");
      const data = await res.json();
      return (data.rules || []) as RuleOption[];
    },
    staleTime: 10 * 60 * 1000,
  });

  const alerts = useMemo(() => alertsData?.alerts ?? [], [alertsData]);
  const totalEntries = alertsData?.totalEntries ?? 1;
  const shownEntries = alerts.length;
  const rules = rulesData ?? [];
  const totalPages = Math.ceil(totalEntries / number_of_entries);

  // Reset to page 1 whenever a filter changes (adjusted during render, not in an effect).
  const filterKey = `${statusFilter}|${ruleFilter}|${dateStart}|${dateEnd}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (prevFilterKey !== filterKey) {
    setPrevFilterKey(filterKey);
    setPage(1);
  }

  // The visitor's local status changes (kept in this browser) drive the summary
  // tallies, so a change or a revert moves the counts instantly. Each change
  // remembers the server status it started from. With an alert type selected
  // only alerts on the current page are counted, since the others may belong
  // to a different type.
  const demo = useDemoState();

  const statusDelta = useMemo(() => {
    const delta: Record<number, number> = {
      [STATUS_ID.new]: 0,
      [STATUS_ID.escalated]: 0,
      [STATUS_ID.falsePositive]: 0,
      [STATUS_ID.resolved]: 0,
    };
    const pageIds = new Set<number>(alerts.map((alert) => alert.alert_id));
    for (const [alertId, change] of Object.entries(demo.statuses)) {
      if (ruleFilter !== 0 && !pageIds.has(Number(alertId))) continue;
      delta[change.baseStatusId] = (delta[change.baseStatusId] ?? 0) - 1;
      delta[change.statusId] = (delta[change.statusId] ?? 0) + 1;
    }
    return delta;
  }, [alerts, demo.statuses, ruleFilter]);

  const nonNegative = (value: number) => (value > 0 ? value : 0);

  // Override-aware stat cards. Total is invariant under status changes; New and
  // Escalated shift by the corresponding deltas so a revert updates them live.
  const liveStats = useMemo(
    () => ({
      total: stats.total ?? 0,
      newCount: nonNegative((stats.newCount ?? 0) + statusDelta[STATUS_ID.new]),
      escalated: nonNegative(
        (stats.escalated ?? 0) + statusDelta[STATUS_ID.escalated],
      ),
    }),
    [stats, statusDelta],
  );

  // Override-aware pie slices: apply the per-status delta to each server bucket,
  // then drop empty slices. Only runs when an alert type is selected (ruleFilter).
  const liveStatusDist = useMemo(
    () =>
      statusDistData
        .map((slice) => ({
          ...slice,
          value: nonNegative(slice.value + (statusDelta[slice.id] ?? 0)),
        }))
        .filter((slice) => slice.value > 0),
    [statusDistData, statusDelta],
  );

  // The pie shows status-distribution when an alert type is selected, else type-distribution.
  const distributionData = ruleFilter !== 0 ? liveStatusDist : categoryData;
  const distributionTitle =
    ruleFilter !== 0 ? "Distribution by status" : "Distribution";

  const handleSort = (column: "timestamp" | "amount") => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortColumn(column);
      setSortDirection("desc");
    }
    setPage(1);
  };

  const generatePageNumbers = () => {
    const pages: (number | string)[] = [];

    if (totalPages === 0) return pages;
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      if (page <= 4) {
        pages.push(1, 2, 3, 4, "mid", totalPages);
      } else if (page >= totalPages - 3) {
        pages.push(
          1,
          "start",
          totalPages - 3,
          totalPages - 2,
          totalPages - 1,
          totalPages,
        );
      } else {
        pages.push(1, "start", page - 1, page, page + 1, "end", totalPages);
      }
    }

    return pages;
  };

  const isInitialLoad = (alertsLoading || rulesLoading) && alerts.length === 0;

  if (isInitialLoad) {
    return <DashboardSkeleton />;
  }
  return (
    <div style={WB_THEME} className="dark min-h-screen bg-bg text-fg p-8">
      {/* Top Section: Graphs */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6 mb-6">
        {/* Main: Timeline Chart - Takes 3 columns on xl screens */}
        <div className={`xl:col-span-3 ${PANEL} p-6 min-w-0 flex flex-col`}>
          <h3 className="text-xl font-semibold text-fg mb-4 tracking-tight">
            Alerts Over Time
          </h3>
          <SmoothAreaChart
            dates={timelineData.dates}
            raw_dates={timelineData.raw_dates}
            counts={timelineData.counts}
            height={300}
            loading={timelineFetching}
            fill
          />
        </div>

        {/* Right: Category Breakdown with Stats - Takes 2 columns */}
        <div className={`xl:col-span-2 ${PANEL} p-6 flex flex-col min-w-0`}>
          <h3 className="text-xl font-semibold text-fg mb-3 tracking-tight">
            {distributionTitle}
          </h3>

          {/* Pie Chart - Smaller */}
          <div className="mb-4 flex justify-center">
            <Donut data={distributionData} width={400} height={190} />
          </div>

          {/* Stats, risk-tinted rows, mirroring the kit's case-view banner */}
          <div className="space-y-2 border-t border-line pt-3">
            <div
              className="flex items-center justify-between p-2.5 rounded-lg border"
              style={{ borderColor: `${WB.ice}33`, background: `${WB.ice}0f` }}
            >
              <div className="flex items-center gap-2">
                <svg
                  className="w-4 h-4"
                  style={{ color: WB.ice }}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                <span className="text-sm text-muted">Total alerts</span>
              </div>
              <span
                className="text-lg font-bold tabular-nums"
                style={{ color: WB.fg }}
              >
                {(liveStats.total ?? 0).toLocaleString()}
              </span>
            </div>

            <div
              className="flex items-center justify-between p-2.5 rounded-lg border"
              style={{
                borderColor: `${WB.indigo}44`,
                background: `${WB.indigo}14`,
              }}
            >
              <div className="flex items-center gap-2">
                <svg
                  className="w-4 h-4"
                  style={{ color: WB.indigo }}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 20 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <span className="text-sm text-muted">New alerts</span>
              </div>
              <span
                className="text-lg font-bold tabular-nums"
                style={{ color: WB.ice }}
              >
                {(liveStats.newCount ?? 0).toLocaleString()}
              </span>
            </div>

            <div
              className="flex items-center justify-between p-2.5 rounded-lg border"
              style={{
                borderColor: `${WB.amber}44`,
                background: `${WB.amber}12`,
              }}
            >
              <div className="flex items-center gap-2">
                <svg
                  className="w-4 h-4"
                  style={{ color: WB.amber }}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
                <span className="text-sm text-muted">Currently escalated</span>
              </div>
              <span
                className="text-lg font-bold tabular-nums"
                style={{ color: WB.amber }}
              >
                {(liveStats.escalated ?? 0).toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Alerts Table */}
      <div className={PANEL}>
        <div className="p-6 border-b border-line">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-4">
            <div>
              <h2 className="text-2xl font-semibold" style={{ color: WB.fg }}>
                AML Alerts
              </h2>
              <div className="text-sm text-muted mt-1.5">
                Overview of AML alerts matching the selected filters
              </div>
            </div>

            {/* Filters on the right; they wrap under the title when space runs out */}
            <div className="flex flex-wrap gap-3">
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
                <label className="text-sm text-muted mb-1">Alert Type</label>
                <CustomSelect
                  value={ruleFilter}
                  onChange={(value) => setRuleFilter(value as number)}
                  options={[
                    { value: 0, label: "All Types" },
                    ...rules.map((rule) => ({
                      value: rule.id,
                      label: rule.name,
                    })),
                  ]}
                />
              </div>

              <div className="flex flex-col">
                <label className="text-sm text-muted mb-1">Status</label>
                <CustomSelect
                  value={statusFilter}
                  onChange={(value) => setStatusFilter(value as number)}
                  options={[
                    { value: 0, label: "All" },
                    { value: 1, label: "New" },
                    { value: 2, label: "Escalated" },
                    { value: 3, label: "False Positive" },
                    { value: 4, label: "Resolved" },
                  ]}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-line bg-white/[0.02]">
              <tr>
                <th className="px-6 py-3 text-left text-sm text-muted">Rule</th>
                <th className="px-6 py-3 text-left text-sm text-muted">
                  Client ID
                </th>
                <th
                  className="px-6 py-3 text-left text-sm text-muted cursor-pointer hover:bg-white/[0.04]"
                  onClick={() => handleSort("amount")}
                >
                  <div className="flex items-center gap-2">
                    Amount in CHF
                    <svg
                      className={`w-4 h-4 transition-opacity ${
                        sortColumn === "amount" ? "opacity-100" : "opacity-30"
                      }`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      {sortDirection === "desc" && sortColumn === "amount" ? (
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 9l-7 7-7-7"
                        />
                      ) : (
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 15l7-7 7 7"
                        />
                      )}
                    </svg>
                  </div>
                </th>
                <th className="px-6 py-3 text-left text-sm text-muted">
                  Remark
                </th>
                <th
                  className="px-6 py-3 text-left text-sm text-muted cursor-pointer hover:bg-white/[0.04]"
                  onClick={() => handleSort("timestamp")}
                >
                  <div className="flex items-center gap-2">
                    Timestamp
                    <svg
                      className={`w-4 h-4 transition-opacity ${
                        sortColumn === "timestamp"
                          ? "opacity-100"
                          : "opacity-30"
                      }`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      {sortDirection === "desc" &&
                      sortColumn === "timestamp" ? (
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 9l-7 7-7-7"
                        />
                      ) : (
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 15l7-7 7 7"
                        />
                      )}
                    </svg>
                  </div>
                </th>
                <th className="px-6 py-3 text-left text-sm text-muted">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[color:var(--line)]">
              {alertsLoading && (
                <TableRowsSkeleton
                  rows={number_of_entries}
                  columnWidths={TABLE_SKELETON_WIDTHS}
                  pillColumn={TABLE_SKELETON_PILL_COLUMN}
                />
              )}
              {alerts.map((alert) => (
                <tr
                  key={alert.alert_id}
                  className="hover:bg-white/[0.03] cursor-pointer transition-colors"
                  onMouseEnter={() => {
                    // Prefetch client + alert data so navigation feels instant
                    const cid = String(alert.client_id);
                    const aid = String(alert.alert_id);
                    queryClient.prefetchQuery({
                      queryKey: ["client", cid],
                      queryFn: async () => {
                        const r = await fetch(`/api/clients/${cid}`);
                        if (!r.ok) throw new Error("Failed to fetch");
                        return r.json();
                      },
                    });
                    queryClient.prefetchQuery({
                      queryKey: ["alertVisualization", aid],
                      queryFn: async () => {
                        const r = await fetch(
                          `/api/alerts/${aid}/visualization`,
                        );
                        const data = await r.json();
                        if (!data?.alert) throw new Error("Alert not found");
                        return data;
                      },
                    });
                  }}
                  onClick={() =>
                    router.push(
                      `/client/${alert.client_id}?alert_id=${alert.alert_id}&view=alert`,
                    )
                  }
                >
                  <td
                    className="px-6 py-4 whitespace-nowrap text-sm font-medium"
                    style={{ color: WB.fg }}
                  >
                    {alert.rule_name
                      ?.replace(/_/g, " ")
                      .replace(/\b\w/g, (l: string) => l.toUpperCase())}
                  </td>

                  <td
                    className="px-6 py-4 whitespace-nowrap text-sm font-medium"
                    style={{ color: WB.fg }}
                  >
                    Client{alert.client_id}
                  </td>

                  <td
                    className="px-6 py-4 whitespace-nowrap text-sm"
                    style={{ color: WB.fg }}
                  >
                    {alert?.total_amount_received ? (
                      <span className="relative group cursor-help inline-block">
                        <span className="font-medium">
                          {alert.total_amount_received.toLocaleString()}
                        </span>
                        <span className="text-muted mx-1">/</span>
                        <span className="font-medium">
                          {alert.total_amount_sent?.toLocaleString()}
                        </span>
                        <span className="invisible group-hover:visible opacity-0 group-hover:opacity-100 absolute z-[100] bg-[#0A0C1F] border border-[#635BFF]/25 shadow-2xl rounded-xl py-3 px-4 bottom-full left-1/2 transform -translate-x-1/2 mb-3 whitespace-nowrap pointer-events-none transition-all duration-200">
                          <div className="text-sm text-muted mb-2">
                            Money Streams
                          </div>
                          <div className="flex items-center gap-3 text-sm">
                            <div className="flex items-center gap-1.5">
                              <div
                                className="w-2 h-2 rounded-full"
                                style={{ background: "#34D399" }}
                              ></div>
                              <span
                                className="font-semibold"
                                style={{ color: "#34D399" }}
                              >
                                Incoming
                              </span>
                            </div>
                            <span className="text-muted">/</span>
                            <div className="flex items-center gap-1.5">
                              <div
                                className="w-2 h-2 rounded-full"
                                style={{ background: "#FB7185" }}
                              ></div>
                              <span
                                className="font-semibold"
                                style={{ color: "#FB7185" }}
                              >
                                Outgoing
                              </span>
                            </div>
                          </div>
                          <span className="absolute top-full left-1/2 transform -translate-x-1/2 -mt-[2px]">
                            <svg
                              width="18"
                              height="8"
                              viewBox="0 0 18 8"
                              style={{ color: "#0A0C1F" }}
                            >
                              <path d="M9 8L0 0h18z" fill="currentColor" />
                            </svg>
                          </span>
                        </span>
                      </span>
                    ) : (
                      (alert?.amount_chf ?? "-")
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
                        return date.toLocaleDateString("en-GB", {
                          year: "numeric",
                          month: "2-digit",
                          day: "2-digit",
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
            Showing {shownEntries} entries of {totalEntries} entries
          </div>
          <div className="flex gap-1">
            <button
              className={`px-3 py-1 rounded-lg border border-line text-fg ${
                page === 1
                  ? "opacity-40 cursor-not-allowed"
                  : "hover:bg-white/[0.05]"
              }`}
              onClick={() => page > 1 && setPage(page - 1)}
              disabled={page === 1}
            >
              &lt;
            </button>

            {generatePageNumbers().map((p, idx) =>
              p === "start" || p === "end" || p === "mid" ? (
                <span key={`ellipsis-${idx}`} className="px-3 py-1 text-muted">
                  ...
                </span>
              ) : (
                <button
                  key={p}
                  onClick={() => setPage(p as number)}
                  className={`px-3 py-1 rounded-lg border transition-colors ${
                    p === page
                      ? "border-transparent text-white"
                      : "border-line text-fg hover:bg-white/[0.05]"
                  }`}
                  style={
                    p === page
                      ? {
                          background: `linear-gradient(90deg, ${WB.indigo}, ${WB.violet})`,
                        }
                      : undefined
                  }
                >
                  {p}
                </button>
              ),
            )}

            <button
              className={`px-3 py-1 rounded-lg border border-line text-fg ${
                page === totalPages
                  ? "opacity-40 cursor-not-allowed"
                  : "hover:bg-white/[0.05]"
              }`}
              onClick={() => page !== totalPages && setPage(page + 1)}
              disabled={page === totalPages}
            >
              &gt;
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}

/** Full-page placeholder with the same layout as the loaded dashboard. */
function DashboardSkeleton() {
  return (
    <div
      style={WB_THEME}
      className="dark min-h-screen bg-bg text-fg p-8"
      role="status"
      aria-label="Loading dashboard"
    >
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6 mb-6">
        <div className={`xl:col-span-3 ${PANEL} p-6`}>
          <Skeleton className="h-7 w-48 mb-4" />
          <Skeleton className="h-[300px] w-full" />
        </div>
        <div className={`xl:col-span-2 ${PANEL} p-6`}>
          <Skeleton className="h-7 w-40 mb-3" />
          <Skeleton className="h-[190px] w-full mb-4" />
          <div className="space-y-2 border-t border-line pt-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        </div>
      </div>
      <div className={PANEL}>
        <div className="p-6 border-b border-line">
          <Skeleton className="h-8 w-40 mb-2" />
          <Skeleton className="h-4 w-72" />
        </div>
        <table className="w-full">
          <tbody className="divide-y divide-[color:var(--line)]">
            <TableRowsSkeleton
              rows={number_of_entries}
              columnWidths={TABLE_SKELETON_WIDTHS}
              pillColumn={TABLE_SKELETON_PILL_COLUMN}
            />
          </tbody>
        </table>
      </div>
    </div>
  );
}
