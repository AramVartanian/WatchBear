"use client";

import { useEffect, useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

/** Build date buckets for timeline charts. When date range is selected, uses day-level for short ranges (zoomed view); otherwise month-level. Fills all buckets in range so charts show proper shape, not just 2 points. */
function buildTimelineBuckets(
  transactions: TxLike[],
  dateStart: string,
  dateEnd: string,
): { dates: string[]; bucketKeys: string[]; getTxKey: (tx: TxLike) => string } {
  let filtered = transactions.filter((tx): tx is TxLike & { date: string } =>
    Boolean(tx.date),
  );
  if (dateStart) {
    const start = new Date(dateStart);
    filtered = filtered.filter((tx) => new Date(tx.date) >= start);
  }
  if (dateEnd) {
    const end = new Date(dateEnd);
    filtered = filtered.filter((tx) => new Date(tx.date) <= end);
  }

  if (filtered.length === 0) {
    return { dates: [], bucketKeys: [], getTxKey: () => "" };
  }

  const rangeStart = dateStart
    ? new Date(dateStart)
    : new Date(Math.min(...filtered.map((tx) => new Date(tx.date).getTime())));
  const rangeEnd = dateEnd
    ? new Date(dateEnd)
    : new Date(Math.max(...filtered.map((tx) => new Date(tx.date).getTime())));
  const rangeDays = (rangeEnd.getTime() - rangeStart.getTime()) / (24 * 60 * 60 * 1000);

  const bucketKeys: string[] = [];
  const dates: string[] = [];

  if (rangeDays <= 31) {
    const d = new Date(rangeStart);
    d.setHours(0, 0, 0, 0);
    const end = new Date(rangeEnd);
    end.setHours(23, 59, 59, 999);
    while (d <= end) {
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      bucketKeys.push(key);
      dates.push(d.toLocaleDateString("en-US", { month: "short", day: "numeric" }));
      d.setDate(d.getDate() + 1);
    }
    return {
      dates,
      bucketKeys,
      getTxKey: (tx) => {
        if (!tx.date) return "";
        const t = new Date(tx.date);
        return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
      },
    };
  }

  // Multi-month range: bucket by DAY (dense, real per-day data) but only emit a
  // LABEL on the first day of each month. This gives the timeline charts fine
  // per-day hover granularity while the x-axis ticks stay monthly.
  const d = new Date(rangeStart);
  d.setHours(0, 0, 0, 0);
  const end = new Date(rangeEnd);
  end.setHours(23, 59, 59, 999);
  while (d <= end) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    bucketKeys.push(key);
    // Label only on the 1st of each month (or the very first bucket); blank otherwise.
    const isMonthStart = d.getDate() === 1;
    const isFirst = dates.length === 0;
    dates.push(
      isMonthStart || isFirst
        ? d.toLocaleDateString("en-US", { month: "short", year: "2-digit" })
        : "",
    );
    d.setDate(d.getDate() + 1);
  }
  return {
    dates,
    bucketKeys,
    getTxKey: (tx) => {
      if (!tx.date) return "";
      const t = new Date(tx.date);
      return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
    },
  };
}
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Donut from "@/app/graphComponents/graphConstructors/Donut";
import SmoothAreaChart from "@/app/graphComponents/graphConstructors/SmoothAreaChart";
import TransactionDirectionChart from "@/app/graphComponents/graphConstructors/TransactionDirectionChart";
import TransactionVolumeByDirectionChart from "@/app/graphComponents/graphConstructors/TransactionVolumeByDirectionChart";
import MonetaryVolumeChart from "@/app/graphComponents/graphConstructors/MonetaryVolumeChart";
import NetCashFlowChart from "@/app/graphComponents/graphConstructors/NetCashFlowChart";
import { MagicCard } from "@/components/ui/magic-card";
import { type TxLike } from "@/app/graphComponents/data/txTypes";
import { createDonutDataFromTransactions } from "@/app/graphComponents/data/buildDonutData";
import CountryFlag from "@/components/CountryFlag";
import AlertsTable from "@/components/AlertsTable";
import TransactionsTable from "@/components/TransactionsTable";
import AlertSpecificDiagramsSection from "./AlertSpecificDiagrams";
import TabBar from "@/components/TabBar";
import StatusDropdown from "@/components/StatusDropdown";
import { ClientPageSkeleton, AlertPanelSkeleton } from "@/components/Skeleton";
import { WB, WB_THEME } from "@/components/watchbear/palette";
import AlertContextSummary from "@/components/watchbear/AlertContextSummary";
import { LargeValueThresholdProvider } from "@/contexts/LargeValueThresholdContext";

