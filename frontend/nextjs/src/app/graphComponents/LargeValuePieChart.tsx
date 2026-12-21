"use client";

import { useMemo, useState } from "react";
import Donut from "./graphConstructors/Donut";
import {
  buildLargeValuePieData,
  type LargeValueTransactionData,
} from "./data/buildLargeValuePieData";
import { useRules } from "@/contexts/RulesContext";
import { useLargeValueThreshold } from "@/contexts/LargeValueThresholdContext";

type LargeValueVisualizationProps = {
  alertData: LargeValueTransactionData;
  width?: number;
  height?: number;
};

export default function LargeValueVisualization({
  alertData,
  width = 400,
  height = 400,
}: LargeValueVisualizationProps) {
  // Get threshold from rules context (Rule 1 - Large Value Transactions, parameter 0: "Transaction absolute amount >=")
  const { getThresholdForRule } = useRules();
  const ruleThreshold = getThresholdForRule(1, 0);

  // When rendered inside a LargeValueThresholdProvider, share the live threshold
  // with the Alert Context "N% exceed" pill. Otherwise fall back to local state.
  const sharedThreshold = useLargeValueThreshold();
  const [localThreshold, setLocalThreshold] = useState<number>(ruleThreshold);

  const threshold = sharedThreshold ? sharedThreshold.threshold : localThreshold;
  const setThreshold = sharedThreshold
    ? sharedThreshold.setThreshold
    : setLocalThreshold;

  // Reset the local threshold when the rule threshold changes (adjusted during
  // render; the provider handles its own sync).
  const [prevRuleThreshold, setPrevRuleThreshold] = useState(ruleThreshold);
  if (prevRuleThreshold !== ruleThreshold) {
    setPrevRuleThreshold(ruleThreshold);
    setLocalThreshold(ruleThreshold);
  }

  // Build pie chart data
  const pieData = useMemo(() => {
    return buildLargeValuePieData(alertData, threshold);
  }, [alertData, threshold]);

  return (
    <>
      <div className="mb-4 flex items-center gap-4">
        <label
          htmlFor="large-value-threshold-input"
          className="text-sm font-medium text-fg"
        >
          Transaction Threshold:
        </label>
        <input
          id="large-value-threshold-input"
          type="number"
          value={threshold}
          onChange={(e) => {
            const value = parseFloat(e.target.value);
            if (!isNaN(value) && value >= 0) {
              setThreshold(value);
            }
          }}
          className="px-3 py-1 border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-[#635BFF]/50 w-32"
          min="0"
          step="1000"
        />
      </div>
      <div className="flex flex-col items-center gap-3">
        <div className="flex justify-center">
          <Donut data={pieData} width={width} height={height} />
        </div>
      </div>
    </>
  );
}
