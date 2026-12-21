"use client";

import { createContext, useContext, useMemo, useCallback, type ReactNode } from "react";
import {
  useDemoState,
  setAlertStatus,
  statusNameToId,
  statusIdToName,
  STATUS_IDS,
} from "@/lib/demoStore";

interface AlertStatusContextType {
  /** Status names the visitor chose, keyed by alert id. Backed by the local demo store. */
  statusCache: Record<number, string>;
  /** Saves a status choice in this browser only. serverStatus is what the server reports. */
  updateStatus: (alertId: number, newStatus: string, serverStatus?: string) => void;
  getStatus: (alertId: number, fallback: string) => string;
  getAllOverrides: () => Record<number, string>;
}

const AlertStatusContext = createContext<AlertStatusContextType | null>(null);

export function AlertStatusProvider({ children }: { children: ReactNode }) {
  const demo = useDemoState();

  const statusCache = useMemo(() => {
    const cache: Record<number, string> = {};
    for (const [alertId, change] of Object.entries(demo.statuses)) {
      cache[Number(alertId)] = statusIdToName(change.statusId);
    }
    return cache;
  }, [demo.statuses]);

  const updateStatus = useCallback(
    (alertId: number, newStatus: string, serverStatus?: string) => {
      const statusId = statusNameToId(newStatus);
      if (statusId === null) return;
      const serverId = statusNameToId(serverStatus) ?? STATUS_IDS.new;
      setAlertStatus(alertId, statusId, serverId);
    },
    [],
  );

  const getStatus = useCallback(
    (alertId: number, fallback: string) => statusCache[alertId] ?? fallback,
    [statusCache],
  );

  const getAllOverrides = useCallback(() => statusCache, [statusCache]);

  const value = useMemo(
    () => ({ statusCache, updateStatus, getStatus, getAllOverrides }),
    [statusCache, updateStatus, getStatus, getAllOverrides],
  );

  return <AlertStatusContext.Provider value={value}>{children}</AlertStatusContext.Provider>;
}

export function useAlertStatus() {
  const context = useContext(AlertStatusContext);
  if (!context) {
    throw new Error("useAlertStatus must be used within an AlertStatusProvider");
  }
  return context;
}
