"use client";

import { createContext, useContext, useState, useEffect, useCallback, useMemo, ReactNode } from "react";
import { useDemoState } from "@/lib/demoStore";

interface RuleParameter {
  label: string;
  value: string | number | string[];
  type: 'number' | 'text' | 'countries';
}

interface Rule {
  id: number;
  name: string;
  description: string;
  parameters: RuleParameter[];
}

interface RulesContextType {
  rules: Rule[];
  isLoading: boolean;
  refreshRules: () => Promise<void>;
  getRuleById: (ruleId: number) => Rule | undefined;
  getThresholdForRule: (ruleId: number, paramIndex?: number) => number;
  getCountriesForRule: (ruleId: number, paramIndex?: number) => string[];
}

const RulesContext = createContext<RulesContextType | null>(null);

/** Fetches the server rules. Returns null when the request fails. */
async function loadServerRules(): Promise<Rule[] | null> {
  try {
    const res = await fetch('/api/rules');
    const data = await res.json();
    return data.rules || [];
  } catch (err) {
    console.error('Error fetching rules:', err);
    return null;
  }
}

export function RulesProvider({ children }: { children: ReactNode }) {
  const [serverRules, setServerRules] = useState<Rule[]>([]);
  const demo = useDemoState();

  // Rule parameters the visitor saved in this browser are layered over the server rules.
  const rules = useMemo<Rule[]>(
    () =>
      serverRules.map((rule) => {
        const values = demo.ruleOverrides[String(rule.id)];
        if (!values) return rule;
        return {
          ...rule,
          parameters: rule.parameters.map((param, index) =>
            values[index] === undefined ? param : { ...param, value: values[index] },
          ),
        };
      }),
    [serverRules, demo.ruleOverrides],
  );
  const [isLoading, setIsLoading] = useState(true);

  const fetchRules = useCallback(async () => {
    const loaded = await loadServerRules();
    if (loaded) setServerRules(loaded);
    setIsLoading(false);
  }, []);

  // Initial load: state is only set once the request has settled.
  useEffect(() => {
    let isCurrent = true;
    loadServerRules().then((loaded) => {
      if (!isCurrent) return;
      if (loaded) setServerRules(loaded);
      setIsLoading(false);
    });
    return () => {
      isCurrent = false;
    };
  }, []);

  const getRuleById = useCallback((ruleId: number) => {
    return rules.find(r => r.id === ruleId);
  }, [rules]);

  const getThresholdForRule = useCallback((ruleId: number, paramIndex: number = 0) => {
    const rule = rules.find(r => r.id === ruleId);
    if (!rule) {
      // Return sensible defaults if rule not found
      const defaults: Record<number, number> = {
        1: 100000,  // Large Value Transactions
        2: 10000,   // High Risk Jurisdictions
        3: 10000,   // Smurfing
        4: 50000,   // Pass-Through
        5: 100000,  // Unusual Transaction Patterns
      };
      return defaults[ruleId] || 10000;
    }
    
    const param = rule.parameters[paramIndex];
    if (param && param.type === 'number') {
      return typeof param.value === 'number' ? param.value : parseFloat(param.value as string) || 0;
    }
    return 0;
  }, [rules]);

  const getCountriesForRule = useCallback((ruleId: number, paramIndex: number = 1) => {
    const rule = rules.find(r => r.id === ruleId);
    if (!rule) {
      // Return default high-risk countries if rule not found
      return ["AF", "BY", "KP", "MM", "RU", "SY", "YE", "ZW"];
    }
    
    const param = rule.parameters[paramIndex];
    if (param && param.type === 'countries' && Array.isArray(param.value)) {
      return param.value as string[];
    }
    return [];
  }, [rules]);

  return (
    <RulesContext.Provider value={{ rules, isLoading, refreshRules: fetchRules, getRuleById, getThresholdForRule, getCountriesForRule }}>
      {children}
    </RulesContext.Provider>
  );
}

export function useRules() {
  const context = useContext(RulesContext);
  if (!context) {
    throw new Error("useRules must be used within a RulesProvider");
  }
  return context;
}
