import type { FeatureCollection, Geometry, Feature } from "geojson";

export interface HighRiskAlertDatum {
  alert: {
    alert_id: number;
    rule_id: number;
    client_id: number;
    client_domicile: string;
    transaction_id: number;
    summary: string;
    status_id: number;
    timestamp: string;
  };
  transaction: {
    transaction_id: number;
    date: string;
    amount_chf: number;
    original_currency: string;
    type: string;
    counterparty_bank: string;
    counterparty_entity: string;
    is_received: boolean;
    country: string;
  };
}

// Visual encoding colors
export const COLOR_GREEN = "#4caf50";
export const COLOR_DARK_RED = "#a70000";
export const COLOR_STRIPE_RED = "url(#hrj-stripes)";

/**
 * Generate HALE datum and country color override map for a high risk jurisdiction alert.
 *
 * @param alertData json like test_high_risk.json
 * @param highRiskNames country name[] to highlight
 * @param worldCountries full FeatureCollection for lookup (to get all countries in globe)
 * @returns tuple: [haleList, colorMap, stripeDefs?]
 */
export function buildHighRiskGlobeData(
  alertData: HighRiskAlertDatum,
  highRiskNames: string[],
  worldCountries: FeatureCollection<Geometry, { name: string }>
): [
  { name: string; hale: number }[],
  Record<string, string>
] {
  const colors: Record<string, string> = {};

  // Target country: darkest red
  colors[alertData.transaction.country] = COLOR_DARK_RED;
  // Client home: green
  colors[alertData.alert.client_domicile] = COLOR_GREEN;
  // High risk: striped
  for (const name of highRiskNames) {
    if (
      name !== alertData.transaction.country &&
      name !== alertData.alert.client_domicile
    ) {
      colors[name] = COLOR_STRIPE_RED;
    }
  }
  // GlobeHeatmap expects a hale array; we'll just mark 1 for the target, 0 otherwise
  const haleArr = (worldCountries?.features as Feature<Geometry, { name: string }>[] || [])
    .map(f => ({
      name: f.properties.name,
      hale: f.properties.name === alertData.transaction.country ? 1 : 0,
    }));
  return [haleArr, colors];
}

