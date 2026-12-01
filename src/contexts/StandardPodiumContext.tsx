import React, { createContext, useContext } from 'react';
import { PlayerPodiumSummary, StandardPodiumMap } from '../utils/standardPodium';

const StandardPodiumContext = createContext<StandardPodiumMap>({});

export interface StandardPodiumProviderProps {
  value: StandardPodiumMap;
  children: React.ReactNode;
}

export const StandardPodiumProvider: React.FC<StandardPodiumProviderProps> = ({ value, children }) => {
  return (
    <StandardPodiumContext.Provider value={value}>
      {children}
    </StandardPodiumContext.Provider>
  );
};

export function useStandardPodiumMap(): StandardPodiumMap {
  return useContext(StandardPodiumContext);
}

export function usePlayerStandardPodium(playerName?: string | null): PlayerPodiumSummary | undefined {
  const map = useContext(StandardPodiumContext);
  if (!playerName) return undefined;
  const key = playerName.trim().toLowerCase();
  if (!key) return undefined;
  return map[key];
}
