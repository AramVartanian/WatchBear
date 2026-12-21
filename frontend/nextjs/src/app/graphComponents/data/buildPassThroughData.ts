import { format, parseISO, addDays } from "date-fns";
import { BarDisplayMode } from "./buildSmurfBarGraphData";
import { COUNTRIES } from "../../rules/page";

// Raw transaction from JSON (database structure)
export interface RawPassThroughTransaction {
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
export interface RawPassThroughAlert {
  alert_id: number;
  rule_id: number;
  client_id: number;
  transaction_id: number;
  summary: string;
  status_id: number;
  timestamp: string;
}

// Input data structure: array [alert, ...transactions]
export type PassThroughAlertData = [
  RawPassThroughAlert,
  ...RawPassThroughTransaction[]
];

// Internal transaction structure (for compatibility with existing code)
export type PassThroughTransaction = {
  id: number;
  date: string;
  amount: number;
  currency: string;
  type: string;
  direction: "in" | "out";
  counterparty: { entity: string; bank: string };
  country: string; // Full country name
};

// Helper function to convert ISO country codes to country names
function convertCountryCodeToName(code: string): string {
  const countryCodeToName = new Map(COUNTRIES.map((c) => [c.code, c.name]));
  return countryCodeToName.get(code) || code;
}

// Helper function to extract and transform transactions from the array structure
export function getTransactionsFromAlertData(
  alertData: PassThroughAlertData
): PassThroughTransaction[] {
  const rawTransactions = alertData.slice(1) as RawPassThroughTransaction[];

  return rawTransactions.map((tx) => ({
    id: tx.transaction_id,
    date: tx.date,
    amount: tx.amount_chf, // Amounts are already in CHF
    currency: tx.original_currency,
    type: tx.type,
    direction: tx.is_received ? "in" : "out",
    counterparty: {
      entity: tx.counterparty_entity || "",
      bank: tx.counterparty_bank || "",
    },
    country: convertCountryCodeToName(tx.country), // Convert ISO code to full name
  }));
}

// Helper function to get alert info from the new data format
export function getAlertFromAlertData(
  alertData: PassThroughAlertData
): RawPassThroughAlert {
  return alertData[0];
}

// Exchange rates: CHF value of 1 unit of foreign currency
// Example: USD: 1.11 means 1 USD = 1.11 CHF
const EXCHANGE_RATES: Record<string, number> = {
  CHF: 1.0,
  USD: 1.11, // 1 USD = 1.11 CHF
  EUR: 1.05, // 1 EUR = 1.05 CHF
  GBP: 1.15, // 1 GBP = 1.15 CHF
  JPY: 0.0067, // 1 JPY = 0.0067 CHF (approximately 150 JPY = 1 CHF)
};

export function convertToCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string
): number {
  if (fromCurrency === toCurrency) return amount;

  // If converting to CHF, use the rate directly
  if (toCurrency === "CHF") {
    const rate = EXCHANGE_RATES[fromCurrency] || 1.0;
    return amount * rate;
  }

  // If converting from CHF, divide by the target rate
  if (fromCurrency === "CHF") {
    const rate = EXCHANGE_RATES[toCurrency] || 1.0;
    return amount / rate;
  }

  // Convert via CHF: fromCurrency -> CHF -> toCurrency
  const fromRate = EXCHANGE_RATES[fromCurrency] || 1.0;
  const toRate = EXCHANGE_RATES[toCurrency] || 1.0;
  const chfAmount = amount * fromRate;
  return chfAmount / toRate;
}

export function getAvailableCurrencies(
  transactions: PassThroughTransaction[]
): string[] {
  const currencies = new Set<string>();
  transactions.forEach((tx) => {
    if (tx.currency) currencies.add(tx.currency);
  });
  return Array.from(currencies).sort();
}

export type PassThroughBarData = {
  labels: string[]; // Dates in YYYY-MM-DD format
  values: number[]; // Transaction amounts (positive for "in", negative for "out")
  cumulativeNet: number[]; // Cumulative net total at each point
};

/**
 * Builds bar chart data for pass-through alerts.
 * Can create one bar per transaction or aggregate by day.
 * Note: Amounts are already in CHF.
 * Accepts array structure [alert, ...transactions] and converts internally.
 */
