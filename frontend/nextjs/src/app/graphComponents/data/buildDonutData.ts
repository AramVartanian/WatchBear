import type { PieDataProps, PieSlice } from "../graphConstructors/Donut";
import type { TxLike } from "./txTypes";

/**
 * Build Pie chart data from a list of transactions.
 *
 * - Groups transactions by counterparty
 * - value = sum(amount_chf) for that counterparty
 * - label = counterparty
 * - Limits to top 6 counterparties, groups rest as "Other"
 * - "UNKNOWN" counterparties are automatically included in "Other"
 */
export function createDonutDataFromTransactions(
  txs: TxLike[],
  opts?: { maxSlices?: number }
): PieDataProps {
  const totals = new Map<string, number>();
  let otherTotal = 0;

  for (const tx of txs) {
    const counterparty = tx.counterparty_entity || "UNKNOWN";
    const amount = Math.abs(Number(tx.amount_chf) || 0);

    // Automatically count UNKNOWN as Other
    if (counterparty === "UNKNOWN") {
      otherTotal += amount;
    } else {
      totals.set(counterparty, (totals.get(counterparty) ?? 0) + amount);
    }
  }

  let entries = Array.from(totals.entries());

  // Sort descending by value so biggest counterparties are shown first
  entries.sort((a, b) => b[1] - a[1]);

  // Limit to 6 counterparties (default to 6 if not specified)
  const maxTop = opts?.maxSlices && opts.maxSlices > 0 ? Math.min(opts.maxSlices, 6) : 6;

  if (entries.length > maxTop) {
    // Take top N and sum the rest into "Other"
    const topEntries = entries.slice(0, maxTop);
    const remainingEntries = entries.slice(maxTop);

    for (const [, value] of remainingEntries) {
      otherTotal += value;
    }

    entries = topEntries;
  }

  const data: PieSlice[] = entries.map(([counterparty, value], idx) => ({
    id: idx,
    value,
    label: counterparty,
  }));

  // Add "Other" category if there's any
  if (otherTotal > 0) {
    data.push({
      id: data.length,
      value: otherTotal,
      label: "Other",
    });
  }

  return { data };
}
