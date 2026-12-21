"use client";

import { useMemo } from "react";
import SmurfingVisualization from "@/app/graphComponents/SmurfingTransactionsBarAndSankeyComponent";
import PassThroughVisualization from "@/app/graphComponents/PassThroughTransactionsBarAndSankeyComponent";
import LargeValueVisualization from "@/app/graphComponents/LargeValuePieChart";
import HighRiskSection from "@/app/graphComponents/HighRiskGlobeHeatmap";
import UnusualTransactionsSection from "@/app/graphComponents/UnusualTransactionsGlobeAndPieComponent";
import type { SmurfingPatternAlert, SmurfingAlert, RawSmurfTransaction } from "@/app/graphComponents/data/buildSankeyData";
import type { PassThroughAlertData, RawPassThroughAlert, RawPassThroughTransaction } from "@/app/graphComponents/data/buildPassThroughData";
import type { LargeValueTransactionData } from "@/app/graphComponents/data/buildLargeValuePieData";
import type { HighRiskAlertDatum } from "@/app/graphComponents/data/buildHighRiskGlobeData";
import type { UnusualAlertData, RawUnusualAlert, RawUnusualTransaction } from "@/app/graphComponents/data/buildUnusualGlobeData";
import type { FeatureCollection, Geometry, Feature } from "geojson";
import worldCountriesData from "@/app/graphComponents/data/world-countries.geo.json";
import { COUNTRIES } from "@/app/rules/page";
import TransactionsTable from "@/components/TransactionsTable";

/** A transaction from the alert visualization endpoint, as read by the diagrams. */
interface AlertTransaction {
  transaction_id?: string | number;
  date: string;
  amount_chf?: number;
  original_currency?: string;
  type?: string;
  counterparty_bank?: string | null;
  counterparty_entity?: string | null;
  is_received?: boolean;
  country?: string;
}

/** The alert fields the diagrams read beyond `alertContext`. */
interface FullAlertData {
  client_domicile?: string;
  timestamp?: string;
  transaction_id?: number | null;
}

// Helper function to convert country code to country name
// Handles both codes (2 chars) and full names
function convertCountryCodeToName(code: string | null | undefined): string {
  if (!code) return "";
  const trimmedCode = code.trim();
  
  // If it's already a full name (more than 2-3 chars), check if it exists in COUNTRIES
  if (trimmedCode.length > 3) {
    const country = COUNTRIES.find((c) => c.name.toLowerCase() === trimmedCode.toLowerCase());
    if (country) {
      return country.name; // Return the canonical name
    }
    // If not found but it's a long string, assume it's already a name
    return trimmedCode;
  }
  
  // Otherwise, treat as code and convert
  const upperCode = trimmedCode.toUpperCase();
  const country = COUNTRIES.find((c) => c.code === upperCode);
  return country?.name || trimmedCode;
}

