"use client";

import Link from "next/link";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useMemo, useState, type ReactNode } from "react";

import CustomSelect from "@/components/CustomSelect";
import CountryFlag from "@/components/CountryFlag";
import { Skeleton } from "@/components/Skeleton";
import { WB_THEME } from "@/components/watchbear/palette";
import {
  STATUS_IDS,
  hasLocalChanges,
  resetDemo,
  useDemoState,
  type DemoState,
} from "@/lib/demoStore";

interface EscalatedAlert {
  alert_id: number;
  client_id: number;
  summary: string;
  timestamp: string;
  rule_name: string;
  amount_chf: number;
  total_amount_received: number | null;
  total_amount_sent: number | null;
  original_currency: string;
  type: string;
  counterparty_entity: string;
  country: string;
  is_received: boolean;
  status: string;
  date: string;
}

interface AlertsResponse {
  alerts: EscalatedAlert[];
  totalEntries: number;
}

interface ServerComment {
  comment_id: number;
  alert_id: number;
  author: string;
  content: string;
  timestamp: string;
}

/** A comment as shown on a card, after the visitor's local changes are applied. */
interface DisplayComment {
  id: string | number;
  author: string;
  content: string;
  timestamp: string;
}

const ESCALATED_ALERTS_URL = "/api/alerts?status=2&number_of_entries=100";
const ALL_RULES = "all";
const CONTROL_HEIGHT_CLASS = "h-11";
const SKELETON_CARD_COUNT = 6;
const RULE_NAMES = [
  "Large Value Transactions",
  "High Risk Jurisdictions",
  "Smurfing",
  "Pass-Through",
  "Unusual Transaction Patterns",
] as const;

const RULE_OPTIONS = [
  { value: ALL_RULES, label: "All rules" },
  ...RULE_NAMES.map((name) => ({ value: name, label: name })),
];

const CHF_FORMATTER = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const DATE_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const GRID_CLASS = "grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3";

