import type {
  SankeyData,
  SankeyNodeData,
  SankeyLinkData,
} from "./buildSankeyData";
import type { PassThroughAlertData } from "./buildPassThroughData";
import {
  getTransactionsFromAlertData,
  getAlertFromAlertData,
} from "./buildPassThroughData";

/**
 * Builds Sankey diagram data for pass-through alerts.
 * Shows flow: Counterparties → Client → Counterparties
 * Note: Amounts are already in CHF.
 * Accepts array structure [alert, ...transactions] and converts internally.
 */
export function buildPassThroughSankeyData(
  alertData: PassThroughAlertData
): SankeyData {
  const alert = getAlertFromAlertData(alertData);
  const transactions = getTransactionsFromAlertData(alertData);
  const clientLabel = `Client #${alert.client_id}`;

  const nodes: SankeyNodeData[] = [{ name: clientLabel, category: "client" }];

  const links: SankeyLinkData[] = [];

  // Process incoming transactions
  const incomingTxs = transactions.filter((tx) => tx.direction === "in");
  const incomingByCounterparty = new Map<string, number>();

  incomingTxs.forEach((tx) => {
    const counterpartyLabel = `${tx.counterparty.entity} (${tx.country})`;
    // Amounts are already in CHF
    incomingByCounterparty.set(
      counterpartyLabel,
      (incomingByCounterparty.get(counterpartyLabel) || 0) + tx.amount
    );
  });

  // Add incoming counterparty nodes and links
  incomingByCounterparty.forEach((amount, counterpartyLabel) => {
    if (!nodes.find((n) => n.name === counterpartyLabel)) {
      nodes.push({
        name: counterpartyLabel,
        category: "counterparty_incoming",
      });
    }
    links.push({
      source: counterpartyLabel,
      target: clientLabel,
      value: amount,
    });
  });

  // Process outgoing transactions
  const outgoingTxs = transactions.filter((tx) => tx.direction === "out");
  const outgoingByCounterparty = new Map<string, number>();

  outgoingTxs.forEach((tx) => {
    const counterpartyLabel = `${tx.counterparty.entity} (${tx.country})`;
    // Amounts are already in CHF
    outgoingByCounterparty.set(
      counterpartyLabel,
      (outgoingByCounterparty.get(counterpartyLabel) || 0) + tx.amount
    );
  });

  // Add outgoing counterparty nodes and links
  outgoingByCounterparty.forEach((amount, counterpartyLabel) => {
    if (!nodes.find((n) => n.name === counterpartyLabel)) {
      nodes.push({
        name: counterpartyLabel,
        category: "counterparty_outgoing",
      });
    }
    links.push({
      source: clientLabel,
      target: counterpartyLabel,
      value: amount,
    });
  });

  return { nodes, links };
}
