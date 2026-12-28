'use client';

import React, { createContext, useCallback, useContext, useLayoutEffect, useState } from 'react';
import type { ActorSession } from '@/server/auth';

const STORAGE_KEY = 'coalflow-portal-actor';
const RAIL_KEY = 'coalflow-rail';

interface PortalSessionContextValue {
  actor: ActorSession | null;
  pendingHref: string | null;
  railPinned: boolean;
  setActor: (actor: ActorSession | null) => void;
  setPendingHref: (href: string | null) => void;
  setRailPinned: (pinned: boolean) => void;
  clearActor: () => void;
}

const PortalSessionContext = createContext<PortalSessionContextValue>({
  actor: null,
  pendingHref: null,
  railPinned: true,
  setActor: () => {},
  setPendingHref: () => {},
  setRailPinned: () => {},
  clearActor: () => {},
});

export function PortalSessionProvider({ children }: { children: React.ReactNode }) {
  const [actor, setActorState] = useState<ActorSession | null>(null);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [railPinned, setRailPinnedState] = useState<boolean>(true);

  useLayoutEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ActorSession;
        if (parsed?.userId && parsed?.membership?.role) {
          setActorState(parsed);
        }
      }
      const savedRail = localStorage.getItem(RAIL_KEY);
      const isCompact = savedRail === 'compact';
      setRailPinnedState(!isCompact);
      document.documentElement.dataset.rail = isCompact ? 'compact' : 'open';
    } catch {}
  }, []);

  const setRailPinned = useCallback((next: boolean) => {
    setRailPinnedState(next);
    try {
      const val = next ? 'open' : 'compact';
      localStorage.setItem(RAIL_KEY, val);
      document.documentElement.dataset.rail = val;
    } catch {}
  }, []);

  const setActor = useCallback((next: ActorSession | null) => {
    setActorState(next);
    try {
      if (next) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch {}
  }, []);

  const clearActor = useCallback(() => {
    setActorState(null);
    setPendingHref(null);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {}
  }, []);

  return (
    <PortalSessionContext.Provider
      value={{
        actor,
        pendingHref,
        railPinned,
        setActor,
        setPendingHref,
        setRailPinned,
        clearActor,
      }}
    >
      {children}
    </PortalSessionContext.Provider>
  );
}

export function usePortalSession() {
  return useContext(PortalSessionContext);
}
