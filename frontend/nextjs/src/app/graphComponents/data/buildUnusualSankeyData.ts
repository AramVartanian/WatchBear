import type { UnusualAlertData } from "./buildUnusualGlobeData";
import {
  extractTransactions,
  type UnusualTransaction,
} from "./buildUnusualGlobeData";
import type { SankeyData, SankeyLinkData } from "./buildSankeyData";

/** Arms smaller than this fraction of the largest transaction (per direction) are aggregated into "Other" */
const SMALL_ARM_THRESHOLD = 0.2;

function formatAmount(amount: number): string {
  return amount.toLocaleString("en-CH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function processDirection(
  txs: UnusualTransaction[],
  direction: "incoming" | "outgoing",
  maxAmount: number,
  clientLabel: string,
  sentLabel: string,
  nodes: { name: string; category: string }[],
  links: (SankeyLinkData & { isTriggering?: boolean })[],
  triggeringLinkKeys: Set<string>,
  otherTxIds: number[]
) {
  const valid = txs.filter(
    (tx) => tx.amount_chf > 0 && Number.isFinite(tx.amount_chf)
  );
  const triggering = valid.filter((tx) => tx.is_triggering_transaction);
  const nonTriggering = valid.filter((tx) => !tx.is_triggering_transaction);

  const threshold = maxAmount * SMALL_ARM_THRESHOLD;

  const otherLabel =
    direction === "incoming"
      ? "Other incoming transactions"
      : "Other outgoing transactions";
  const category =
    direction === "incoming"
      ? "counterparty_incoming"
      : "counterparty_outgoing";

  // Non-triggering: aggregate if amount < 20% of average
  const toKeep = nonTriggering.filter((tx) => tx.amount_chf >= threshold);
  const toAggregate = nonTriggering.filter((tx) => tx.amount_chf < threshold);

  if (direction === "incoming") {
    toKeep.forEach((tx) => {
      const counterpartyLabel = `${tx.counterparty.entity || "Unknown"} (${tx.country})`;
      if (!nodes.find((n) => n.name === counterpartyLabel)) {
        nodes.push({ name: counterpartyLabel, category });
      }
      links.push({
        source: counterpartyLabel,
        target: clientLabel,
        value: tx.amount_chf,
        isTriggering: false,
      });
    });

    const otherTotal = toAggregate.reduce((s, tx) => s + tx.amount_chf, 0);
    if (otherTotal > 0) {
      nodes.push({ name: otherLabel, category });
      links.push({
        source: otherLabel,
        target: clientLabel,
        value: otherTotal,
        isTriggering: false,
      });
      toAggregate.forEach((tx) => otherTxIds.push(tx.transaction_id));
    }

    triggering.forEach((tx) => {
      const counterpartyLabel = `${tx.counterparty.entity || "Unknown"} (${tx.country})`;
      if (!nodes.find((n) => n.name === counterpartyLabel)) {
        nodes.push({ name: counterpartyLabel, category });
      }
      const linkKey = `${counterpartyLabel}|${clientLabel}`;
      links.push({
        source: counterpartyLabel,
        target: clientLabel,
        value: tx.amount_chf,
        isTriggering: true,
      });
      triggeringLinkKeys.add(linkKey);
    });
  } else {
    toKeep.forEach((tx) => {
      const counterpartyLabel = `${tx.counterparty.entity || "Unknown"} (${tx.country})`;
      if (!nodes.find((n) => n.name === counterpartyLabel)) {
        nodes.push({ name: counterpartyLabel, category });
      }
      links.push({
        source: sentLabel,
        target: counterpartyLabel,
        value: tx.amount_chf,
        isTriggering: false,
      });
    });

    const otherTotal = toAggregate.reduce((s, tx) => s + tx.amount_chf, 0);
    if (otherTotal > 0) {
      nodes.push({ name: otherLabel, category });
      links.push({
        source: sentLabel,
        target: otherLabel,
        value: otherTotal,
        isTriggering: false,
      });
      toAggregate.forEach((tx) => otherTxIds.push(tx.transaction_id));
    }

    triggering.forEach((tx) => {
      const counterpartyLabel = `${tx.counterparty.entity || "Unknown"} (${tx.country})`;
      if (!nodes.find((n) => n.name === counterpartyLabel)) {
        nodes.push({ name: counterpartyLabel, category });
      }
      const linkKey = `${sentLabel}|${counterpartyLabel}`;
      links.push({
        source: sentLabel,
        target: counterpartyLabel,
        value: tx.amount_chf,
        isTriggering: true,
      });
      triggeringLinkKeys.add(linkKey);
    });
  }
}

/**
 * Builds Sankey data for Unusual Transaction alerts.
 * Arms smaller than 20% of the largest transaction (per direction) are
 * aggregated into "Other incoming/outgoing transactions", except for the
 * triggering transaction, which always stays as its own arm.
 */
export function buildUnusualSankeyData(alertData: UnusualAlertData): {
  data: SankeyData;
  triggeringLinkKeys: Set<string>;
  otherIncomingTxIds: number[];
  otherOutgoingTxIds: number[];
} {
  const transactions = extractTransactions(alertData);
  const alert = alertData[0];
  const clientLabel = `Client #${alert.client_id}`;

  const totals = { received: 0, sent: 0 };
  transactions.forEach((tx) => {
    if (tx.direction === "incoming") totals.received += tx.amount_chf;
    else totals.sent += tx.amount_chf;
  });

  const receivedLabel = `Total Received: CHF ${formatAmount(totals.received)}`;
  const sentLabel = `Total Sent: CHF ${formatAmount(totals.sent)}`;

  const nodes: { name: string; category: string }[] = [
    { name: clientLabel, category: "client" },
    { name: receivedLabel, category: "summary_received" },
    { name: sentLabel, category: "summary_sent" },
  ];

  const links: (SankeyLinkData & { isTriggering?: boolean })[] = [];
  const triggeringLinkKeys = new Set<string>();
  const otherIncomingTxIds: number[] = [];
  const otherOutgoingTxIds: number[] = [];

  const incomingTxs = transactions.filter((tx) => tx.direction === "incoming");
  const outgoingTxs = transactions.filter((tx) => tx.direction === "outgoing");

  const incomingValid = incomingTxs.filter(
    (tx) => tx.amount_chf > 0 && Number.isFinite(tx.amount_chf)
  );
  const outgoingValid = outgoingTxs.filter(
    (tx) => tx.amount_chf > 0 && Number.isFinite(tx.amount_chf)
  );
  const maxIncoming =
    incomingValid.length > 0
      ? Math.max(...incomingValid.map((tx) => tx.amount_chf))
      : 0;
  const maxOutgoing =
    outgoingValid.length > 0
      ? Math.max(...outgoingValid.map((tx) => tx.amount_chf))
      : 0;

  processDirection(
    incomingTxs,
    "incoming",
    maxIncoming,
    clientLabel,
    sentLabel,
    nodes,
    links,
    triggeringLinkKeys,
    otherIncomingTxIds
  );
  processDirection(
    outgoingTxs,
    "outgoing",
    maxOutgoing,
    clientLabel,
    sentLabel,
    nodes,
    links,
    triggeringLinkKeys,
    otherOutgoingTxIds
  );

  if (totals.received > 0) {
    links.push({
      source: clientLabel,
      target: receivedLabel,
      value: totals.received,
    });
  }

  if (totals.sent > 0) {
    links.push({
      source: clientLabel,
      target: sentLabel,
      value: totals.sent,
    });
  }

  const validLinks = links.filter(
    (l) => l.value > 0 && Number.isFinite(l.value)
  );

  return {
    data: { nodes, links: validLinks },
    triggeringLinkKeys,
    otherIncomingTxIds,
    otherOutgoingTxIds,
  };
}
