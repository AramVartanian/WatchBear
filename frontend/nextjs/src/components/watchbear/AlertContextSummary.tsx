"use client";

import { useState } from "react";
import CountryFlag from "@/components/CountryFlag";
import { useRules } from "@/contexts/RulesContext";
import { useLargeValueThreshold } from "@/contexts/LargeValueThresholdContext";
import { computeExceedsPercentageFromAmount, formatExceedsLabel } from "@/app/graphComponents/data/buildLargeValuePieData";

// Rule 1 = "Large Value Transactions", parameter 0 = "Transaction absolute amount >=".
const LARGE_VALUE_RULE_ID = 1;
const LARGE_VALUE_THRESHOLD_PARAM_INDEX = 0;

/** Parses "CHF 212,146.58" (or "CHF 212146.58") into a number, or null. */
function parseChfAmount(text: string): number | null {
  const match = text.match(/CHF\s*([\d.,]+)/i);
  if (!match) return null;
  const numeric = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(numeric) ? numeric : null;
}

/** Formats a number with thousands separators, e.g. 100000 -> "100,000". */
function formatWithSeparators(value: number): string {
  return value.toLocaleString("en-US");
}

/**
 * Derives the account average from an amount that is `percent`% above/below the
 * average: avg = amount / (1 + P/100). Returns null when it cannot be computed.
 */
function deriveAverageFromDeviation(
  amountChf: number | null,
  percent: string
): number | null {
  if (amountChf === null || !Number.isFinite(amountChf)) return null;
  const numericPercent = Number(percent.replace(/[%,]/g, ""));
  if (!Number.isFinite(numericPercent)) return null;
  const factor = 1 + numericPercent / 100;
  if (factor <= 0) return null;
  return Math.round(amountChf / factor);
}

/**
 * Parses a backend alert "summary" string into a clean primary label plus an
 * optional deviation/diff badge (icon + percentage) or a high-risk-jurisdiction
 * badge (icon + country + flag), so the alert-context card shows a designed
 * metric instead of a long sentence.
 *
 * Handled shapes (frontend-only; the backend text is authoritative for numbers):
 *   "Unusual pattern: CHF 748,477.44 (2015% above avg)"
 *   "Pass-through: CHF 90,610.51 in, CHF 86,580.77 out (4.4% diff)"
 *   "Transaction involves a counterparty in a high-risk jurisdiction: North Korea"
 *   "Large transaction of CHF 212,146.58"
 *   "Smurfing: 14 small transactions totaling CHF 94,658.82"
 *   anything else → shown verbatim, no badge
 */

type Badge =
  | { kind: "above" | "below"; percent: string; amountChf: number | null }
  | { kind: "diff"; percent: string }
  | { kind: "risk"; country: string }
  | { kind: "large"; amountChf: number };

function ArrowUp() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 19V5M5 12l7-7 7 7" />
    </svg>
  );
}
function ArrowDown() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 5v14M19 12l-7 7-7-7" />
    </svg>
  );
}
function DiffIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M8 7h12M8 7l3-3M8 7l3 3M16 17H4m12 0l-3-3m3 3l-3 3" />
    </svg>
  );
}
function WarnIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
    </svg>
  );
}

function parse(summary: string): { primary: string; badge: Badge | null } {
  const s = summary ?? "";

  // High-risk jurisdiction: "...high-risk jurisdiction: North Korea"
  const risk = s.match(/high[-\s]?risk\s+jurisdiction:\s*(.+)$/i);
  if (risk) {
    return {
      primary: "High-risk counterparty",
      badge: { kind: "risk", country: risk[1].trim() },
    };
  }

  // "(NN% above avg)" / "(NN% below avg)"
  const dev = s.match(/\(([\d.,]+)%\s*(above|below)\s*avg\)/i);
  if (dev) {
    const amt = s.match(/CHF\s*[\d.,]+/i)?.[0] ?? s.split("(")[0].trim();
    return {
      primary: amt.startsWith("CHF") ? amt : s.split("(")[0].trim(),
      badge: {
        kind: dev[2].toLowerCase() === "below" ? "below" : "above",
        percent: `${dev[1]}%`,
        amountChf: parseChfAmount(s),
      },
    };
  }

  // "(N.N% diff)"
  const diff = s.match(/\(([\d.,]+)%\s*diff\)/i);
  if (diff) {
    return {
      primary: s.split("(")[0].replace(/^[A-Za-z-]+:\s*/, "").trim(),
      badge: { kind: "diff", percent: `${diff[1]}%` },
    };
  }

  // "Large transaction of CHF 212,146.58"
  if (/large\s+transaction\s+of\s+chf/i.test(s)) {
    const amountChf = parseChfAmount(s);
    if (amountChf !== null) {
      return { primary: s, badge: { kind: "large", amountChf } };
    }
  }

  return { primary: s, badge: null };
}

