import React, { createContext, useContext, ReactNode } from 'react';
import { useAppState } from '../hooks/useAppState';

type AppStateContextType = ReturnType<typeof useAppState>;

const AppStateContext = createContext<AppStateContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const state = useAppState();
  return (
    <AppStateContext.Provider value={state}>
      {children}
    </AppStateContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppStateContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
