import { useState, useMemo, type ReactNode } from "react";
import GeoDistributionMap from "./graphConstructors/GeoDistributionMap";
import { COUNTRIES } from "../rules/page";
import { useRules } from "@/contexts/RulesContext";
import SegmentedControl, { type SegmentedOption } from "@/components/SegmentedControl";
import DonutStyled from "./graphConstructors/DonutStyled";
import { Sankey } from "./graphConstructors/SankeyDiagram";
import TransactionModal from "./TransactionModal";
import {
  buildUnusualGeoStats,
  canonicalCountryName,
  UnusualDisplayMode,
  type UnusualAlertData,
  extractTransactions,
} from "./data/buildUnusualGlobeData";
import { buildUnusualPieData } from "./data/buildUnusualPieData";
import { buildUnusualSankeyData } from "./data/buildUnusualSankeyData";
import { extractCounterpartyFromSankeyLink } from "./utils/transactionHelpers";
import type { FeatureCollection, Geometry, Feature } from "geojson";

const DISPLAY_MODE_OPTIONS: ReadonlyArray<SegmentedOption<UnusualDisplayMode>> = [
  { value: UnusualDisplayMode.TOTAL_AMOUNT, label: "Total Amount" },
  { value: UnusualDisplayMode.TRANSACTION_COUNT, label: "Transaction Count" },
];

type Hover =
  | { kind: "country"; key: string }
  | { kind: "counterparty"; key: string; via: "donut" | "sankey" }
  | null;

const OTHER_INCOMING_SLICE = "Other (incoming)";
const OTHER_OUTGOING_SLICE = "Other (outgoing)";
const OTHER_INCOMING_NODE = "Other incoming transactions";
const OTHER_OUTGOING_NODE = "Other outgoing transactions";

function formatChf(value: number): string {
  return `CHF ${value.toLocaleString("en-CH", { maximumFractionDigits: 0 })}`;
}

function SectionCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <section className="w-full rounded-2xl border border-line bg-white/[0.02] p-5 sm:p-6">
      <header className="mb-5">
        <h3 className="text-lg font-bold text-fg">{title}</h3>
        <p className="text-sm text-muted">{subtitle}</p>
      </header>
      {children}
    </section>
  );
}