async function fetchAlerts(url: string): Promise<AlertsResponse> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Alerts request failed with status ${res.status}`);
  }
  return (await res.json()) as AlertsResponse;
}

async function fetchAlertComments(alertId: number): Promise<ServerComment[]> {
  const res = await fetch(`/api/alerts/${alertId}/comments`);
  if (!res.ok) {
    throw new Error(`Comments request failed with status ${res.status}`);
  }
  const data = (await res.json()) as { comments: ServerComment[] };
  return data.comments;
}

/** Server comments with this browser's edits and deletions, plus comments written here. */
function mergeComments(
  alertId: number,
  serverComments: readonly ServerComment[],
  demo: DemoState,
): DisplayComment[] {
  const fromServer = serverComments
    .filter((c) => !demo.deletedCommentIds.includes(c.comment_id))
    .map<DisplayComment>((c) => ({
      id: c.comment_id,
      author: c.author,
      content: demo.commentEdits[String(c.comment_id)] ?? c.content,
      timestamp: c.timestamp,
    }));
  const fromLocal = (demo.comments[String(alertId)] ?? []).map<DisplayComment>((c) => ({
    id: c.id,
    author: c.author,
    content: c.content,
    timestamp: c.timestamp,
  }));
  return [...fromServer, ...fromLocal];
}

function latestComment(comments: readonly DisplayComment[]): DisplayComment | undefined {
  return [...comments].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))[0];
}

function formatChf(amount: number): string {
  return `CHF ${CHF_FORMATTER.format(amount)}`;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const time = Date.parse(iso);
  return Number.isNaN(time) ? "" : DATE_FORMATTER.format(time);
}

function matchesQuery(alert: EscalatedAlert, comments: readonly DisplayComment[], query: string): boolean {
  if (!query) return true;
  const haystack = [
    alert.rule_name,
    alert.summary,
    alert.counterparty_entity,
    alert.country,
    ...comments.map((comment) => `${comment.author} ${comment.content}`),
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(query.toLowerCase());
}

export default function Investigations() {
  const [searchQuery, setSearchQuery] = useState("");
  const [ruleFilter, setRuleFilter] = useState<string>(ALL_RULES);
  const demo = useDemoState();

  const serverQuery = useQuery({
    queryKey: ["escalated-alerts"],
    queryFn: () => fetchAlerts(ESCALATED_ALERTS_URL),
  });

  // Alerts this visitor escalated locally that the server still has as something else.
  const localEscalatedIds = useMemo(
    () =>
      Object.entries(demo.statuses)
        .filter(([, change]) => change.statusId === STATUS_IDS.escalated && change.baseStatusId !== STATUS_IDS.escalated)
        .map(([id]) => Number(id))
        .sort((a, b) => a - b),
    [demo.statuses],
  );

  const localQuery = useQuery({
    queryKey: ["escalated-alerts-local", localEscalatedIds],
    queryFn: () =>
      fetchAlerts(`/api/alerts?alert_ids=${localEscalatedIds.join(",")}&number_of_entries=100`),
    enabled: localEscalatedIds.length > 0,
  });

  const alerts = useMemo(() => {
    const keptFromServer = (serverQuery.data?.alerts ?? []).filter((alert) => {
      const change = demo.statuses[String(alert.alert_id)];
      return !change || change.statusId === STATUS_IDS.escalated;
    });
    const added = (localQuery.data?.alerts ?? []).filter((alert) => localEscalatedIds.includes(alert.alert_id));
    return [...keptFromServer, ...added];
  }, [serverQuery.data, localQuery.data, demo.statuses, localEscalatedIds]);

  const commentQueries = useQueries({
    queries: alerts.map((alert) => ({
      queryKey: ["alert-comments", alert.alert_id],
      queryFn: () => fetchAlertComments(alert.alert_id),
    })),
  });

  const trimmedQuery = searchQuery.trim();
  const visibleAlerts = alerts.flatMap((alert, index) => {
    const result = commentQueries[index];
    const comments = mergeComments(alert.alert_id, result?.data ?? [], demo);
    const matchesRule = ruleFilter === ALL_RULES || alert.rule_name === ruleFilter;
    return matchesRule && matchesQuery(alert, comments, trimmedQuery)
      ? [{ alert, comments, commentsPending: Boolean(result?.isPending), commentsFailed: Boolean(result?.isError) }]
      : [];
  });

  const isPending = serverQuery.isPending || (localEscalatedIds.length > 0 && localQuery.isPending);
  const isError = serverQuery.isError || localQuery.isError;

  return (
    <div style={WB_THEME} className="dark min-h-screen bg-bg text-fg p-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Currently Escalated</h1>
        <p className="mt-1 mb-4 text-sm text-muted">
          Changes you make are saved only in this browser.
          {" "}
          <button
            type="button"
            onClick={resetDemo}
            disabled={!hasLocalChanges(demo)}
            className="text-[#C7D2FE] underline underline-offset-2 hover:text-white transition-colors disabled:opacity-40 disabled:no-underline disabled:hover:text-[#C7D2FE]"
          >
            Reset demo
          </button>
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <div className={`relative w-full sm:w-[400px] ${CONTROL_HEIGHT_CLASS}`}>
            <input
              type="search"
              placeholder="Search rule, counterparty or comment"
              aria-label="Search escalated alerts"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full ${CONTROL_HEIGHT_CLASS} pl-10 pr-4 border border-line rounded-lg bg-white/[0.03] text-sm text-fg placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-[#635BFF]/50 focus:border-[#635BFF]/50 transition-colors`}
            />
            <svg
              className="w-5 h-5 text-muted absolute left-3 top-3"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <CustomSelect
            value={ruleFilter}
            onChange={(value) => setRuleFilter(String(value))}
            options={RULE_OPTIONS}
            className={`w-full sm:w-[220px] [&>button]:h-11 [&>button]:min-w-0`}
          />
        </div>
      </div>

      <AlertsBody
        isPending={isPending}
        isError={isError}
        onRetry={() => {
          void serverQuery.refetch();
          void localQuery.refetch();
        }}
        hasAlerts={alerts.length > 0}
        visibleCount={visibleAlerts.length}
      >
        <div className={GRID_CLASS}>
          {visibleAlerts.map(({ alert, comments, commentsPending, commentsFailed }) => (
            <AlertCard
              key={alert.alert_id}
              alert={alert}
              comments={comments}
              commentsPending={commentsPending}
              commentsFailed={commentsFailed}
            />
          ))}
        </div>
      </AlertsBody>

      {!isPending && !isError && (
        <p className="mt-6 text-sm text-muted">
          Showing {visibleAlerts.length} of {alerts.length} escalated alerts
        </p>
      )}
    </div>
  );
}

interface AlertsBodyProps {
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  hasAlerts: boolean;
  visibleCount: number;
  children: ReactNode;
}