export function buildPassThroughBarData(
  alertData: PassThroughAlertData,
  mode: BarDisplayMode = BarDisplayMode.BY_TRANSACTION
): PassThroughBarData {
  const transactions = getTransactionsFromAlertData(alertData);

  if (!transactions || transactions.length === 0) {
    return { labels: [], values: [], cumulativeNet: [] };
  }

  if (mode === BarDisplayMode.BY_DAY) {
    // Aggregate by day (original behavior)
    let minDate: Date | null = null;
    let maxDate: Date | null = null;

    for (const tx of transactions) {
      try {
        const date = parseISO(tx.date);
        if (isNaN(date.getTime())) continue;

        if (!minDate || date < minDate) minDate = date;
        if (!maxDate || date > maxDate) maxDate = date;
      } catch (e) {
        console.warn("Invalid transaction date:", tx.date, e);
      }
    }

    if (!minDate || !maxDate) {
      return { labels: [], values: [], cumulativeNet: [] };
    }

    // Create date range (one day steps)
    const labels: string[] = [];
    const dailyTotals = new Map<string, number>();
    let currentDate = minDate;

    while (currentDate <= maxDate) {
      const dateStr = format(currentDate, "yyyy-MM-dd");
      labels.push(dateStr);
      dailyTotals.set(dateStr, 0);
      currentDate = addDays(currentDate, 1);
    }

    // Process transactions and group by day
    for (const tx of transactions) {
      try {
        const date = parseISO(tx.date);
        if (isNaN(date.getTime())) continue;

        const dateStr = format(date, "yyyy-MM-dd");

        // Positive for "in", negative for "out"
        const signedAmount = tx.direction === "in" ? tx.amount : -tx.amount;
        dailyTotals.set(
          dateStr,
          (dailyTotals.get(dateStr) || 0) + signedAmount
        );
      } catch (e) {
        console.warn("Error processing transaction:", tx, e);
      }
    }

    // Build values array and calculate cumulative net
    const values: number[] = [];
    const cumulativeNet: number[] = [];
    let runningTotal = 0;

    for (const dateStr of labels) {
      const dailyTotal = dailyTotals.get(dateStr) || 0;
      values.push(dailyTotal);
      runningTotal += dailyTotal;
      cumulativeNet.push(runningTotal);
    }

    return { labels, values, cumulativeNet };
  } else {
    // By transaction mode (one bar per transaction, normalized by day)
    const sortedTransactions = [...transactions].sort((a, b) => {
      const dateA = parseISO(a.date).getTime();
      const dateB = parseISO(b.date).getTime();
      if (dateA !== dateB) return dateA - dateB;
      // If same date, sort by transaction ID for consistency
      return a.id - b.id;
    });

    // Group transactions by day
    const transactionsByDay = new Map<string, typeof sortedTransactions>();

    sortedTransactions.forEach((tx) => {
      try {
        const date = parseISO(tx.date);
        if (isNaN(date.getTime())) return;

        const dateStr = format(date, "yyyy-MM-dd");

        if (!transactionsByDay.has(dateStr)) {
          transactionsByDay.set(dateStr, []);
        }
        transactionsByDay.get(dateStr)!.push(tx);
      } catch (e) {
        console.warn("Error processing transaction:", tx, e);
      }
    });

    // Get sorted list of days
    const sortedDays = Array.from(transactionsByDay.keys()).sort();

    const labels: string[] = [];
    const values: number[] = [];
    const cumulativeNet: number[] = [];
    let runningTotal = 0;

    // For each day, distribute transactions evenly within that day's space
    sortedDays.forEach((dateKey) => {
      const dayTransactions = transactionsByDay.get(dateKey)!;

      dayTransactions.forEach((tx) => {
        // Create label with date and transaction ID
        // Format: "YYYY-MM-DD (ID: xxx)" for consistency
        const label = `${dateKey} (ID: ${tx.id})`;

        // Positive for "in", negative for "out"
        const signedAmount = tx.direction === "in" ? tx.amount : -tx.amount;

        labels.push(label);
        values.push(signedAmount);

        // Calculate cumulative net total
        runningTotal += signedAmount;
        cumulativeNet.push(runningTotal);
      });
    });

    return { labels, values, cumulativeNet };
  }
}
