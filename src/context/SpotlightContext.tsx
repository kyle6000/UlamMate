import React, { createContext, useContext, useMemo, useRef } from 'react';
import { SpotlightTargetKey } from '../components/onboarding/SpotlightTour';

type SpotlightTargetsMap = Record<SpotlightTargetKey, React.RefObject<any>>;

const SpotlightContext = createContext<SpotlightTargetsMap | null>(null);

export const SpotlightProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const kusinaRef = useRef<any>(null);
  const decideRef = useRef<any>(null);
  const pantryRef = useRef<any>(null);
  const planoRef = useRef<any>(null);
  const favoritesRef = useRef<any>(null);

  const targets = useMemo<SpotlightTargetsMap>(
    () => ({
      kusina: kusinaRef,
      decide: decideRef,
      pantry: pantryRef,
      plano: planoRef,
      favorites: favoritesRef,
    }),
    []
  );

  return (
    <SpotlightContext.Provider value={targets}>
      {children}
    </SpotlightContext.Provider>
  );
};

export function useSpotlightTargets(): SpotlightTargetsMap | null {
  return useContext(SpotlightContext);
}
