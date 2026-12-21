export type GlobePoint = {
  name: string;
  hale: number;
};

import type { TxLike } from "./txTypes";

/**
 * Build globeHale-style data from transactions.
 *
 * - Groups by origin_country
 * - name = origin_country
 * - hale = sum(amount_chf) for that origin_country
 */
export function buildGlobeDataFromTransactions(
  txs: TxLike[],
  opts?: { maxPoints?: number }
): GlobePoint[] {
  const totals = new Map<string, number>();

  for (const tx of txs) {
    const country = tx.country || "UNKNOWN";
    const amount = Number(tx.amount_chf) || 0;
    totals.set(country, (totals.get(country) ?? 0) + amount);
  }

  let entries = Array.from(totals.entries());
  entries.sort((a, b) => b[1] - a[1]);

  if (opts?.maxPoints && opts.maxPoints > 0) {
    entries = entries.slice(0, opts.maxPoints);
  }

  return entries.map(([name, hale]) => ({
    name,
    hale,
  }));
}