export default function AlertContextSummary({ summary }: { summary: string }) {
  const { primary, badge } = parse(summary);
  const [hovered, setHovered] = useState(false);
  // Real Large-Value threshold from the rules (Rule 1, param 0). Only meaningful
  // for the "large" badge, but the hook must run unconditionally.
  const { getThresholdForRule } = useRules();
  const rulesThreshold = getThresholdForRule(
    LARGE_VALUE_RULE_ID,
    LARGE_VALUE_THRESHOLD_PARAM_INDEX
  );
  // When rendered under a LargeValueThresholdProvider, the pill tracks the live
  // threshold from the Large-Value pie input; otherwise it uses the static rule.
  const sharedThreshold = useLargeValueThreshold();
  const largeValueThreshold = sharedThreshold
    ? sharedThreshold.threshold
    : rulesThreshold;

  if (!badge) {
    return <span className="text-base font-semibold leading-8 text-fg">{primary}</span>;
  }

  if (badge.kind === "large") {
    const exceedsPercent = computeExceedsPercentageFromAmount(
      badge.amountChf,
      largeValueThreshold
    );
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 min-h-8">
        <span className="text-base font-semibold leading-8 text-fg">{primary}</span>
        <span
          className="relative inline-flex"
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
        >
          <span className="inline-flex h-8 items-center gap-1.5 px-3 rounded-full border text-sm font-semibold leading-none tabular-nums cursor-default bg-[#FB7185]/15 text-[#FB7185] border-[#FB7185]/30">
            <WarnIcon />
            {formatExceedsLabel(exceedsPercent)}
          </span>

          {/* Custom designed hover tooltip (replaces the native title tooltip) */}
          <span
            className={`pointer-events-none absolute left-1/2 top-full z-30 mt-2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-[#635BFF]/30 bg-[#0A0C1F]/95 px-3 py-2 text-xs font-medium text-[#EDF0FF] shadow-[0_10px_40px_rgba(0,0,0,0.6)] backdrop-blur-sm transition-all duration-150 ${
              hovered ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-1"
            }`}
          >
            Threshold: CHF {formatWithSeparators(largeValueThreshold)}
          </span>
        </span>
      </div>
    );
  }

  if (badge.kind === "risk") {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 min-h-8">
        <span className="text-base font-semibold leading-8 text-fg">{primary}</span>
        <span className="inline-flex h-8 items-center gap-1.5 px-3 rounded-full border text-sm font-semibold leading-none tabular-nums bg-[#FB7185]/15 text-[#FB7185] border-[#FB7185]/30">
          <WarnIcon />
          <span>{badge.country}</span>
          <span className="[&_span]:text-[#FB7185]">
            <CountryFlag countryCode={badge.country} showName={false} showCode={false} size="sm" />
          </span>
        </span>
      </div>
    );
  }

  const styles =
    badge.kind === "above"
      ? "bg-[#FB7185]/15 text-[#FB7185] border-[#FB7185]/30"
      : badge.kind === "below"
        ? "bg-[#34D399]/15 text-[#34D399] border-[#34D399]/30"
        : "bg-[#FBBF24]/15 text-[#FBBF24] border-[#FBBF24]/30";

  // For "above": amount = avg * (1 + P/100). For "below": amount = avg * (1 - P/100).
  const signedPercent =
    badge.kind === "below" ? `-${badge.percent}` : badge.percent;
  const derivedAverage =
    badge.kind === "diff"
      ? null
      : deriveAverageFromDeviation(badge.amountChf, signedPercent);

  const tip =
    badge.kind === "diff"
      ? `${badge.percent} difference between money in and money out`
      : derivedAverage !== null
        ? `${badge.percent} ${badge.kind} the account average (avg ≈ CHF ${formatWithSeparators(derivedAverage)})`
        : `${badge.percent} ${badge.kind} the account average transaction size`;

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 min-h-8">
      <span className="text-base font-semibold leading-8 text-fg">{primary}</span>
      <span
        className="relative inline-flex"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <span
          className={`inline-flex h-8 items-center gap-1.5 px-3 rounded-full border text-sm font-semibold leading-none tabular-nums cursor-default ${styles}`}
        >
          {badge.kind === "above" ? <ArrowUp /> : badge.kind === "below" ? <ArrowDown /> : <DiffIcon />}
          {badge.percent}
          <span className="opacity-70 font-normal">{badge.kind === "diff" ? "diff" : "vs avg"}</span>
        </span>

        {/* Custom designed hover tooltip (replaces the native title tooltip) */}
        <span
          className={`pointer-events-none absolute left-1/2 top-full z-30 mt-2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-[#635BFF]/30 bg-[#0A0C1F]/95 px-3 py-2 text-xs font-medium text-[#EDF0FF] shadow-[0_10px_40px_rgba(0,0,0,0.6)] backdrop-blur-sm transition-all duration-150 ${
            hovered ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-1"
          }`}
        >
          {tip}
        </span>
      </span>
    </div>
  );
}
