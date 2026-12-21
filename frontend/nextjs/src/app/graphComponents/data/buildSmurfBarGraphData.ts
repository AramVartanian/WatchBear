import type { SmurfingPatternAlert } from "./buildSankeyData";
import { getTransactionsFromSmurfAlertData } from "./buildSankeyData";
import type { BarAndGraphData } from "../graphConstructors/BarAndGraph";

export enum BarDisplayMode {
  BY_DAY = "BY_DAY",
  BY_TRANSACTION = "BY_TRANSACTION",
}

/**
 * Builds BarAndGraphData from a SmurfingPatternAlert.
 * Can create one bar per transaction or aggregate by day.
 * Accepts array structure [alert, ...transactions] and converts internally.
 */
export function buildSmurfBarGraph(
  alertData: SmurfingPatternAlert,
  mode: BarDisplayMode = BarDisplayMode.BY_TRANSACTION
): BarAndGraphData {
  const transactions = getTransactionsFromSmurfAlertData(alertData);

  if (!transactions || transactions.length === 0) {
    return {
      labels: [],
      values: [],
    };
  }

  if (mode === BarDisplayMode.BY_DAY) {
    // Aggregate by day (original behavior)
    const dates = transactions
      .map((tx) => new Date(tx.transaction_date))
      .filter((date) => !isNaN(date.getTime()));

    if (dates.length === 0) {
      return {
        labels: [],
        values: [],
      };
    }

    // Find earliest and latest dates
    const earliestDate = new Date(Math.min(...dates.map((d) => d.getTime())));
    const latestDate = new Date(Math.max(...dates.map((d) => d.getTime())));

    // Generate all dates from earliest to latest (inclusive), in 1-day steps
    const allDates: Date[] = [];
    const currentDate = new Date(earliestDate);

    while (currentDate <= latestDate) {
      allDates.push(new Date(currentDate));
      currentDate.setDate(currentDate.getDate() + 1);
    }

    // Format dates as YYYY-MM-DD strings for labels
    const labels = allDates.map((date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");
      return `${year}-${month}-${day}`;
    });

    // Create a map to sum amount_chf by date (YYYY-MM-DD)
    const dateToAmount = new Map<string, number>();

    // Initialize all dates with 0
    labels.forEach((label) => {
      dateToAmount.set(label, 0);
    });

    // Sum amount_chf for each transaction by its date
    transactions.forEach((tx) => {
      const txDate = new Date(tx.transaction_date);
      if (isNaN(txDate.getTime())) return;

      const year = txDate.getFullYear();
      const month = String(txDate.getMonth() + 1).padStart(2, "0");
      const day = String(txDate.getDate()).padStart(2, "0");
      const dateKey = `${year}-${month}-${day}`;

      const currentAmount = dateToAmount.get(dateKey) || 0;
      dateToAmount.set(dateKey, currentAmount + tx.amount_chf);
    });

    // Convert map to values array in the same order as labels
    const values = labels.map((label) => dateToAmount.get(label) || 0);

    return {
      labels,
      values,
    };
  } else {
    // By transaction mode (one bar per transaction, normalized by day)
    const sortedTransactions = [...transactions].sort((a, b) => {
      const dateA = new Date(a.transaction_date).getTime();
      const dateB = new Date(b.transaction_date).getTime();
      if (dateA !== dateB) return dateA - dateB;
      // If same date, sort by transaction ID for consistency
      return a.transaction_id - b.transaction_id;
    });

    // Group transactions by day
    const transactionsByDay = new Map<string, typeof sortedTransactions>();

    sortedTransactions.forEach((tx) => {
      const txDate = new Date(tx.transaction_date);
      if (isNaN(txDate.getTime())) return;

      const year = txDate.getFullYear();
      const month = String(txDate.getMonth() + 1).padStart(2, "0");
      const day = String(txDate.getDate()).padStart(2, "0");
      const dateKey = `${year}-${month}-${day}`;

      if (!transactionsByDay.has(dateKey)) {
        transactionsByDay.set(dateKey, []);
      }
      transactionsByDay.get(dateKey)!.push(tx);
    });

    // Get sorted list of days
    const sortedDays = Array.from(transactionsByDay.keys()).sort();

    const labels: string[] = [];
    const values: number[] = [];

    // For each day, distribute transactions evenly within that day's space
    sortedDays.forEach((dateKey) => {
      const dayTransactions = transactionsByDay.get(dateKey)!;

      dayTransactions.forEach((tx) => {
        // Create label with date and transaction ID
        // Format: "YYYY-MM-DD (ID: xxx)" for consistency
        const label = `${dateKey} (ID: ${tx.transaction_id})`;

        labels.push(label);
        values.push(tx.amount_chf);
      });
    });

    return {
      labels,
      values,
    };
  }
}
