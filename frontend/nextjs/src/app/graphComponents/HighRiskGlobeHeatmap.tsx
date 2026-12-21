import { useMemo } from "react";
import type { FeatureCollection, Geometry, Feature } from "geojson";
import GeoDistributionMap, { type GeoStat } from "./graphConstructors/GeoDistributionMap";
import type { HighRiskAlertDatum } from "./data/buildHighRiskGlobeData";
import { canonicalCountryName } from "./data/buildUnusualGlobeData";
import { COUNTRIES } from "../rules/page";
import { useRules } from "@/contexts/RulesContext";

interface HighRiskSectionProps {
  alertData: HighRiskAlertDatum;
  globeCountries: FeatureCollection<Geometry, { name: string }>;
  /** Kept for callers that still pass it; the flat map draws its own borders. */
  globeCountryMesh?: Feature<Geometry, unknown>;
}

const RULE_HIGH_RISK = 2;
const PARAM_COUNTRIES = 1;

/**
 * High risk jurisdiction alert: the triggering country on the dark map,
 * every listed high-risk country outlined in rose, and one sentence that
 * says what happened.
 */
export default function HighRiskSection({ alertData, globeCountries }: HighRiskSectionProps) {
  const { getCountriesForRule } = useRules();
  const highRiskCodes = getCountriesForRule(RULE_HIGH_RISK, PARAM_COUNTRIES);

  const highRiskNames = useMemo(() => {
    const byCode = Object.fromEntries(COUNTRIES.map((c) => [c.code, c.name]));
    return highRiskCodes
      .map((code) => byCode[code])
      .filter(Boolean)
      .map((name) => canonicalCountryName(name));
  }, [highRiskCodes]);

  const { transaction, alert } = alertData;
  const target = canonicalCountryName(transaction.country);
  const home = alert.client_domicile ? canonicalCountryName(alert.client_domicile) : null;

  const stats: GeoStat[] = useMemo(
    () => [{ name: target, count: 1, amount: transaction.amount_chf }],
    [target, transaction.amount_chf],
  );

  const direction = transaction.is_received ? "received from" : "sent to";
  const amount = `CHF ${transaction.amount_chf.toLocaleString("en-CH", { maximumFractionDigits: 2 })}`;

  return (
    <div className="space-y-4">
      <p className="max-w-[68ch] text-sm leading-relaxed text-muted">
        <span className="text-fg">{amount}</span> {direction}{" "}
        <span className="text-fg">{transaction.counterparty_entity}</span> in{" "}
        <span className="text-fg">{target}</span>, which is on the high-risk list.
        {home && (
          <>
            {" "}The client is based in <span className="text-fg">{home}</span>.
          </>
        )}
      </p>
      <GeoDistributionMap countries={globeCountries} stats={stats} metric="amount" flaggedNames={highRiskNames} topN={1} />
    </div>
  );
}
