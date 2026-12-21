'use client';

import { createContext, useContext, useState, ReactNode } from 'react';

interface NavigationContextType {
  hasUnsavedChanges: boolean;
  setHasUnsavedChanges: (value: boolean) => void;
  showNavigationWarning: boolean;
  setShowNavigationWarning: (value: boolean) => void;
  pendingNavigation: (() => void) | null;
  setPendingNavigation: (fn: (() => void) | null) => void;
}

const NavigationContext = createContext<NavigationContextType | undefined>(undefined);

export function NavigationProvider({ children }: { children: ReactNode }) {
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showNavigationWarning, setShowNavigationWarning] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<(() => void) | null>(null);

  return (
    <NavigationContext.Provider
      value={{
        hasUnsavedChanges,
        setHasUnsavedChanges,
        showNavigationWarning,
        setShowNavigationWarning,
        pendingNavigation,
        setPendingNavigation,
      }}
    >
      {children}
    </NavigationContext.Provider>
  );
}

export function useNavigation() {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error('useNavigation must be used within NavigationProvider');
  }
  return context;
}
