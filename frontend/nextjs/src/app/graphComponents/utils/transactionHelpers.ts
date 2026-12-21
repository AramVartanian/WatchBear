import { parseISO } from "date-fns";

/**
 * Extract date from timestamp label (handles both "YYYY-MM-DD" and "YYYY-MM-DD HH:MM:SS" formats)
 */
export function extractDateFromLabel(label: string): string {
  const match = label.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : label;
}

/**
 * Extract counterparty entity name from node name (format: "Entity Name (Country)" -> "Entity Name")
 * Handles cases where entity name is null/empty: "null (Country)" or "(Country)" -> returns empty string
 */
export function extractCounterpartyName(nodeName: string): string {
  const match = nodeName.match(/^(.+?)\s*\(/);
  if (match) {
    const extracted = match[1].trim();
    // Handle "null" string or empty entity names
    if (extracted.toLowerCase() === "null" || extracted === "") {
      return "";
    }
    return extracted;
  }
  // If no parentheses found, return the node name as-is
  return nodeName.trim();
}

/**
 * Extract country name from node name (format: "Entity Name (Country)" -> "Country")
 */
export function extractCountryName(nodeName: string): string | null {
  const match = nodeName.match(/\(([^)]+)\)$/);
  if (match) {
    return match[1].trim();
  }
  return null;
}

/**
 * Filter transactions by date (matches year, month, and day)
 */
export function filterTransactionsByDate(
  transactions: Array<{ date: string }>,
  selectedDate: string
): Array<{ date: string }> {
  return transactions.filter((tx) => {
    try {
      const txDate = parseISO(tx.date);
      const selectedDateParsed = parseISO(selectedDate);
      return (
        txDate.getUTCFullYear() === selectedDateParsed.getUTCFullYear() &&
        txDate.getUTCMonth() === selectedDateParsed.getUTCMonth() &&
        txDate.getUTCDate() === selectedDateParsed.getUTCDate()
      );
    } catch {
      return false;
    }
  });
}

/**
 * Extract counterparty info from Sankey link click event
 * Returns an object with entity name and country name
 */
export function extractCounterpartyFromSankeyLink(
  sourceName: string,
  targetName: string,
  sourceCategory: string,
  targetCategory: string,
  skipSummaryLinks: boolean = false
): { entity: string; country: string | null } | null {
  // Skip if clicking on summary links (client -> Total Received/Sent)
  if (
    skipSummaryLinks &&
    sourceCategory === "client" &&
    (targetCategory === "summary_received" || targetCategory === "summary_sent")
  ) {
    return null;
  }

  // Find which node is the counterparty
  let counterpartyNodeName: string | null = null;
  if (
    sourceCategory === "counterparty_incoming" ||
    sourceCategory === "counterparty_outgoing"
  ) {
    counterpartyNodeName = sourceName;
  } else if (
    targetCategory === "counterparty_incoming" ||
    targetCategory === "counterparty_outgoing"
  ) {
    counterpartyNodeName = targetName;
  }

  if (counterpartyNodeName) {
    const entity = extractCounterpartyName(counterpartyNodeName);
    const country = extractCountryName(counterpartyNodeName);
    return {
      entity: entity.trim(),
      country: country,
    };
  }

  return null;
}

