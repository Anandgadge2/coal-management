'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ActorSession } from '@/server/auth';

const STORAGE_KEY = 'coalflow-portal-actor';

interface PortalSessionContextValue {
  actor: ActorSession | null;
  pendingHref: string | null;
  setActor: (actor: ActorSession | null) => void;
  setPendingHref: (href: string | null) => void;
  clearActor: () => void;
}

const PortalSessionContext = createContext<PortalSessionContextValue>({
  actor: null,
  pendingHref: null,
  setActor: () => {},
  setPendingHref: () => {},
  clearActor: () => {},
});

export function PortalSessionProvider({ children }: { children: React.ReactNode }) {
  const [actor, setActorState] = useState<ActorSession | null>(null);
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ActorSession;
        if (parsed?.userId && parsed?.membership?.role) {
          setActorState(parsed);
        }
      }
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
      value={{ actor, pendingHref, setActor, setPendingHref, clearActor }}
    >
      {children}
    </PortalSessionContext.Provider>
  );
}

export function usePortalSession() {
  return useContext(PortalSessionContext);
}
