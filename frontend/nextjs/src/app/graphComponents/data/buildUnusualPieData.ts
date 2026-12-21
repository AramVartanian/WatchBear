import type { UnusualAlertData } from "./buildUnusualGlobeData";
import {
  extractTransactions as getTransactions,
  UnusualDisplayMode,
} from "./buildUnusualGlobeData";
import type { PieSlice } from "../graphConstructors/DonutStyled";

const MAX_SLICES = 7;
const INCOMING_GREEN = "#34D399";
const OUTGOING_RED = "#FB7185";

/** Label format: "Entity (incoming)" or "Entity (outgoing)" */
function sliceLabel(entity: string, direction: "incoming" | "outgoing"): string {
  return `${entity} (${direction})`;
}

/**
 * Builds pie chart data for unusual transaction patterns.
 * Groups by counterparty AND direction (incoming/outgoing).
 * Incoming = green, outgoing = red (one colour per direction).
 * Limits to top MAX_SLICES (counterparty, direction) pairs; rest in "Other".
 * Triggering slice always gets its own slice (never in Other).
 */
export function buildUnusualPieData(
  alertData: UnusualAlertData,
  displayMode: UnusualDisplayMode = UnusualDisplayMode.TOTAL_AMOUNT
): {
  data: PieSlice[];
  otherCounterparties: string[];
  otherIncomingKeys: string[];
  otherOutgoingKeys: string[];
} {
  const transactions = getTransactions(alertData);

  const triggering = transactions.find((tx) => tx.is_triggering_transaction);
  const triggeringKey = triggering
    ? sliceLabel(
        triggering.counterparty.entity || "Unknown",
        triggering.direction
      )
    : null;

  // Group by (counterparty, direction) - key is "Entity (incoming)" or "Entity (outgoing)"
  const map = new Map<string, number>();
  transactions.forEach((tx) => {
    const entity = tx.counterparty.entity || "Unknown";
    const key = sliceLabel(entity, tx.direction);
    const weight =
      displayMode === UnusualDisplayMode.TRANSACTION_COUNT ? 1 : tx.amount_chf;
    map.set(key, (map.get(key) || 0) + weight);
  });

  const sorted = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);

  const topEntries = sorted.slice(0, MAX_SLICES);
  let remaining = sorted.slice(MAX_SLICES);

  // If triggering would be in Other, pull it out
  if (triggeringKey && remaining.some(([k]) => k === triggeringKey)) {
    remaining = remaining.filter(([k]) => k !== triggeringKey);
    const entry = sorted.find(([k]) => k === triggeringKey)!;
    topEntries.push(entry);
  }

  const otherIncoming = remaining.filter(([k]) => k.endsWith("(incoming)"));
  const otherOutgoing = remaining.filter(([k]) => k.endsWith("(outgoing)"));
  const otherCounterparties = remaining.map(([k]) => k);
  const otherIncomingTotal = otherIncoming.reduce((sum, [, v]) => sum + v, 0);
  const otherOutgoingTotal = otherOutgoing.reduce((sum, [, v]) => sum + v, 0);

  const getColor = (key: string): string => {
    const isIncoming = key.endsWith("(incoming)");
    return isIncoming ? INCOMING_GREEN : OUTGOING_RED;
  };

  const pieSlices: PieSlice[] = topEntries.map(([key, value], index) => ({
    id: index,
    value,
    label: key,
    color: getColor(key),
  }));

  if (otherIncomingTotal > 0) {
    pieSlices.push({
      id: pieSlices.length,
      value: otherIncomingTotal,
      label: "Other (incoming)",
      color: INCOMING_GREEN,
    });
  }
  if (otherOutgoingTotal > 0) {
    pieSlices.push({
      id: pieSlices.length,
      value: otherOutgoingTotal,
      label: "Other (outgoing)",
      color: OUTGOING_RED,
    });
  }

  return {
    data: pieSlices,
    otherCounterparties,
    otherIncomingKeys: otherIncoming.map(([k]) => k),
    otherOutgoingKeys: otherOutgoing.map(([k]) => k),
  };
}