function sentenceCase(text: string): string {
  const t = text.replace(/_/g, " ").toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

type ClientView = "client" | "alert";

/** The view the URL asks for, or `fallback` when the params leave it open. */
function resolveView(
  alertId: string | null,
  viewParam: string | null,
  fallback: ClientView,
): ClientView {
  // Default to alert view when alert_id is present but no view specified
  if (alertId && !viewParam) return "alert";
  if (viewParam === "client" || viewParam === "alert") return viewParam;
  // No alert, force client view
  if (!alertId) return "client";
  return fallback;
}

const RULE_NAMES = [
  "Large Value Transactions",
  "High Risk Jurisdictions",
  "Smurfing",
  "Pass-Through",
  "Unusual Transaction Patterns",
];

export default function ClientDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const clientId = params.id as string;
  const alertId = searchParams.get("alert_id");
  const viewParam = searchParams.get("view");

  // Client data - cached by React Query for instant back-navigation
  const {
    data: clientData,
    isLoading: loading,
    error: clientError,
  } = useQuery({
    queryKey: ["client", clientId],
    queryFn: async () => {
      const profileRes = await fetch(`/api/clients/${clientId}`);
      if (!profileRes.ok) {
        const errorText = await profileRes.text();
        throw new Error(
          `Failed to load client ${clientId}: ${profileRes.status} - ${errorText.substring(0, 200)}`,
        );
      }
      const text = await profileRes.text();
      try {
        return JSON.parse(text);
      } catch {
        throw new Error(
          "Backend returned invalid JSON. Make sure your backend is connected to the database.",
        );
      }
    },
    enabled: !!clientId,
    staleTime: 5 * 60 * 1000, // 5 min - instant when navigating back
    gcTime: 10 * 60 * 1000, // 10 min - keep in cache
  });

  const clientProfile = clientData ?? null;
  const transactions: TxLike[] = useMemo(
    () => clientData?.transactions ?? [],
    [clientData],
  );

  // Alert visualization - cached by React Query for instant tab switching
  const {
    data: alertData,
    isLoading: isAlertLoading,
    isError: alertNotFound,
  } = useQuery({
    queryKey: ["alertVisualization", alertId],
    queryFn: async () => {
      const res = await fetch(`/api/alerts/${alertId}/visualization`);
      const data = await res.json();
      if (!data?.alert) throw new Error("Alert not found");
      return data;
    },
    enabled: !!alertId,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    retry: false, // Don't retry 404s
  });

  const alertContext = useMemo(
    () =>
      alertData?.alert
        ? {
            alert_id: alertData.alert.alert_id,
            rule_name: RULE_NAMES[alertData.alert.rule_id - 1] ?? "Unknown",
            rule_id: alertData.alert.rule_id,
            summary: alertData.alert?.summary ?? "No summary available",
            status: alertData.alert.status ?? "new",
          }
        : null,
    [alertData],
  );
  const fullAlertData = alertData?.alert ?? null;
  const transactionsForDetails = useMemo(
    () => alertData?.transactions ?? [],
    [alertData],
  );

  const error = clientError ? (clientError as Error).message : null;

  // Filter states lifted from TransactionsTable
  const [dateStart, setDateStart] = useState<string>("");
  const [dateEnd, setDateEnd] = useState<string>("");
  // Calculate max amount for slider
  const maxAmount = useMemo(() => {
    if (transactions.length === 0) return 1000000;
    return (
      Math.ceil(
        Math.max(...transactions.map((tx) => Math.abs(tx.amount_chf || 0))) /
          1000,
      ) * 1000
    );
  }, [transactions]);
  const [amountRange, setAmountRange] = useState<[number, number]>([
    0,
    maxAmount,
  ]);

  // Reset the amount range when the transactions change (adjusted during render, not in an effect)
  const [prevMaxAmount, setPrevMaxAmount] = useState(maxAmount);
  if (prevMaxAmount !== maxAmount) {
    setPrevMaxAmount(maxAmount);
    setAmountRange([0, maxAmount]);
  }

  // Alert date filter state (shared between AlertsTable and AlertVolumeTrendSection)
  const [alertDateStart, setAlertDateStart] = useState<string>("");
  const [alertDateEnd, setAlertDateEnd] = useState<string>("");

  // Tab state management
  const [activeView, setActiveView] = useState<ClientView>(() =>
    resolveView(
      alertId,
      viewParam,
      viewParam === "client" ? "client" : alertId ? "alert" : "client",
    ),
  );

  // Sync activeView with the URL when the params change (adjusted during render, not in an effect)
  const urlViewKey = `${alertId ?? ""}|${viewParam ?? ""}`;
  const [prevUrlViewKey, setPrevUrlViewKey] = useState(urlViewKey);
  if (prevUrlViewKey !== urlViewKey) {
    setPrevUrlViewKey(urlViewKey);
    setActiveView(resolveView(alertId, viewParam, activeView));
  }

  // Panels mount on first visit and then stay mounted, so switching never rebuilds charts or refetches tables.
  const [visited, setVisited] = useState<{ client: boolean; alert: boolean }>({
    client: activeView === "client",
    alert: activeView === "alert",
  });

  // Mark the active panel as visited (adjusted during render, not in an effect)
  if (!visited[activeView]) {
    setVisited({ ...visited, [activeView]: true });
  }

  // Warm the inactive panel shortly after the active one has painted, so the first switch is instant.
  useEffect(() => {
    if (!clientData) return;
    const timer = window.setTimeout(() => {
      setVisited((v) => (v.client && v.alert ? v : { client: true, alert: !!alertId }));
    }, 400);
    return () => window.clearTimeout(timer);
  }, [clientData, alertId]);

  // Tab switching handler
  const handleTabSwitch = (view: ClientView) => {
    setActiveView(view);

    // Update URL without full page reload
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", view);

    // Local state drives the UI; the URL is updated in place (no server navigation).
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}?${params.toString()}`,
    );
  };

  // Tabs configuration
  const tabs = [
    {
      id: "client" as const,
      label: "Client Details",
      iconType: "client" as const,
      disabled: false,
    },
    {
      id: "alert" as const,
      label: "Alert Details",
      iconType: "alert" as const,
      disabled: !alertId,
    },
  ];


  // Build transaction timeline data - zoomed view when date range selected
  const timelineData = useMemo(() => {
    const { dates, bucketKeys, getTxKey } = buildTimelineBuckets(
      transactions,
      dateStart,
      dateEnd,
    );
    if (bucketKeys.length === 0) return { dates: [], counts: [] };

    const filtered = transactions.filter((tx): tx is TxLike & { date: string } =>
      Boolean(tx.date),
    );
    const filteredByRange =
      dateStart || dateEnd
        ? filtered.filter((tx) => {
            const t = new Date(tx.date);
            if (dateStart && t < new Date(dateStart)) return false;
            if (dateEnd && t > new Date(dateEnd)) return false;
            return true;
          })
        : filtered;

    const counts = bucketKeys.map(
      (key) => filteredByRange.filter((tx) => getTxKey(tx) === key).length,
    );

    return { dates, counts };
  }, [transactions, dateStart, dateEnd]);

  // Build counterparty distribution data
  const counterpartyData = useMemo(() => {
    if (transactions.length === 0) {
      return [];
    }
    return createDonutDataFromTransactions(transactions, { maxSlices: 8 }).data;
  }, [transactions]);

  // Build transaction type distribution (incoming vs outgoing)
  const transactionTypeData = useMemo(() => {
    if (transactions.length === 0) {
      return [];
    }

    let incoming = 0;
    let outgoing = 0;

    transactions.forEach((tx: TxLike) => {
      // Use is_received field: true = incoming/credit, false = outgoing/debit
      if (tx.is_received === true) {
        incoming++;
      } else {
        outgoing++;
      }
    });

    return [
      { id: 1, value: incoming, label: "Incoming" },
      { id: 2, value: outgoing, label: "Outgoing" },
    ];
  }, [transactions]);

  if (loading) {
    return (
      <div style={WB_THEME} className="dark min-h-screen bg-bg text-fg">
        <TabBar
          tabs={tabs}
          activeTab={activeView}
          onTabChange={handleTabSwitch}
          clientId={clientId}
          alertId={alertId}
        />
        {activeView === "alert" && alertId ? (
          <div className="p-4 sm:p-8 max-w-[1600px] mx-auto">
            <AlertPanelSkeleton />
          </div>
        ) : (
          <ClientPageSkeleton />
        )}
      </div>
    );
  }

  if (error || !clientProfile) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center max-w-md">
          <div className="mb-4 p-4 bg-red-50 border-2 border-red-200 rounded-lg">
            <p className="text-red-800 font-semibold mb-2">
              {error ? "Error Loading Client" : "Client Not Found"}
            </p>
            <p className="text-red-600 text-sm">
              {error || "The requested client could not be found."}
            </p>
            {error && error.includes("database") && (
              <p className="text-red-600 text-xs mt-2">
                Tip: Make sure your backend server is running and connected to
                the PostgreSQL database.
              </p>
            )}
          </div>
          <button
            onClick={() => router.push("/dashboard")}
            className="mt-4 px-6 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:shadow-lg transition-shadow"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={WB_THEME} className="dark min-h-screen bg-bg text-fg">
      {/* Tab Bar */}
      <TabBar
        tabs={tabs}
        activeTab={activeView}
        onTabChange={handleTabSwitch}
        clientId={clientId}
        alertId={alertId}
      />

      {/* Tab Content */}
      <div className="min-h-screen">
        {/* CLIENT DETAILS VIEW */}
        {visited.client && (
          <div hidden={activeView !== "client"} className="p-4 sm:p-8 max-w-[1600px] mx-auto">
            {/* Header with Close Button */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-3xl font-bold text-fg">
                  Client Details
                </h1>
                <p className="text-muted mt-1">
                  Comprehensive profile and transaction analytics
                </p>
              </div>
              <button
                onClick={() => router.push("/dashboard")}
                className="inline-flex h-11 w-11 items-center justify-center hover:bg-white/[0.06] rounded-lg transition-colors"
                title="Close and return to dashboard"
              >
                <svg
                  className="w-6 h-6 text-muted"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            {/* Client Profile Card */}
            <div className="rounded-2xl border border-line bg-[#07091A] p-8 mb-8">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-fg">
                  Client {clientProfile.client_id}
                </h2>
                <p className="text-muted mt-1">
                  Client Profile Information
                </p>
              </div>

              <div className="grid grid-cols-3 gap-8">
                {/* Column 1 */}
                <div className="space-y-5">
                  <div>
                    <label className="text-xs font-semibold text-muted ">
                      Status
                    </label>
                    <p className="text-fg font-medium mt-1">
                      {clientProfile.status}
                    </p>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-muted ">
                      Opening Date
                    </label>
                    <p className="text-fg font-medium mt-1">
                      {new Date(clientProfile.opened_date).toLocaleDateString()}
                    </p>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-muted ">
                      Assets Under Management (CHF)
                    </label>
                    <p className="text-fg font-bold mt-1 text-lg">
                      {clientProfile.aum?.toLocaleString("de-CH")}
                    </p>
                  </div>
                </div>

                {/* Column 2 */}
                <div className="space-y-5">
                  <div>
                    <label className="text-xs font-semibold text-muted ">
                      Domicile
                    </label>
                    <div className="mt-1">
                      <CountryFlag
                        countryCode={clientProfile.domicile}
                        showCode={true}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-muted ">
                      Nationality
                    </label>
                    <div className="mt-1">
                      <CountryFlag
                        countryCode={clientProfile.nationality}
                        showCode={true}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-muted ">
                      Country of Business
                    </label>
                    <div className="mt-1">
                      <CountryFlag
                        countryCode={clientProfile.country_of_business}
                        showCode={true}
                      />
                    </div>
                  </div>
                </div>

                {/* Column 3 */}
                <div className="space-y-5">
                  <div>
                    <label className="text-xs font-semibold text-muted ">
                      Expected Monthly Turnover (CHF)
                    </label>
                    <p className="text-fg font-bold mt-1 text-lg">
                      {clientProfile.expected_monthly_turnover?.toLocaleString(
                        "de-CH",
                      )}
                    </p>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-muted ">
                      Total Transactions
                    </label>
                    <p className="text-fg font-bold mt-1 text-lg">
                      {transactions.length}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Transaction Analytics Section */}
            <div>
              <h2 className="text-2xl font-bold text-fg mb-6">
                Transaction Analytics
              </h2>

              {/* Charts Grid - Top Row */}
              <div className="grid grid-cols-2 gap-6 mb-6">
                {/* Transaction Volume Trend: the chart grows to fill the card, which matches the right column. */}
                <div className="rounded-2xl border border-line bg-[#07091A] p-6 flex flex-col">
                  <h3 className="text-lg font-bold text-fg mb-1">
                    Transaction Volume Trend
                  </h3>
                  <p className="text-sm text-muted">
                    Monthly transaction count over time
                  </p>
                  <div className="mt-4 flex flex-1 flex-col">
                      <SmoothAreaChart
                        dates={timelineData.dates}
                        counts={timelineData.counts}
                        height={320}
                        fill
                        label="Transactions"
                      />
                    
                  </div>
                </div>

                {/* Right Half - Top Counterparties (larger) over Transaction Direction (smaller).
                    Both pies top-aligned; legends sit to the right, clear of the description. */}
                <div className="flex flex-col gap-6">
                  {/* Top Counterparties, bigger card, pie + legend get room */}
                  <div className="rounded-2xl border border-line bg-[#07091A] p-6 flex-[3] flex flex-col">
                    <h3 className="text-lg font-bold text-fg mb-1">
                      Top Counterparties
                    </h3>
                    <p className="text-sm text-muted mb-4">
                      Distribution across most frequent counterparties
                    </p>
                    <div className="flex-1 min-h-[240px] flex items-start justify-start pt-2">
                      <Donut data={counterpartyData} width={360} height={220} />
                    </div>
                  </div>

                  {/* Transaction Direction, smaller card */}
                  <div className="rounded-2xl border border-line bg-[#07091A] p-6 flex-[2] flex flex-col">
                    <h3 className="text-lg font-semibold text-fg mb-1">
                      Transaction Direction
                    </h3>
                    <p className="text-sm text-muted mb-4">
                      Incoming vs outgoing transactions
                    </p>
                    <div className="flex-1 min-h-[190px] flex items-start justify-start pt-2">
                      <TransactionDirectionChart
                        data={transactionTypeData}
                        width={320}
                        height={190}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Key Metrics - Horizontal Strip */}
              <div className="rounded-2xl border border-line bg-white/[0.02] p-6 mb-6">
                <h3 className="text-lg font-bold text-fg mb-4">
                  Key Metrics
                </h3>
                <div className="grid grid-cols-3 gap-6">
                  <MagicCard
                    className="rounded-xl p-4 bg-gradient-to-br from-[#0C0F26] to-[#0A0C1F] border border-[#635BFF]/20"
                    gradientFrom="#635BFF"
                    gradientTo="#4CC9F0"
                  >
                    <label className="text-xs font-semibold text-muted ">
                      Total Transaction Volume
                    </label>
                    <p className="text-2xl font-bold bg-gradient-to-r from-[#8B85FF] via-[#635BFF] to-[#4CC9F0] bg-clip-text text-transparent mt-2 drop-shadow-[0_0_18px_rgba(99,91,255,0.35)]">
                      {transactions
                        .reduce((sum, tx) => sum + Math.abs(tx.amount_chf), 0)
                        .toLocaleString("de-CH")}{" "}
                      CHF
                    </p>
                  </MagicCard>

                  <MagicCard
                    className="rounded-xl p-4 bg-gradient-to-br from-[#0C0F26] to-[#0A0C1F] border border-[#635BFF]/20"
                    gradientFrom="#635BFF"
                    gradientTo="#4CC9F0"
                  >
                    <label className="text-xs font-semibold text-muted ">
                      Average Transaction Size
                    </label>
                    <p className="text-2xl font-bold bg-gradient-to-r from-[#8B85FF] via-[#635BFF] to-[#4CC9F0] bg-clip-text text-transparent mt-2 drop-shadow-[0_0_18px_rgba(99,91,255,0.35)]">
                      {transactions.length > 0
                        ? Math.round(
                            transactions.reduce(
                              (sum, tx) => sum + Math.abs(tx.amount_chf),
                              0,
                            ) / transactions.length,
                          ).toLocaleString("de-CH")
                        : 0}{" "}
                      CHF
                    </p>
                  </MagicCard>

                  <MagicCard
                    className="rounded-xl p-4 bg-gradient-to-br from-[#0C0F26] to-[#0A0C1F] border border-[#635BFF]/20"
                    gradientFrom="#635BFF"
                    gradientTo="#4CC9F0"
                  >
                    <label className="text-xs font-semibold text-muted ">
                      Unique Counterparties
                    </label>
                    <p className="text-2xl font-bold bg-gradient-to-r from-[#8B85FF] via-[#635BFF] to-[#4CC9F0] bg-clip-text text-transparent mt-2 drop-shadow-[0_0_18px_rgba(99,91,255,0.35)]">
                      {
                        new Set(
                          transactions.map((tx) => tx.counterparty_entity),
                        ).size
                      }
                    </p>
                  </MagicCard>
                </div>
              </div>

              {/* Related Alerts Table - above Transaction History so charts below are clearly tied to transactions */}
              <div className="mt-8">
                <AlertsTable
                  clientId={clientId}
                  showClientColumn={false}
                  title="Related Alerts"
                  showFilters={true}
                  dateStart={alertDateStart}
                  dateEnd={alertDateEnd}
                  onDateStartChange={setAlertDateStart}
                  onDateEndChange={setAlertDateEnd}
                  onAlertClick={(alertId) => {
                    router.push(
                      `/client/${clientId}?alert_id=${alertId}&view=alert`,
                    );
                  }}
                />
              </div>

              {/* Transactions Table */}
              <div className="mt-8">
                <TransactionsTable
                  transactions={transactions}
                  title="Transaction History"
                  showPagination={true}
                  initialPageSize={10}
                  dateStart={dateStart}
                  dateEnd={dateEnd}
                  amountRange={amountRange}
                  onDateStartChange={setDateStart}
                  onDateEndChange={setDateEnd}
                  onAmountRangeChange={setAmountRange}
                />
              </div>
              <div className="mt-8 mb-8">
                <TransactionVolumeByDirectionSection
                  transactions={transactions}
                  dateStart={dateStart}
                  dateEnd={dateEnd}
                />
              </div>

              {/* Monetary Volume */}
              <div className="mt-8 mb-8">
                <MonetaryVolumeSection
                  transactions={transactions}
                  dateStart={dateStart}
                  dateEnd={dateEnd}
                />
              </div>

              {/* Net Cash Flow */}
              <div className="mt-8 mb-8">
                <NetCashFlowSection
                  transactions={transactions}
                  dateStart={dateStart}
                  dateEnd={dateEnd}
                />
              </div>
            </div>
          </div>
        )}

        {/* ALERT DETAILS VIEW */}
        {visited.alert && alertId && (
          <div hidden={activeView !== "alert"} className="p-4 sm:p-8 max-w-[1600px] mx-auto">
            {/* Header with Close Button */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-3xl font-bold text-fg">
                  Alert Details
                </h1>
                <p className="text-muted mt-1">
                  Investigation workspace for alert {alertId}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {alertContext && (
                  <StatusDropdown
                    alertId={alertContext.alert_id}
                    currentStatus={alertContext.status || "new"}
                    onStatusChange={() => {
                      queryClient.invalidateQueries({
                        queryKey: ["alertVisualization", alertId],
                      });
                    }}
                  />
                )}
                <button
                  onClick={() => router.push("/dashboard")}
                  className="inline-flex h-11 w-11 items-center justify-center hover:bg-white/[0.06] rounded-lg transition-colors"
                  title="Close and return to dashboard"
                >
                  <svg
                    className="w-6 h-6 text-muted"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>
            </div>

            {isAlertLoading && <AlertPanelSkeleton />}

            {/* Alert Not Found */}
            {!isAlertLoading && alertNotFound && (
              <div
                className="rounded-2xl border p-6"
                style={{ borderColor: `${WB.rose}44`, background: `${WB.rose}12` }}
              >
                <div className="text-center">
                  <p className="text-sm text-red-600 font-medium">
                    Alert not found (ID: {alertId})
                  </p>
                  <p className="text-xs text-muted mt-1">
                    The alert may have been deleted or the ID is invalid.
                  </p>
                </div>
              </div>
            )}

            {/* Alert Context */}
            {!isAlertLoading && !alertNotFound && alertContext && (
              <LargeValueThresholdProvider>
                <div className="rounded-2xl border border-line bg-white/[0.02] p-6 mb-6">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="text-xl font-bold text-fg mb-1">
                        Alert Context
                      </h3>
                      <p className="text-sm text-muted">
                        You navigated here from the following alert:
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl p-5 border border-[#635BFF]/20 bg-gradient-to-br from-[#0C0F26] to-[#0A0C1F]">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold mb-2 text-[#9E7AFF]">
                          {sentenceCase(alertContext.rule_name)}
                        </p>
                        <AlertContextSummary summary={alertContext.summary} />
                      </div>
                      <span className="shrink-0 inline-flex h-8 items-center px-3 text-sm font-semibold leading-none rounded-full border border-[#635BFF]/40 bg-[#635BFF]/12 text-[#C7D2FE]">
                        Alert #{alertContext.alert_id}
                      </span>
                    </div>
                  </div>
                </div>

                <AlertSpecificDiagramsSection
                  key={"altert-specific-dia-" + alertContext.alert_id}
                  alertContext={alertContext}
                  clientId={clientId}
                  transactions={transactionsForDetails}
                  fullAlertData={fullAlertData}
                />
              </LargeValueThresholdProvider>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// Component for Transaction Volume by Direction
function TransactionVolumeByDirectionSection({
  transactions,
  dateStart,
  dateEnd,
}: {
  transactions: TxLike[];
  dateStart: string;
  dateEnd: string;
}) {
  const volumeData = useMemo(() => {
    const { dates, bucketKeys, getTxKey } = buildTimelineBuckets(
      transactions,
      dateStart,
      dateEnd,
    );
    if (bucketKeys.length === 0) {
      return { dates: [], totalCounts: [], incomingCounts: [], outgoingCounts: [] };
    }

    const filtered = transactions.filter((tx): tx is TxLike & { date: string } =>
      Boolean(tx.date),
    );
    const filteredByRange =
      dateStart || dateEnd
        ? filtered.filter((tx) => {
            const t = new Date(tx.date);
            if (dateStart && t < new Date(dateStart)) return false;
            if (dateEnd && t > new Date(dateEnd)) return false;
            return true;
          })
        : filtered;

    const totalCounts = bucketKeys.map(
      (key) => filteredByRange.filter((tx) => getTxKey(tx) === key).length,
    );
    const incomingCounts = bucketKeys.map(
      (key) =>
        filteredByRange.filter(
          (tx) => getTxKey(tx) === key && tx.is_received === true,
        ).length,
    );
    const outgoingCounts = bucketKeys.map(
      (key) =>
        filteredByRange.filter(
          (tx) => getTxKey(tx) === key && tx.is_received !== true,
        ).length,
    );

    return { dates, totalCounts, incomingCounts, outgoingCounts };
  }, [transactions, dateStart, dateEnd]);

  return (
    <div className="rounded-2xl border border-line bg-[#07091A] p-6">
      <div className="mb-6">
        <h3 className="text-lg font-bold text-fg mb-1">
          Transaction Volume by Direction
        </h3>
        <p className="text-sm text-muted">
          Monthly transaction count split by direction (filtered by Transaction
          History date range)
        </p>
      </div>
      <div className="h-[300px]">
        <TransactionVolumeByDirectionChart
          dates={volumeData.dates}
          totalCounts={volumeData.totalCounts}
          incomingCounts={volumeData.incomingCounts}
          outgoingCounts={volumeData.outgoingCounts}
          height={300}
        />
      </div>
    </div>
  );
}

// Component for Monetary Volume
function MonetaryVolumeSection({
  transactions,
  dateStart,
  dateEnd,
}: {
  transactions: TxLike[];
  dateStart: string;
  dateEnd: string;
}) {
  const monetaryData = useMemo(() => {
    const { dates, bucketKeys, getTxKey } = buildTimelineBuckets(
      transactions,
      dateStart,
      dateEnd,
    );
    if (bucketKeys.length === 0) return { dates: [], amounts: [] };

    const filtered = transactions.filter((tx): tx is TxLike & { date: string } =>
      Boolean(tx.date),
    );
    const filteredByRange =
      dateStart || dateEnd
        ? filtered.filter((tx) => {
            const t = new Date(tx.date);
            if (dateStart && t < new Date(dateStart)) return false;
            if (dateEnd && t > new Date(dateEnd)) return false;
            return true;
          })
        : filtered;

    const amounts = bucketKeys.map((key) =>
      filteredByRange
        .filter((tx) => getTxKey(tx) === key)
        .reduce((sum, tx) => sum + Math.abs(tx.amount_chf || 0), 0),
    );

    return { dates, amounts };
  }, [transactions, dateStart, dateEnd]);

  return (
    <div className="rounded-2xl border border-line bg-[#07091A] p-6">
      <div className="mb-6">
        <h3 className="text-lg font-bold text-fg mb-1">
          Monetary Volume
        </h3>
        <p className="text-sm text-muted">
          Total monthly transaction volume in CHF (filtered by Transaction
          History date range)
        </p>
      </div>
      <div className="h-[300px]">
        <MonetaryVolumeChart
          dates={monetaryData.dates}
          amounts={monetaryData.amounts}
          height={300}
        />
      </div>
    </div>
  );
}

// Component for Net Cash Flow
function NetCashFlowSection({
  transactions,
  dateStart,
  dateEnd,
}: {
  transactions: TxLike[];
  dateStart: string;
  dateEnd: string;
}) {
  const cashFlowData = useMemo(() => {
    const { dates, bucketKeys, getTxKey } = buildTimelineBuckets(
      transactions,
      dateStart,
      dateEnd,
    );
    if (bucketKeys.length === 0) {
      return { dates: [], inflows: [], outflows: [], net: [] };
    }

    const filtered = transactions.filter((tx): tx is TxLike & { date: string } =>
      Boolean(tx.date),
    );
    const filteredByRange =
      dateStart || dateEnd
        ? filtered.filter((tx) => {
            const t = new Date(tx.date);
            if (dateStart && t < new Date(dateStart)) return false;
            if (dateEnd && t > new Date(dateEnd)) return false;
            return true;
          })
        : filtered;

    const inflows = bucketKeys.map((key) =>
      filteredByRange
        .filter((tx) => getTxKey(tx) === key && tx.is_received === true)
        .reduce((sum, tx) => sum + Math.abs(tx.amount_chf || 0), 0),
    );
    const outflows = bucketKeys.map((key) =>
      filteredByRange
        .filter((tx) => getTxKey(tx) === key && tx.is_received !== true)
        .reduce((sum, tx) => sum + Math.abs(tx.amount_chf || 0), 0),
    );
    const net = bucketKeys.map((_, i) => inflows[i] - outflows[i]);

    return {
      dates,
      inflows,
      outflows: outflows.map((v) => -v),
      net,
    };
  }, [transactions, dateStart, dateEnd]);

  return (
    <div className="rounded-2xl border border-line bg-[#07091A] p-6">
      <div className="mb-6">
        <h3 className="text-lg font-bold text-fg mb-1">Net Cash Flow</h3>
        <p className="text-sm text-muted">
          Monthly cash inflows (positive) and outflows (negative) with net cash
          flow line (filtered by Transaction History date range)
        </p>
      </div>
      <div className="h-[400px]">
        <NetCashFlowChart
          dates={cashFlowData.dates}
          inflows={cashFlowData.inflows}
          outflows={cashFlowData.outflows}
          net={cashFlowData.net}
          height={400}
        />
      </div>
    </div>
  );
}
