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
import { getSupabaseClient } from "./supabaseClient";

export type AuthStatus = "loading" | "disabled" | "anonymous" | "authenticated";

export type OAuthProvider = "google" | "discord";

export interface AuthContextValue {
  status: AuthStatus;
  userId: string | null;
  email: string | null;

  applySession: (session: ApiSession) => Promise<void>;
  signInWithProvider: (provider: OAuthProvider) => Promise<void>;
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

  /**
   * Uma sessao vinda de provedor externo nasce `aal1` — so o TOTP produz
   * `aal2`. Exigir `aal2` aqui recusaria quem entrou pelo Google ou pelo
   * Discord, entao o criterio e ter sessao valida.
   */
  const acceptSession = useCallback((candidate: Session | null) => {
    if (!candidate) {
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

  useEffect(() => {
    if (!supabase) return;

    setApiUnauthorizedHandler(() => {
      setSession(null);
      setStatus(env.remoteEnabled ? "anonymous" : "disabled");
      void supabase.auth.signOut().catch(() => undefined);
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

  const signInWithProvider = useCallback(
    async (provider: OAuthProvider) => {
      if (!supabase) return;

      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: `${window.location.origin}/` },
      });

      if (error) {
        throw new Error("Não foi possível abrir a entrada com esse provedor.");
      }
    },
    [supabase],
  );

  const signOut = useCallback(async () => {
    setSession(null);
    setStatus(env.remoteEnabled ? "anonymous" : "disabled");

    if (!supabase) return;

    try {
      await supabase.auth.signOut();
    } catch {
      await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    }
  }, [supabase]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      userId: session?.user.id ?? null,
      email: session?.user.email ?? null,
      applySession,
      signInWithProvider,
      signOut,
    }),
    [applySession, session, signInWithProvider, signOut, status],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
