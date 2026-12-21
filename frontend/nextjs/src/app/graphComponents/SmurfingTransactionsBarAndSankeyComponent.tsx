"use client";

import { useMemo, useState } from "react";
import BarAndGraph from "./graphConstructors/BarAndGraph";
import { Sankey } from "./graphConstructors/SankeyDiagram";
import TransactionModal from "./TransactionModal";
import BarDisplayModeToggle from "./components/BarDisplayModeToggle";
import { GraphMode } from "./graphConstructors/BarAndGraph";
import {
  buildSankeyData,
  getTransactionsFromSmurfAlertData,
  type SmurfingPatternAlert,
} from "./data/buildSankeyData";
import {
  buildSmurfBarGraph,
  BarDisplayMode,
} from "./data/buildSmurfBarGraphData";
import { useTransactionViewer } from "./hooks/useTransactionViewer";
import type { Transaction } from "./TransactionModal";
import { useRules } from "@/contexts/RulesContext";

type SmurfingVisualizationProps = {
  alertData: SmurfingPatternAlert;
  width?: number;
  height?: number;
  sankeyWidth?: number;
  sankeyHeight?: number;
};

export default function SmurfingVisualization({
  alertData,
  width = 1200,
  height = 400,
  sankeyWidth = 1200,
  sankeyHeight = 600,
}: SmurfingVisualizationProps) {
  const [barDisplayMode, setBarDisplayMode] = useState<BarDisplayMode>(
    BarDisplayMode.BY_DAY
  );
  
  // Get threshold from rules context (Rule 3 - Smurfing, parameter 0: "Total Transaction amount >=")
  const { getThresholdForRule } = useRules();
  const smurfingThreshold = getThresholdForRule(3, 0);

  // Build bar graph data
  const barGraphData = useMemo(() => {
    return buildSmurfBarGraph(alertData, barDisplayMode);
  }, [alertData, barDisplayMode]);

  // Build Sankey diagram data
  const sankeyData = useMemo(() => {
    return buildSankeyData(alertData);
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
    getTransactions: () => getTransactionsFromSmurfAlertData(alertData),
    mapToTransaction: (tx): Transaction => ({
      transaction_id: tx.transaction_id,
      date: tx.transaction_date,
      amount_chf: tx.amount_chf,
      original_currency: tx.original_currency,
      type: tx.transaction_type,
      direction: tx.is_received ? ("incoming" as const) : ("outgoing" as const),
      counterparty: {
        entity: tx.counterparty_entity,
        bank: tx.counterparty_bank,
      },
      country: tx.counterparty_country,
    }),
    getDateField: (tx) => tx.transaction_date,
    getCounterpartyField: (tx) => tx.counterparty_entity || null,
    getCountryField: (tx) => tx.counterparty_country || null,
    getTransactionIdField: (tx) => tx.transaction_id || null,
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
          onLinkClick={(
            sourceName,
            targetName,
            sourceCategory,
            targetCategory,
            value
          ) =>
            handleSankeyLinkClick(
              sourceName,
              targetName,
              sourceCategory,
              targetCategory,
              value,
              true
            )
          }
        />
      </div>

      {/* Daily Transaction Amounts section */}
      <div className="mb-3">
        <h3 className="text-lg font-bold text-fg">
          Daily Transaction Amounts
        </h3>
        <p className="text-sm text-muted">Smurfing pattern</p>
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
          title="Daily Transaction Amounts (Smurfing Pattern)"
          mode={GraphMode.SMURFING}
          defaultThreshold={smurfingThreshold}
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
