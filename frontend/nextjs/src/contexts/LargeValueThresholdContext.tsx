"use client";

import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { useRules } from "@/contexts/RulesContext";

// Rule 1 = "Large Value Transactions", parameter 0 = "Transaction absolute amount >=".
const LARGE_VALUE_RULE_ID = 1;
const LARGE_VALUE_THRESHOLD_PARAM_INDEX = 0;

interface LargeValueThresholdContextType {
  /** The live Large-Value threshold currently reflected by the pie chart. */
  threshold: number;
  setThreshold: (value: number) => void;
}

const LargeValueThresholdContext =
  createContext<LargeValueThresholdContextType | null>(null);

/**
 * Provides a shared, live Large-Value transaction threshold so the pie chart's
 * threshold input and the Alert Context "N% exceed" pill stay in sync. The
 * initial value comes from the rules (Rule 1, param 0); it re-syncs if the rule
 * threshold changes and the user has not overridden it.
 */
export function LargeValueThresholdProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { getThresholdForRule } = useRules();
  const ruleThreshold = getThresholdForRule(
    LARGE_VALUE_RULE_ID,
    LARGE_VALUE_THRESHOLD_PARAM_INDEX
  );

  // Follows the rules until the user changes the input themselves.
  const [userThreshold, setUserThreshold] = useState<number | null>(null);
  const threshold = userThreshold ?? ruleThreshold;

  return (
    <LargeValueThresholdContext.Provider
      value={{ threshold, setThreshold: setUserThreshold }}
    >
      {children}
    </LargeValueThresholdContext.Provider>
  );
}

/**
 * Reads the live Large-Value threshold. Returns `null` when no provider is
 * present so callers can fall back to the static rules threshold.
 */
export function useLargeValueThreshold(): LargeValueThresholdContextType | null {
  return useContext(LargeValueThresholdContext);
}
