import type { FeatureCollection, Geometry, Feature } from "geojson";
import { COUNTRIES } from "../../rules/page";

export enum GlobeDisplayMode {
  HIGHRISK = "HIGHRISK",
  UNUSUAL = "UNUSUAL",
}

export enum UnusualDisplayMode {
  TRANSACTION_COUNT = "TRANSACTION_COUNT",
  TOTAL_AMOUNT = "TOTAL_AMOUNT",
}

// Raw transaction from JSON (database structure)
export interface RawUnusualTransaction {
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
export interface RawUnusualAlert {
  alert_id: number;
  rule_id: number;
  client_id: number;
  transaction_id: number;
  summary: string;
  status_id: number;
  timestamp: string;
}

// Input data structure: array [alert, ...transactions]
export type UnusualAlertData = [
  RawUnusualAlert,
  ...RawUnusualTransaction[]
];

// Internal transaction structure (for compatibility with existing code)
export interface UnusualTransaction {
  transaction_id: number;
  date: string;
  amount_chf: number;
  original_currency: string;
  type: string;
  counterparty: { bank: string | null; entity: string | null };
  direction: "incoming" | "outgoing";
  country: string; // Full country name
  is_triggering_transaction: boolean;
}

// Names in the map data that differ from the rules country list
const MAP_NAME_ALIASES: Record<string, string> = {
  CI: "Côte d'Ivoire",
  CW: "Curaçao",
  EH: "W. Sahara",
  ST: "São Tomé and Principe",
  "Sao Tome": "São Tomé and Principe",
};

const regionNames =
  typeof Intl !== "undefined" && "DisplayNames" in Intl
    ? new Intl.DisplayNames(["en"], { type: "region" })
    : null;

/** Maps a country name from the rules list to the name used by the map data. */
export function canonicalCountryName(name: string): string {
  return MAP_NAME_ALIASES[name] ?? name;
}

// Helper function to convert ISO country codes to country names
function convertCountryCodeToName(code: string): string {
  const fromList = COUNTRIES.find((c) => c.code === code)?.name;
  if (fromList) return canonicalCountryName(fromList);
  if (MAP_NAME_ALIASES[code]) return MAP_NAME_ALIASES[code];
  try {
    return regionNames?.of(code) ?? code;
  } catch {
    return code;
  }
}

// Helper function to extract and transform transactions from the array structure
export function extractTransactions(alertData: UnusualAlertData): UnusualTransaction[] {
  const alert = alertData[0];
  const rawTransactions = alertData.slice(1) as RawUnusualTransaction[];

  return rawTransactions.map((tx) => ({
    transaction_id: tx.transaction_id,
    date: tx.date,
    amount_chf: tx.amount_chf,
    original_currency: tx.original_currency,
    type: tx.type,
    counterparty: {
      bank: tx.counterparty_bank,
      entity: tx.counterparty_entity,
    },
    direction: tx.is_received ? "incoming" : "outgoing",
    country: convertCountryCodeToName(tx.country), // Convert ISO code to full name
    is_triggering_transaction: tx.transaction_id === alert.transaction_id,
  }));
}

/**
 * Builds globe data for unusual transaction patterns.
 * Countries are colored red with brightness based on transaction count or total amount.
 * Accepts array structure [alert, ...transactions] and converts internally.
 */
export function buildUnusualGlobeData(
  alertData: UnusualAlertData,
  displayMode: UnusualDisplayMode,
  worldCountries: FeatureCollection<Geometry, { name: string }>
): [
  { name: string; hale: number }[],
  Record<string, string>,
  Record<string, string | number> // tooltip map: country name → display value
] {
  // Extract and transform transactions from array structure
  const pattern_transactions = extractTransactions(alertData);
  
  const countryData = new Map<
    string,
    { count: number; totalAmount: number }
  >();

  // Aggregate data by country
  for (const tx of pattern_transactions) {
    const country = tx.country;
    if (!country) continue;

    const existing = countryData.get(country) || { count: 0, totalAmount: 0 };
    countryData.set(country, {
      count: existing.count + 1,
      totalAmount: existing.totalAmount + tx.amount_chf,
    });
  }

  // Determine max value for normalization
  let maxValue = 0;
  if (displayMode === UnusualDisplayMode.TRANSACTION_COUNT) {
    maxValue = Math.max(...Array.from(countryData.values()).map((d) => d.count));
  } else {
    maxValue = Math.max(
      ...Array.from(countryData.values()).map((d) => d.totalAmount)
    );
  }

  // Build color map with red shades based on intensity
  // Also build tooltip map with actual values
  const colors: Record<string, string> = {};
  const tooltipMap: Record<string, string | number> = {};
  
  countryData.forEach((data, country) => {
    const value =
      displayMode === UnusualDisplayMode.TRANSACTION_COUNT
        ? data.count
        : data.totalAmount;
    
    let intensity: number;
    if (displayMode === UnusualDisplayMode.TRANSACTION_COUNT) {
      // For transaction count mode, use non-linear scaling to emphasize relative differences
      // This ensures that even small differences in low ranges get good visual contrast
      if (maxValue > 0) {
        // Use square root scaling to spread out colors more evenly
        // This makes countries with 2 transactions much brighter than those with 1
        // even when the max is only 2
        const normalized = value / maxValue;
        intensity = Math.pow(normalized, 0.6); // 0.6 power gives good contrast for small ranges
      } else {
        intensity = 0;
      }
    } else {
      // For total amount mode, use linear scaling
      intensity = maxValue > 0 ? value / maxValue : 0;
    }
    
    // Inverted color scheme: smooth gradient from yellow (low) to dark red (high)
    // Using RGB: from yellow (255, 255, 0) to dark red (128, 0, 0)
    // Low amounts = yellow, gradually transitions to red, then dark red for high amounts
    // Smooth linear interpolation across the entire intensity range
    const red = Math.floor(255 - intensity * 127); // 255 (yellow) -> 128 (dark red)
    const green = Math.floor(255 * (1 - intensity)); // 255 (yellow) -> 0 (red/dark red)
    const blue = 0; // Always 0 (no blue in yellow/red spectrum)
    
    colors[country] = `rgb(${red}, ${green}, ${blue})`;
    
    // Store actual value for tooltip
    if (displayMode === UnusualDisplayMode.TRANSACTION_COUNT) {
      tooltipMap[country] = data.count;
    } else {
      tooltipMap[country] = data.totalAmount;
    }
  });

  // Build HALE array (using same scaling as color map for consistency)
  const haleArr = (worldCountries.features as Feature<
    Geometry,
    { name: string }
  >[]).map((f) => {
    const country = f.properties.name;
    const data = countryData.get(country);
    if (!data) return { name: country, hale: 0 };

    const value =
      displayMode === UnusualDisplayMode.TRANSACTION_COUNT
        ? data.count
        : data.totalAmount;
    
    let intensity: number;
    if (displayMode === UnusualDisplayMode.TRANSACTION_COUNT) {
      // Use same non-linear scaling as color map
      if (maxValue > 0) {
        const normalized = value / maxValue;
        intensity = Math.pow(normalized, 0.6);
      } else {
        intensity = 0;
      }
    } else {
      intensity = maxValue > 0 ? value / maxValue : 0;
    }
    
    return {
      name: country,
      hale: intensity,
    };
  });

  return [haleArr, colors, tooltipMap];
}


export interface GeoCountryStat {
  name: string;
  count: number;
  amount: number;
  hasTrigger: boolean;
}

/** Per-country totals for the geographic distribution chart (full country names). */
export function buildUnusualGeoStats(alertData: UnusualAlertData): GeoCountryStat[] {
  const byCountry = new Map<string, GeoCountryStat>();
  for (const tx of extractTransactions(alertData)) {
    if (!tx.country) continue;
    const prev = byCountry.get(tx.country) ?? {
      name: tx.country,
      count: 0,
      amount: 0,
      hasTrigger: false,
    };
    byCountry.set(tx.country, {
      ...prev,
      count: prev.count + 1,
      amount: prev.amount + tx.amount_chf,
      hasTrigger: prev.hasTrigger || tx.is_triggering_transaction,
    });
  }
  return Array.from(byCountry.values());
}