export default function UnusualTransactionsSection({
  alertData,
  globeCountries,
}: {
  alertData: UnusualAlertData;
  globeCountries: FeatureCollection<Geometry, { name: string }>;
  globeCountryMesh?: Feature<Geometry, unknown>;
}) {
  const [displayMode, setDisplayMode] = useState<UnusualDisplayMode>(
    UnusualDisplayMode.TOTAL_AMOUNT
  );
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [selectedCounterparty, setSelectedCounterparty] = useState<
    string | null
  >(null);
  const [selectedCounterpartyCountry, setSelectedCounterpartyCountry] =
    useState<string | null>(null);
  const [hover, setHover] = useState<Hover>(null);
  const [showModal, setShowModal] = useState(false);
  const [showCounterpartyModal, setShowCounterpartyModal] = useState(false);

  const geoStats = useMemo(() => buildUnusualGeoStats(alertData), [alertData]);

  // High-risk jurisdictions (Rule 2, parameter 1) are outlined in rose on the map
  const { getCountriesForRule } = useRules();
  const highRiskCodes = getCountriesForRule(2, 1);
  const highRiskNames = useMemo(() => {
    const nameByCode = new Map(COUNTRIES.map((c) => [c.code, c.name]));
    return highRiskCodes
      .map((code) => nameByCode.get(code))
      .filter((n): n is string => Boolean(n))
      .map(canonicalCountryName);
  }, [highRiskCodes]);

  // Build pie chart data grouped by counterparty + direction (top 10 + Other incoming/outgoing)
  const {
    data: pieData,
    otherCounterparties,
    otherIncomingKeys,
    otherOutgoingKeys,
  } = useMemo(() => buildUnusualPieData(alertData, displayMode), [alertData, displayMode]);

  const {
    data: sankeyData,
    triggeringLinkKeys,
    otherIncomingTxIds,
    otherOutgoingTxIds,
  } = useMemo(() => buildUnusualSankeyData(alertData), [alertData]);

  // Linked hover: resolve the hovered country or counterparty to the matching
  // transactions, then derive which parts of each chart stay emphasised.
  const linked = useMemo(() => {
    if (!hover) return null;
    const sliceKey = (tx: ReturnType<typeof extractTransactions>[number]) =>
      `${tx.counterparty.entity || "Unknown"} (${tx.direction})`;
    const nodeKey = (tx: ReturnType<typeof extractTransactions>[number]) =>
      `${tx.counterparty.entity || "Unknown"} (${tx.country})`;
    const inIds = new Set(otherIncomingTxIds);
    const outIds = new Set(otherOutgoingTxIds);
    const inKeys = new Set(otherIncomingKeys);
    const outKeys = new Set(otherOutgoingKeys);
    const matches = (tx: ReturnType<typeof extractTransactions>[number]): boolean => {
      if (hover.kind === "country") return tx.country === hover.key;
      if (hover.via === "donut") {
        if (hover.key === OTHER_INCOMING_SLICE) return inKeys.has(sliceKey(tx));
        if (hover.key === OTHER_OUTGOING_SLICE) return outKeys.has(sliceKey(tx));
        return sliceKey(tx) === hover.key;
      }
      if (hover.key === OTHER_INCOMING_NODE) return inIds.has(tx.transaction_id);
      if (hover.key === OTHER_OUTGOING_NODE) return outIds.has(tx.transaction_id);
      return nodeKey(tx) === hover.key;
    };
    const countries = new Set<string>();
    const labels = new Set<string>();
    const nodes = new Set<string>();
    extractTransactions(alertData)
      .filter(matches)
      .forEach((tx) => {
        countries.add(tx.country);
        const slice = sliceKey(tx);
        labels.add(slice);
        if (inKeys.has(slice)) labels.add(OTHER_INCOMING_SLICE);
        if (outKeys.has(slice)) labels.add(OTHER_OUTGOING_SLICE);
        if (inIds.has(tx.transaction_id)) nodes.add(OTHER_INCOMING_NODE);
        else if (outIds.has(tx.transaction_id)) nodes.add(OTHER_OUTGOING_NODE);
        else nodes.add(nodeKey(tx));
      });
    return { countries, labels, nodes };
  }, [
    hover,
    alertData,
    otherIncomingKeys,
    otherOutgoingKeys,
    otherIncomingTxIds,
    otherOutgoingTxIds,
  ]);

  const hoverCountry = (name: string | null) =>
    setHover(name ? { kind: "country", key: name } : null);
  const hoverSlice = (label: string | null) =>
    setHover(label ? { kind: "counterparty", key: label, via: "donut" } : null);
  const hoverNode = (name: string | null) =>
    setHover(name ? { kind: "counterparty", key: name, via: "sankey" } : null);

  const handleCountryClick = (countryName: string) => {
    setSelectedCountry(countryName);
    setShowModal(true);
  };

  const handlePieSliceClick = (counterpartyName: string | number) => {
    setSelectedCounterparty(String(counterpartyName));
    setSelectedCounterpartyCountry(null);
    setShowCounterpartyModal(true);
  };

  const handleSankeyLinkClick = (
    sourceName: string,
    targetName: string,
    sourceCategory: string,
    targetCategory: string
  ) => {
    const info = extractCounterpartyFromSankeyLink(
      sourceName,
      targetName,
      sourceCategory,
      targetCategory,
      true
    );
    if (info) {
      setSelectedCounterparty(info.entity);
      setSelectedCounterpartyCountry(info.country);
      setShowCounterpartyModal(true);
    }
  };

  const countryTransactions = useMemo(() => {
    if (!selectedCountry) return [];
    const transactions = extractTransactions(alertData);
    return transactions
      .filter((tx) => tx.country === selectedCountry)
      .map((tx) => ({
        transaction_id: tx.transaction_id,
        date: tx.date,
        amount_chf: tx.amount_chf,
        original_currency: tx.original_currency,
        type: tx.type,
        direction: tx.direction,
        counterparty: {
          entity: tx.counterparty.entity,
          bank: tx.counterparty.bank,
        },
        country: tx.country,
        is_triggering_transaction: tx.is_triggering_transaction,
      }));
  }, [selectedCountry, alertData]);

  const counterpartyTransactions = useMemo(() => {
    if (!selectedCounterparty) return [];
    const transactions = extractTransactions(alertData);
    const isOtherIncomingSankey =
      selectedCounterparty === "Other incoming transactions";
    const isOtherOutgoingSankey =
      selectedCounterparty === "Other outgoing transactions";
    const isOtherIncoming = selectedCounterparty === "Other (incoming)";
    const isOtherOutgoing = selectedCounterparty === "Other (outgoing)";
    const isOther = selectedCounterparty === "Other";
    const otherTxIds = isOtherIncomingSankey
      ? otherIncomingTxIds
      : isOtherOutgoingSankey
        ? otherOutgoingTxIds
        : null;
    // Slice labels are "Entity (incoming)" or "Entity (outgoing)" (donut)
    // Sankey passes entity + country; donut passes "Entity (direction)" and clears country
    const sliceKey = (tx: ReturnType<typeof extractTransactions>[0]) =>
      `${tx.counterparty.entity || "Unknown"} (${tx.direction})`;
    const isFromSankey =
      !isOtherIncomingSankey &&
      !isOtherOutgoingSankey &&
      !isOtherIncoming &&
      !isOtherOutgoing &&
      !isOther &&
      !selectedCounterparty.includes(" (incoming)") &&
      !selectedCounterparty.includes(" (outgoing)");
    const matches = (tx: ReturnType<typeof extractTransactions>[0]) =>
      otherTxIds
        ? otherTxIds.includes(tx.transaction_id)
        : isOtherIncoming
          ? otherIncomingKeys.includes(sliceKey(tx))
          : isOtherOutgoing
            ? otherOutgoingKeys.includes(sliceKey(tx))
            : isOther
              ? otherCounterparties.includes(sliceKey(tx))
              : isFromSankey
                ? (tx.counterparty.entity || "Unknown") === selectedCounterparty &&
                  (selectedCounterpartyCountry == null ||
                    tx.country === selectedCounterpartyCountry)
                : sliceKey(tx) === selectedCounterparty;
    return transactions
      .filter(matches)
      .map((tx) => ({
        transaction_id: tx.transaction_id,
        date: tx.date,
        amount_chf: tx.amount_chf,
        original_currency: tx.original_currency,
        type: tx.type,
        direction: tx.direction,
        counterparty: {
          entity: tx.counterparty.entity,
          bank: tx.counterparty.bank,
        },
        country: tx.country,
        is_triggering_transaction: tx.is_triggering_transaction,
      }));
  }, [
    selectedCounterparty,
    selectedCounterpartyCountry,
    alertData,
    otherCounterparties,
    otherIncomingKeys,
    otherOutgoingKeys,
    otherIncomingTxIds,
    otherOutgoingTxIds,
  ]);

  return (
    <>
      <div className="mb-6 flex items-center gap-3">
        <span className="text-sm font-medium text-fg">Display mode</span>
        <SegmentedControl
          ariaLabel="Display mode"
          value={displayMode}
          onChange={setDisplayMode}
          options={DISPLAY_MODE_OPTIONS}
        />
      </div>
      <div className="flex flex-col gap-6">
        <SectionCard
          title="Geographic distribution"
          subtitle="Counterparty activity by country"
        >
          <GeoDistributionMap
            countries={globeCountries}
            stats={geoStats}
            metric={
              displayMode === UnusualDisplayMode.TOTAL_AMOUNT ? "amount" : "count"
            }
            flaggedNames={highRiskNames}
            onCountryClick={handleCountryClick}
            activeCountries={linked?.countries ?? null}
            onHoverCountry={hoverCountry}
          />
        </SectionCard>

        <SectionCard
          title="Transactions by counterparty"
          subtitle="Share of activity per counterparty"
        >
          <DonutStyled
            data={pieData}
            width={320}
            height={320}
            onItemClick={handlePieSliceClick}
            activeLabels={linked?.labels ?? null}
            onHoverLabel={hoverSlice}
            formatValue={
              displayMode === UnusualDisplayMode.TOTAL_AMOUNT
                ? formatChf
                : (v) => `${v.toLocaleString("en-CH")} tx`
            }
          />
        </SectionCard>

        {/* Sankey: cash flow by counterparty (green=in, red=out, amber outline=triggering) */}
        {sankeyData.links.length > 0 && (
          <div className="mt-4">
            <SectionCard
              title="Cash flow by counterparty"
              subtitle="Money in and out, grouped by counterparty and country"
            >
              <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
                <span className="inline-flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full" style={{ background: "#34D399" }} />
                  Incoming
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full" style={{ background: "#FB7185" }} />
                  Outgoing
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-[3px] border-2" style={{ borderColor: "#FBBF24" }} />
                  Triggered the alert
                </span>
              </div>
              <Sankey
                width={1200}
                height={500}
                data={sankeyData}
                triggeringLinkKeys={triggeringLinkKeys}
                onLinkClick={handleSankeyLinkClick}
                activeNodeNames={linked?.nodes ?? null}
                onHoverCounterparty={hoverNode}
              />
            </SectionCard>
          </div>
        )}
      </div>

      {/* Transaction Modals */}
      <TransactionModal
        title={
          selectedCountry
            ? `Transactions for ${selectedCountry}`
            : "Transactions"
        }
        transactions={countryTransactions}
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setSelectedCountry(null);
        }}
      />
      <TransactionModal
        title={
          selectedCounterparty
            ? `Transactions for ${selectedCounterparty}`
            : "Transactions"
        }
        transactions={counterpartyTransactions}
        isOpen={showCounterpartyModal}
        onClose={() => {
          setShowCounterpartyModal(false);
          setSelectedCounterparty(null);
          setSelectedCounterpartyCountry(null);
        }}
      />
    </>
  );
}
