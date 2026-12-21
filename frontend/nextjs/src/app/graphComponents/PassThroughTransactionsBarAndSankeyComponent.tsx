"use client";

import { useMemo, useState } from "react";
import BarAndGraph from "./graphConstructors/BarAndGraph";
import { Sankey } from "./graphConstructors/SankeyDiagram";
import TransactionModal from "./TransactionModal";
import BarDisplayModeToggle from "./components/BarDisplayModeToggle";
import { GraphMode } from "./graphConstructors/BarAndGraph";
import {
  buildPassThroughBarData,
  getTransactionsFromAlertData,
  type PassThroughAlertData,
} from "./data/buildPassThroughData";
import { buildPassThroughSankeyData } from "./data/buildPassThroughSankeyData";
import { BarDisplayMode } from "./data/buildSmurfBarGraphData";
import { useTransactionViewer } from "./hooks/useTransactionViewer";
import type { Transaction } from "./TransactionModal";
import { useRules } from "@/contexts/RulesContext";

type PassThroughVisualizationProps = {
  alertData: PassThroughAlertData;
  width?: number;
  height?: number;
  sankeyWidth?: number;
  sankeyHeight?: number;
};

export default function PassThroughVisualization({
  alertData,
  width = 1200,
  height = 400,
  sankeyWidth = 1200,
  sankeyHeight = 600,
}: PassThroughVisualizationProps) {
  const [barDisplayMode, setBarDisplayMode] = useState<BarDisplayMode>(
    BarDisplayMode.BY_DAY
  );

  // Get threshold from rules context (Rule 4 - Pass-Through, parameter 0: "Credit / Debit turnover >=")
  const { getThresholdForRule } = useRules();
  const passThroughThreshold = getThresholdForRule(4, 0);

  // Build bar graph data
  const barGraphData = useMemo(() => {
    return buildPassThroughBarData(alertData, barDisplayMode);
  }, [alertData, barDisplayMode]);

  // Build Sankey diagram data
  const sankeyData = useMemo(() => {
    return buildPassThroughSankeyData(alertData);
  }, [alertData]);

  // Transaction viewer hook
  const {
    handleBarClick,
    handleSankeyLinkClick,
    dateTransactions,
    counterpartyTransactions,
    closeDateModal,
    closeCounterpartyModal,
    getDateModalTitle,
    getCounterpartyModalTitle,
    state: { showDateModal, showCounterpartyModal },
  } = useTransactionViewer({
    getTransactions: () => getTransactionsFromAlertData(alertData),
    mapToTransaction: (tx): Transaction => ({
      transaction_id: tx.id,
      date: tx.date,
      amount_chf: tx.amount,
      original_currency: tx.currency,
      type: tx.type,
      direction:
        tx.direction === "in" ? ("incoming" as const) : ("outgoing" as const),
      counterparty: {
        entity: tx.counterparty.entity,
        bank: tx.counterparty.bank,
      },
      country: tx.country,
    }),
    getDateField: (tx) => tx.date,
    getCounterpartyField: (tx) => tx.counterparty.entity || null,
    getCountryField: (tx) => tx.country || null,
    getTransactionIdField: (tx) => tx.id || null,
  });

  return (
    <>
      {/* Cash Flow (Sankey) section */}
      <div className="mb-3">
        <h3 className="text-lg font-bold text-fg">Cash Flow (Sankey)</h3>
        <p className="text-sm text-muted">
          Money movement between counterparties
        </p>
      </div>

      {/* Sankey Diagram */}
      <div className="w-full overflow-hidden mb-6">
        <Sankey
          width={sankeyWidth}
          height={sankeyHeight}
          data={sankeyData}
          onLinkClick={handleSankeyLinkClick}
        />
      </div>

      {/* Pass-Through Transaction Flow section */}
      <div className="mb-3">
        <h3 className="text-lg font-bold text-fg">
          Pass-Through Transaction Flow
        </h3>
        <p className="text-sm text-muted">
          Incoming vs outgoing amounts over time
        </p>
      </div>

      {/* Bar Display Mode Toggle */}
      <BarDisplayModeToggle
        mode={barDisplayMode}
        onChange={setBarDisplayMode}
      />

      {/* Bar Graph */}
      <div className="w-full overflow-hidden">
        <BarAndGraph
          data={barGraphData}
          width={width}
          height={height}
          title="Pass-Through Transaction Flow"
          mode={GraphMode.PASSTHROUGH}
          defaultThreshold={passThroughThreshold}
          onBarClick={handleBarClick}
        />
      </div>

      {/* Transaction Modals */}
      <TransactionModal
        title={getDateModalTitle()}
        transactions={dateTransactions}
        isOpen={showDateModal}
        onClose={closeDateModal}
      />
      <TransactionModal
        title={getCounterpartyModalTitle()}
        transactions={counterpartyTransactions}
        isOpen={showCounterpartyModal}
        onClose={closeCounterpartyModal}
      />
    </>
  );
}
