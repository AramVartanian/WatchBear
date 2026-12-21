import type { PieSlice } from "../graphConstructors/Donut";

export type LargeValueTransactionData = {
  alert: {
    alert_id: number;
    rule_id: number;
    client_id: number;
    transaction_id: number;
    summary: string;
    status_id: number;
    timestamp: string;
  };
  transaction: {
    transaction_id: number;
    date: string;
    amount_chf: number;
    original_currency: string;
    type: string;
    counterparty_bank: string;
    counterparty_entity: string;
    is_received: boolean;
    country: string;
  };
};

export enum AlertType {
  LARGE_VAL = "LARGE_VAL",
  UNUSUAL_PATTERN = "UNUSUAL_PATTERN",
}

// On-palette slice colors.
export const IN_THRESHOLD_COLOR = "#34D399"; // emerald
export const EXCEEDS_THRESHOLD_COLOR = "#FB7185"; // rose

/**
 * Builds pie chart data for large value transactions.
 * Creates two slices:
 * - "in threshold" (emerald): The threshold value
 * - "exceeds threshold" (rose): The amount that exceeds the threshold
 */
export function buildLargeValuePieData(
  data: LargeValueTransactionData,
  threshold: number
): PieSlice[] {
  const amountChf = data.transaction.amount_chf;
  const exceedsThreshold = Math.max(0, amountChf - threshold);

  return [
    {
      id: 0,
      value: threshold,
      label: "in threshold",
      color: IN_THRESHOLD_COLOR,
    },
    {
      id: 1,
      value: exceedsThreshold,
      label: "exceeds threshold",
      color: EXCEEDS_THRESHOLD_COLOR,
    },
  ];
}

/**
 * How far a transaction amount is ABOVE the threshold, as a percentage OF THE
 * THRESHOLD: (amount - threshold) / threshold * 100. This measures how much the
 * transaction overshoots the limit (NOT the pie's in/exceeds split). Returns 0
 * when at/under the threshold or when the threshold is not positive.
 */
export function computeExceedsPercentageFromAmount(
  amountChf: number,
  threshold: number
): number {
  if (!(threshold > 0) || !(amountChf > threshold)) return 0;
  return Math.round(((amountChf - threshold) / threshold) * 100);
}

/**
 * Human-friendly label for how far a transaction exceeds the threshold.
 * Small overshoots read as "N% over"; large ones collapse to a "N× over"
 * multiplier so the pill stays compact (e.g. 48657% -> "487× over").
 */
export function formatExceedsLabel(percentOverThreshold: number): string {
  if (percentOverThreshold <= 0) return "within limit";
  if (percentOverThreshold >= 1000) {
    return `${Math.round(percentOverThreshold / 100)}× over`;
  }
  return `${percentOverThreshold}% over`;
}
