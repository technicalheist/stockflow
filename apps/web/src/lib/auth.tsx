import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, ApiError } from "./api";
import type { Business, Data, MeUser } from "../types";

interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  businessName: string;
}

interface AuthContextValue {
  user: MeUser | null;
  business: Business | null;
  loading: boolean;
  permissions: string[];
  hasPermission: (permission: string) => boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchMe(): Promise<MeUser> {
  const res = await api.get<Data<MeUser>>("/auth/me");
  return res.data;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<MeUser | null>(null);
  const [loading, setLoading] = useState(true);

  const loadMe = useCallback(async (): Promise<MeUser | null> => {
    try {
      return await fetchMe();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        try {
          await api.post<Data<{ userId: string; sessionId: string }>>("/auth/refresh", {});
          return await fetchMe();
        } catch {
          return null;
        }
      }
      throw err;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const me = await loadMe();
        if (!cancelled) setUser(me);
      } catch {
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadMe]);

  const login = useCallback(
    async (email: string, password: string) => {
      await api.post<Data<{ ok: boolean }>>("/auth/login", { email, password });
      const me = await fetchMe();
      setUser(me);
    },
    []
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      await api.post<Data<{ businessId: string; userId: string; locationId: string }>>("/auth/register", payload);
      await api.post<Data<{ ok: boolean }>>("/auth/login", { email: payload.email, password: payload.password });
      const me = await fetchMe();
      setUser(me);
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await api.post<Data<{ ok: boolean }>>("/auth/logout", {});
    } catch {
      // ignore logout errors
    }
    setUser(null);
  }, []);

  const permissions = useMemo(
    () => (user?.role?.permissions ?? []).map((p) => p.permission),
    [user]
  );

  const hasPermission = useCallback(
    (permission: string) => permissions.includes(permission),
    [permissions]
  );

  const value = useMemo(
    () => ({
      user,
      business: user?.business ?? null,
      loading,
      permissions,
      hasPermission,
      login,
      register,
      logout
    }),
    [user, loading, permissions, hasPermission, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}