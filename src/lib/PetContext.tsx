/* eslint-disable */
"use client";

import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';

type PetAction = {
  type: 'success' | 'error' | 'alert' | 'idle';
  message?: string;
  timestamp: number;
};

interface PetContextType {
  currentAction: PetAction | null;
  triggerPetAction: (type: PetAction['type'], message?: string) => void;
}

const PetContext = createContext<PetContextType | undefined>(undefined);

export function PetProvider({ children }: { children: ReactNode }) {
  const [currentAction, setCurrentAction] = useState<PetAction | null>(null);

  const triggerPetAction = useCallback((type: PetAction['type'], message?: string) => {
    setCurrentAction({ type, message, timestamp: Date.now() });
  }, []);

  return (
    <PetContext.Provider value={{ currentAction, triggerPetAction }}>
      {children}
    </PetContext.Provider>
  );
}

export function usePet() {
  const context = useContext(PetContext);
  if (context === undefined) {
    throw new Error('usePet must be used within a PetProvider');
  }
  return context;
}