function AlertsBody({ isPending, isError, onRetry, hasAlerts, visibleCount, children }: AlertsBodyProps) {
  if (isPending) {
    return (
      <div className={GRID_CLASS} aria-busy="true" aria-label="Loading escalated alerts">
        {Array.from({ length: SKELETON_CARD_COUNT }, (_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-line p-8">
        <p className="font-medium text-fg">The escalated alerts could not be loaded.</p>
        <p className="text-sm text-muted">Nothing was changed. Try again in a moment.</p>
        <button
          type="button"
          onClick={onRetry}
          className="px-4 py-2 border border-line rounded-lg text-fg hover:bg-white/[0.06] hover:border-[#635BFF]/50 active:scale-95 transition-all"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!hasAlerts) {
    return (
      <div className="rounded-lg border border-line p-10 text-center">
        <p className="font-medium text-fg">No escalated alerts yet.</p>
        <p className="mt-1 text-sm text-muted">Alerts you escalate from a case show up here.</p>
      </div>
    );
  }

  if (visibleCount === 0) {
    return (
      <div className="rounded-lg border border-line p-10 text-center text-muted">
        No escalated alerts match this search or rule.
      </div>
    );
  }

  return <>{children}</>;
}

interface AlertCardProps {
  alert: EscalatedAlert;
  comments: readonly DisplayComment[];
  commentsPending: boolean;
  commentsFailed: boolean;
}

function AlertCard({ alert, comments, commentsPending, commentsFailed }: AlertCardProps) {
  const latest = latestComment(comments);
  const isPattern = alert.total_amount_received !== null && alert.total_amount_received !== undefined;
  const activityDate = formatDate(latest?.timestamp ?? alert.date ?? alert.timestamp);

  return (
    <article className="flex flex-col gap-4 rounded-lg border border-line bg-[#0A0C1F] p-5">
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-muted">{alert.rule_name}</p>
          <h2 className="mt-1 font-semibold text-fg text-balance">{alert.summary}</h2>
        </div>
        {activityDate && (
          <span className="shrink-0 text-sm text-muted whitespace-nowrap tabular-nums">{activityDate}</span>
        )}
      </header>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
        <Field label="Client ID" value={String(alert.client_id)} />
        {isPattern ? (
          <Field
            label="In / Out"
            value={`${formatChf(alert.total_amount_received ?? 0)}\n${formatChf(alert.total_amount_sent ?? 0)}`}
            className="tabular-nums whitespace-pre-line"
          />
        ) : (
          <Field label="Amount" value={formatChf(alert.amount_chf)} className="tabular-nums" />
        )}
        <Field
          label={alert.is_received ? "Received from" : "Sent to"}
          value={alert.counterparty_entity}
          clamp
        />
        <div className="min-w-0">
          <dt className="text-xs text-muted mb-1">Country</dt>
          <dd className="font-medium text-fg">
            <CountryFlag countryCode={alert.country} size="sm" />
          </dd>
        </div>
      </dl>

      <div className="rounded-md border border-line bg-white/[0.02] p-3">
        <p className="text-xs text-muted">Latest comment</p>
        <CommentBody latest={latest} pending={commentsPending} failed={commentsFailed} />
      </div>

      <footer className="mt-auto flex items-center justify-between gap-3">
        <span className="text-xs text-muted tabular-nums">
          {comments.length} {comments.length === 1 ? "comment" : "comments"}
        </span>
        <Link
          href={`/client/${alert.client_id}?alert_id=${alert.alert_id}`}
          className="inline-flex items-center rounded-lg bg-[#635BFF] px-4 py-2 text-sm font-medium text-white hover:opacity-90 transition-opacity"
        >
          Open case
        </Link>
      </footer>
    </article>
  );
}

interface CommentBodyProps {
  latest: DisplayComment | undefined;
  pending: boolean;
  failed: boolean;
}

function CommentBody({ latest, pending, failed }: CommentBodyProps) {
  if (pending && !latest) {
    return <Skeleton className="mt-2 h-4 w-3/4" />;
  }
  if (failed && !latest) {
    return <p className="mt-1 text-sm text-muted">Comments could not be loaded.</p>;
  }
  if (!latest) {
    return <p className="mt-1 text-sm text-muted">No comments yet.</p>;
  }
  return (
    <>
      <p className="mt-1 text-sm text-fg">{latest.content}</p>
      <p className="mt-1 text-xs text-muted">
        {latest.author} · {formatDate(latest.timestamp)}
      </p>
    </>
  );
}

function SkeletonCard() {
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-line bg-[#0A0C1F] p-5" aria-hidden="true">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-5 w-2/3" />
        </div>
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-5 w-28" />
          </div>
        ))}
      </div>
      <div className="rounded-md border border-line bg-white/[0.02] p-3 space-y-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-32" />
      </div>
      <div className="mt-auto flex items-center justify-between">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-9 w-28" />
      </div>
    </div>
  );
}

interface FieldProps {
  label: string;
  value: string;
  className?: string;
  clamp?: boolean;
}

function Field({ label, value, className = "", clamp = false }: FieldProps) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted mb-1">{label}</dt>
      <dd
        className={`font-medium text-fg break-words ${clamp ? "line-clamp-2" : ""} ${className}`}
        title={value}
      >
        {value}
      </dd>
    </div>
  );
}
