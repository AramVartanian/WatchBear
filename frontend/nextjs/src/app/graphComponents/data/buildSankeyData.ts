// buildSankeyData.ts
import { COUNTRIES } from "../../rules/page";

export type SankeyNodeData = {
  name: string;
  category: string;
};

export type SankeyLinkData = {
  source: string;
  target: string;
  value: number;
};

export type SankeyData = {
  nodes: SankeyNodeData[];
  links: SankeyLinkData[];
};

// Raw transaction from JSON (database structure)
export interface RawSmurfTransaction {
  transaction_id: number;
  date: string;
  client_id: number;
  amount_chf: number;
  original_currency: string;
  type: string;
  counterparty_bank: string | null;
  counterparty_entity: string | null;
  is_received: boolean;
  country: string; // ISO country code
}

// Raw alert from JSON
export interface SmurfingAlert {
  alert_id: number;
  rule_id: number;
  client_id: number;
  transaction_id: number;
  summary: string;
  status_id: number;
  timestamp: string;
}

// Input data structure: array [alert, ...transactions]
export type SmurfingPatternAlert = [SmurfingAlert, ...RawSmurfTransaction[]];

// Internal transaction structure (for compatibility with existing code)
export type Transaction = {
  transaction_id: number;
  transaction_date: string;
  amount_chf: number;
  original_currency: string;
  transaction_type: string;
  counterparty_entity: string;
  counterparty_bank: string;
  is_received: boolean;
  counterparty_country: string; // Full country name
};

// Helper function to convert ISO country codes to country names
function convertCountryCodeToName(code: string): string {
  const countryCodeToName = new Map(COUNTRIES.map((c) => [c.code, c.name]));
  return countryCodeToName.get(code) || code;
}

// Helper function to extract and transform transactions from the array structure
export function getTransactionsFromSmurfAlertData(
  alertData: SmurfingPatternAlert
): Transaction[] {
  const rawTransactions = alertData.slice(1) as RawSmurfTransaction[];

  return rawTransactions.map((tx) => ({
    transaction_id: tx.transaction_id,
    transaction_date: tx.date,
    amount_chf: tx.amount_chf,
    original_currency: tx.original_currency,
    transaction_type: tx.type,
    counterparty_entity: tx.counterparty_entity || "",
    counterparty_bank: tx.counterparty_bank || "",
    is_received: tx.is_received,
    counterparty_country: convertCountryCodeToName(tx.country), // Convert ISO code to full name
  }));
}

// Helper function to get alert info from the new data format
export function getAlertFromSmurfAlertData(
  alertData: SmurfingPatternAlert
): SmurfingAlert {
  return alertData[0];
}

// Helper function to calculate totals from transactions
export function calculateSmurfTotals(transactions: Transaction[]): {
  total_amount_received: number;
  total_amount_sent: number;
} {
  let total_amount_received = 0;
  let total_amount_sent = 0;

  transactions.forEach((tx) => {
    if (tx.is_received) {
      total_amount_received += tx.amount_chf;
    } else {
      total_amount_sent += tx.amount_chf;
    }
  });

  return { total_amount_received, total_amount_sent };
}

export function buildSankeyData(alertData: SmurfingPatternAlert): SankeyData {
  const alert = getAlertFromSmurfAlertData(alertData);
  const transactions = getTransactionsFromSmurfAlertData(alertData);
  const totals = calculateSmurfTotals(transactions);

  const clientLabel = `Client #${alert.client_id}`;
  const receivedLabel = `Total Received: CHF ${formatAmount(
    totals.total_amount_received
  )}`;
  const sentLabel = `Total Sent: CHF ${formatAmount(totals.total_amount_sent)}`;

  const nodes: SankeyNodeData[] = [
    { name: clientLabel, category: "client" },
    { name: receivedLabel, category: "summary_received" },
    { name: sentLabel, category: "summary_sent" },
  ];

  const links: SankeyLinkData[] = [];
  const incomingTxs = transactions.filter((tx) => tx.is_received);
  const outgoingTxs = transactions.filter((tx) => !tx.is_received);

  // Incoming transactions: counterparty -> client -> Total Received
  incomingTxs.forEach((tx) => {
    const counterpartyLabel = `${tx.counterparty_entity} (${tx.counterparty_country})`;
    const counterpartyNode = {
      name: counterpartyLabel,
      category: "counterparty_incoming",
    };

    if (!nodes.find((n) => n.name === counterpartyLabel)) {
      nodes.push(counterpartyNode);
    }

    // Counterparty -> Client
    links.push({
      source: counterpartyLabel,
      target: clientLabel,
      value: tx.amount_chf,
    });
  });

  // Outgoing transactions: client -> Total Sent -> counterparty
  outgoingTxs.forEach((tx) => {
    const counterpartyLabel = `${tx.counterparty_entity} (${tx.counterparty_country})`;
    const counterpartyNode = {
      name: counterpartyLabel,
      category: "counterparty_outgoing",
    };

    if (!nodes.find((n) => n.name === counterpartyLabel)) {
      nodes.push(counterpartyNode);
    }

    // Total Sent -> Counterparty
    links.push({
      source: sentLabel,
      target: counterpartyLabel,
      value: tx.amount_chf,
    });
  });

  // Client -> Total Received (aggregates all incoming)
  links.push({
    source: clientLabel,
    target: receivedLabel,
    value: totals.total_amount_received,
  });

  // Client -> Total Sent (aggregates all outgoing)
  links.push({
    source: clientLabel,
    target: sentLabel,
    value: totals.total_amount_sent,
  });

  return { nodes, links };
}

function formatAmount(amount: number): string {
  return amount.toLocaleString("en-CH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default buildSankeyData;
