import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as api from "@/lib/api";
import { isAuthError } from "@/lib/authError";
import { setIsOnline } from "@/lib/network";
import { prepareOfflineForUser } from "@/lib/repo";
import { startGoogleSignIn } from "@/lib/googleAuth";
import { syncAll } from "@/lib/sync";
import { sessionStorage } from "@/lib/sessionStore";
import { createSessionController } from "@/lib/sessionController";
import type { User } from "@/lib/types";

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isOffline: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(navigator.onLine === false);
  const controller = useMemo(() => {
    const instance = createSessionController(sessionStorage, async () => {
      const expectedToken = instance.getSnapshot().token;
      try {
        const result = await api.getMe();
        if (expectedToken === instance.getSnapshot().token) {
          setIsOffline(false);
          setIsOnline(true);
        }
        return result;
      } catch (error) {
        if (expectedToken === instance.getSnapshot().token && !isAuthError(error)) setIsOffline(true);
        throw error;
      }
    }, { prepareUser: (nextUser, restoring) => prepareOfflineForUser(nextUser.id, restoring) });
    return instance;
  }, []);
  const [{ user, token }, setSession] = useState(controller.getSnapshot);

  useEffect(() => {
    let cancelled = false;
    const unsubscribe = controller.subscribe(setSession);
    api.setApiTokenGetter(() => controller.getSnapshot().token);
    controller.bootstrap().finally(() => { if (!cancelled) setIsLoading(false); });
    return () => {
      cancelled = true;
      unsubscribe();
      controller.cancelPending();
    };
  }, [controller]);

  useEffect(() => {
    const refresh = () => { void controller.refresh(); };
    const onOnline = () => { setIsOffline(false); setIsOnline(true); refresh(); };
    const onOffline = () => { setIsOffline(true); setIsOnline(false); };
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", onVisible);
    const timer = setInterval(onVisible, 5 * 60 * 1000);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(timer);
    };
  }, [controller]);

  useEffect(() => {
    if (!isLoading && !isOffline && user?.id && token) void syncAll().catch(() => {});
  }, [isLoading, isOffline, user?.id, token]);

  const login = useCallback(async (email: string, password: string) => {
    await controller.signIn(() => api.login(email.trim().toLowerCase(), password));
  }, [controller]);

  const loginWithGoogle = useCallback(async () => {
    await controller.signIn(async () => ({ token: await startGoogleSignIn() }));
  }, [controller]);

  const logout = useCallback(async () => {
    const outgoingToken = controller.getSnapshot().token;
    if (outgoingToken) void api.logout(outgoingToken).catch(() => {});
    await controller.clear();
  }, [controller]);

  const value = useMemo<AuthContextValue>(() => ({
    user, token, isLoading, isOffline, login, loginWithGoogle, logout, refreshUser: controller.refresh,
  }), [user, token, isLoading, isOffline, login, loginWithGoogle, logout, controller]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return context;
}
