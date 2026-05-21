/**
 * Bootstraps the user session on app load via GET /me.
 * Exposes session state and helpers through SessionContext.
 */
import { createContext, useCallback, useContext, useEffect, useState } from "react";

import type { EndUserRole } from "@kaufbau/shared-types";

import { meApi, type AuthUser, type MeResponse } from "@/features/auth/api/auth.api";

interface SessionState {
  user: AuthUser | null;
  activeRole: EndUserRole | null;
  profiles: MeResponse["profiles"];
  isLoading: boolean;
  isAuthenticated: boolean;
}

interface SessionActions {
  refresh: () => Promise<void>;
  setActiveRole: (role: EndUserRole) => void;
  clearSession: () => void;
}

type SessionContextValue = SessionState & SessionActions;

const SessionContext = createContext<SessionContextValue | null>(null);

const INITIAL_STATE: SessionState = {
  user: null,
  activeRole: null,
  profiles: {},
  isLoading: true,
  isAuthenticated: false,
};

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SessionState>(INITIAL_STATE);

  const refresh = useCallback(async () => {
    setState((s) => ({ ...s, isLoading: true }));
    try {
      const data = await meApi.getMe();
      setState({
        user: data.user,
        activeRole: data.activeRole,
        profiles: data.profiles,
        isLoading: false,
        isAuthenticated: true,
      });
    } catch {
      setState({ ...INITIAL_STATE, isLoading: false });
    }
  }, []);

  const setActiveRole = useCallback((role: EndUserRole) => {
    setState((s) => ({ ...s, activeRole: role }));
  }, []);

  const clearSession = useCallback(() => {
    setState({ ...INITIAL_STATE, isLoading: false });
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <SessionContext.Provider value={{ ...state, refresh, setActiveRole, clearSession }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside <SessionProvider>");
  return ctx;
}
