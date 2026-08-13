import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { setApiTokenProvider, setApiUnauthorizedHandler } from "../api/client";
import type { ApiSession } from "../api/types";
import { env } from "../config/env";
import { startBackgroundSync } from "../sync/syncEngine";
import { getSupabaseClient, readAssuranceLevel } from "./supabaseClient";

export type AuthStatus =

  | "loading"

  | "disabled"

  | "anonymous"

  | "authenticated";

export interface AuthContextValue {
  status: AuthStatus;
  userId: string | null;
  email: string | null;

  applySession: (session: ApiSession) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = use(AuthContext);
  if (!value) {
    throw new Error("useAuth precisa estar dentro de <AuthProvider>.");
  }
  return value;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const supabase = getSupabaseClient();

  const [status, setStatus] = useState<AuthStatus>(
    env.remoteEnabled ? "loading" : "disabled",
  );
  const [session, setSession] = useState<Session | null>(null);

const acceptSession = useCallback((candidate: Session | null) => {
    if (!candidate || readAssuranceLevel(candidate.access_token) !== "aal2") {
      setSession(null);
      setStatus(env.remoteEnabled ? "anonymous" : "disabled");
      return false;
    }

    setSession(candidate);
    setStatus("authenticated");
    return true;
  }, []);

  useEffect(() => {
    if (!supabase) return;

    let active = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (active) acceptSession(data.session);
    });

const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      if (active) acceptSession(next);
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [acceptSession, supabase]);

useEffect(() => {
    if (!supabase) {
      setApiTokenProvider(async () => null);
      return;
    }

    setApiTokenProvider(async () => {
      const { data } = await supabase.auth.getSession();
      return data.session?.access_token ?? null;
    });
  }, [supabase]);

  /**
   * Uma sessao recusada pelo backend derruba a sessao local, e as guardas de
   * rota levam de volta ao login. Sem isto, a interface continuaria
   * autenticada acumulando erros que a pessoa nao teria como resolver.
   */
  useEffect(() => {
    if (!supabase) return;

    setApiUnauthorizedHandler(() => {
      void supabase.auth.signOut().finally(() => {
        setSession(null);
        setStatus(env.remoteEnabled ? "anonymous" : "disabled");
      });
    });

    return () => setApiUnauthorizedHandler(() => undefined);
  }, [supabase]);

  useEffect(() => {
    if (status !== "authenticated") return;
    return startBackgroundSync();
  }, [status]);

  const applySession = useCallback(
    async (incoming: ApiSession) => {
      if (!supabase) return;

      const { data, error } = await supabase.auth.setSession({
        access_token: incoming.accessToken,
        refresh_token: incoming.refreshToken,
      });

      if (error || !acceptSession(data.session)) {
        throw new Error("A sessão recebida não pode ser usada.");
      }
    },
    [acceptSession, supabase],
  );

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setStatus(env.remoteEnabled ? "anonymous" : "disabled");
  }, [supabase]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      userId: session?.user.id ?? null,
      email: session?.user.email ?? null,
      applySession,
      signOut,
    }),
    [applySession, session, signOut, status],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