// Component for Alert-Specific Diagrams
export default function AlertSpecificDiagramsSection({
  alertContext,
  clientId,
  transactions,
  fullAlertData
}: {
  alertContext: {
    alert_id: number;
    rule_name: string;
    rule_id: number;
    summary: string;
  };
  clientId: string;
  transactions: AlertTransaction[];
  fullAlertData?: FullAlertData | null; // Full alert data from backend (includes client_domicile for High Risk)
}) {
  // Use static globe data import instead of async fetching
  const globeData = useMemo(() => {
    const countries = worldCountriesData as FeatureCollection<Geometry, { name: string }>;
    // Create a simple mesh from the countries data
    const mesh: Feature<Geometry, unknown> = {
      type: "Feature",
      geometry: {
        type: "GeometryCollection",
        geometries: countries.features.map(f => f.geometry)
      },
      properties: {}
    };
    return { countries, mesh };
  }, []);

  const ruleName = alertContext?.rule_name?.toLowerCase();

  // Pre-compute all data using useMemo hooks (must be at top level)
  const smurfData: SmurfingPatternAlert = useMemo(() => {
    const alert: SmurfingAlert = {
      alert_id: alertContext.alert_id,
      rule_id: alertContext.rule_id,
      client_id: parseInt(clientId.replace(/\D/g, '')),
      transaction_id: parseInt(transactions[0]?.transaction_id as string) || 0,
      summary: alertContext.summary,
      status_id: 1,
      timestamp: new Date().toISOString(),
    };

    const rawTransactions: RawSmurfTransaction[] = transactions.map(tx => ({
      transaction_id: parseInt(tx.transaction_id as string) || 0,
      date: tx.date,
      client_id: parseInt(clientId.replace(/\D/g, '')),
      amount_chf: Math.abs(tx.amount_chf || 0),
      original_currency: tx.original_currency || 'CHF',
      type: tx.type || 'Wire Transfer',
      counterparty_bank: tx.counterparty_bank || null,
      counterparty_entity: tx.counterparty_entity || null,
      is_received: tx.is_received || false,
      country: tx.country || 'CH',
    }));

    return [alert, ...rawTransactions] as SmurfingPatternAlert;
  }, [transactions, alertContext, clientId]);

  const highRiskData: HighRiskAlertDatum = useMemo(() => {
    const firstTx = transactions[0];
    if (!firstTx) {
      // Return empty structure if no transaction
      return {
        alert: {
          alert_id: alertContext.alert_id,
          rule_id: alertContext.rule_id,
          client_id: parseInt(clientId.replace(/\D/g, '')),
          client_domicile: '',
          transaction_id: 0,
          summary: alertContext.summary,
          status_id: 1,
          timestamp: new Date().toISOString(),
        },
        transaction: {
          transaction_id: 0,
          date: new Date().toISOString(),
          amount_chf: 0,
          original_currency: 'CHF',
          type: 'Wire Transfer',
          counterparty_bank: 'Unknown',
          counterparty_entity: 'Unknown',
          is_received: false,
          country: 'Unknown',
        }
      };
    }
    
    // Convert country codes to country names
    // For High Risk alerts, backend returns client_domicile in the alert object
    const clientDomicileCode = fullAlertData?.client_domicile || 'CH';
    const clientDomicileName = convertCountryCodeToName(clientDomicileCode);
    
    // Transaction country is in the transaction object
    const transactionCountryCode = firstTx?.country || '';
    const transactionCountryName = convertCountryCodeToName(transactionCountryCode);
    
    
    return {
      alert: {
        alert_id: alertContext.alert_id,
        rule_id: alertContext.rule_id,
        client_id: parseInt(clientId.replace(/\D/g, '')),
        client_domicile: clientDomicileName, // Use converted country name
        transaction_id: parseInt(firstTx?.transaction_id as string) || 0,
        summary: alertContext.summary,
        status_id: 1,
        timestamp: fullAlertData?.timestamp || new Date().toISOString(),
      },
      transaction: {
        transaction_id: parseInt(firstTx?.transaction_id as string) || 0,
        date: firstTx?.date || new Date().toISOString(),
        amount_chf: Math.abs(firstTx?.amount_chf || 0),
        original_currency: firstTx?.original_currency || 'CHF',
        type: firstTx?.type || 'Wire Transfer',
        counterparty_bank: firstTx?.counterparty_bank || 'Unknown',
        counterparty_entity: firstTx?.counterparty_entity || 'Unknown',
        is_received: firstTx?.is_received || false,
        country: transactionCountryName, // Use converted country name
      }
    };
  }, [transactions, alertContext, clientId, fullAlertData]);

  const passThroughData: PassThroughAlertData = useMemo(() => {
    const alert: RawPassThroughAlert = {
      alert_id: alertContext.alert_id,
      rule_id: alertContext.rule_id,
      client_id: parseInt(clientId.replace(/\D/g, '')),
      transaction_id: parseInt(transactions[0]?.transaction_id as string) || 0,
      summary: alertContext.summary,
      status_id: 1,
      timestamp: new Date().toISOString(),
    };

    const rawTransactions: RawPassThroughTransaction[] = transactions.map(tx => ({
      transaction_id: parseInt(tx.transaction_id as string) || 0,
      date: tx.date,
      client_id: parseInt(clientId.replace(/\D/g, '')),
      amount_chf: Math.abs(tx.amount_chf || 0),
      original_currency: tx.original_currency || 'CHF',
      type: tx.type || 'Wire Transfer',
      counterparty_bank: tx.counterparty_bank || null,
      counterparty_entity: tx.counterparty_entity || null,
      is_received: tx.is_received || false,
      country: tx.country || 'CH',
    }));

    return [alert, ...rawTransactions] as PassThroughAlertData;
  }, [transactions, alertContext, clientId]);

  const unusualData: UnusualAlertData = useMemo(() => {
    const alert: RawUnusualAlert = {
      alert_id: alertContext.alert_id,
      rule_id: alertContext.rule_id,
      client_id: parseInt(clientId.replace(/\D/g, '')),
      transaction_id: parseInt(transactions[0]?.transaction_id as string) || 0,
      summary: alertContext.summary,
      status_id: 1,
      timestamp: new Date().toISOString(),
    };

    const rawTransactions: RawUnusualTransaction[] = transactions.map(tx => ({
      transaction_id: parseInt(tx.transaction_id as string) || 0,
      date: tx.date,
      client_id: parseInt(clientId.replace(/\D/g, '')),
      amount_chf: Math.abs(tx.amount_chf || 0),
      original_currency: tx.original_currency || 'CHF',
      type: tx.type || 'Wire Transfer',
      counterparty_bank: tx.counterparty_bank || null,
      counterparty_entity: tx.counterparty_entity || null,
      is_received: tx.is_received || false,
      country: tx.country || 'CH',
    }));

    return [alert, ...rawTransactions] as UnusualAlertData;
  }, [transactions, alertContext, clientId]);

  const largeValueData: LargeValueTransactionData = useMemo(() => {
    const firstTx = transactions[0];
    return {
      alert: {
        alert_id: alertContext.alert_id,
        rule_id: alertContext.rule_id,
        client_id: parseInt(clientId.replace(/\D/g, '')),
        transaction_id: parseInt(firstTx?.transaction_id as string) || 0,
        summary: alertContext.summary,
        status_id: 1,
        timestamp: new Date().toISOString(),
      },
      transaction: {
        transaction_id: parseInt(firstTx?.transaction_id as string) || 0,
        date: firstTx?.date || new Date().toISOString(),
        amount_chf: Math.abs(firstTx?.amount_chf || 0),
        original_currency: firstTx?.original_currency || 'CHF',
        type: firstTx?.type || 'Wire Transfer',
        counterparty_bank: firstTx?.counterparty_bank || 'Unknown',
        counterparty_entity: firstTx?.counterparty_entity || 'Unknown',
        is_received: firstTx?.is_received || false,
        country: firstTx?.country || 'Unknown',
      }
    };
  }, [transactions, alertContext, clientId]);

  // Now handle conditional rendering
  if (ruleName.includes('smurfing') || ruleName.includes('smurf')) {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-line bg-[#07091A] p-6">
          <h3 className="text-lg font-bold text-fg mb-4">Smurfing Pattern Analysis</h3>
          <SmurfingVisualization alertData={smurfData} />
        </div>
        <TransactionsTable
          transactions={transactions}
          title="Involved Transactions"
          showPagination={true}
          initialPageSize={10}
          triggeringTransactionId={fullAlertData?.transaction_id ?? null}
        />
      </div>
    );
  }

  if (ruleName.includes('high risk') || ruleName.includes('jurisdiction')) {
    return (
      <div className="rounded-2xl border border-line bg-[#07091A] p-6">
        <h3 className="text-lg font-bold text-fg mb-4">High Risk Jurisdictions Analysis</h3>
        <HighRiskSection
          alertData={highRiskData}
          globeCountries={globeData.countries}
          globeCountryMesh={globeData.mesh}
        />
      </div>
    );
  }

  if (ruleName.includes('pass') && ruleName.includes('through')) {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-line bg-[#07091A] p-6">
          <h3 className="text-lg font-bold text-fg mb-4">Pass-Through Transaction Analysis</h3>
          <PassThroughVisualization alertData={passThroughData} />
        </div>
        <TransactionsTable
          transactions={transactions}
          title="Involved Transactions"
          showPagination={true}
          initialPageSize={10}
          triggeringTransactionId={fullAlertData?.transaction_id ?? null}
        />
      </div>
    );
  }

  if (ruleName.includes('unusual')) {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-line bg-[#07091A] p-6">
          <h3 className="text-lg font-bold text-fg mb-4">Unusual Transaction Partners Analysis</h3>
          <UnusualTransactionsSection
            alertData={unusualData}
            globeCountries={globeData.countries}
            globeCountryMesh={globeData.mesh}
          />
        </div>
        <TransactionsTable
          transactions={transactions}
          title="Involved Transactions"
          showPagination={true}
          initialPageSize={10}
          triggeringTransactionId={fullAlertData?.transaction_id ?? null}
        />
      </div>
    );
  }

  if (ruleName.includes('large') && ruleName.includes('value')) {
    return (
      <div className="rounded-2xl border border-line bg-[#07091A] p-6">
        <h3 className="text-lg font-bold text-fg mb-4">Large Value Transaction Distribution</h3>
        <LargeValueVisualization alertData={largeValueData} />
      </div>
    );
  }

  // Default fallback for unknown alert types
  return (
    <div className="rounded-2xl border border-line bg-[#07091A] p-6">
      <div className="bg-white/[0.02] rounded-lg p-6 border border-line">
        <div className="text-center">
          <div className="mb-4">
            <svg className="w-16 h-16 mx-auto text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <h4 className="text-md font-semibold text-fg mb-2">
            Alert-Specific Analysis
          </h4>
          <p className="text-sm text-muted">
            Detailed analysis diagrams for this alert type are being prepared.
          </p>
          <p className="text-xs text-muted mt-2">
            Alert Type: {alertContext.rule_name}
          </p>
        </div>
      </div>
    </div>
  );
}