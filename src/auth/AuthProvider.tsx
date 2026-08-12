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
import { setApiTokenProvider } from "../api/client";
import type { ApiSession } from "../api/types";
import { env } from "../config/env";
import { getSupabaseClient, readAssuranceLevel } from "./supabaseClient";

export type AuthStatus =
  /** Ainda restaurando a sessao guardada. */
  | "loading"
  /** Sem backend configurado: so o modo convidado existe. */
  | "disabled"
  /** Backend disponivel, ninguem autenticado. */
  | "anonymous"
  /** Sessao valida e com o autenticador ja verificado. */
  | "authenticated";

export interface AuthContextValue {
  status: AuthStatus;
  userId: string | null;
  email: string | null;
  /** Guarda a sessao devolvida por `/auth/verify-totp`. */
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

  /**
   * Só sessões AAL2 valem.
   *
   * O backend nunca entrega tokens AAL1 ao navegador, então uma sessão sem
   * AAL2 aqui indica algo fora do fluxo normal e é descartada em vez de
   * receber acesso parcial.
   */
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

    // Cobre renovacao de token, logout em outra aba e expiracao.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      if (active) acceptSession(next);
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [acceptSession, supabase]);

  /**
   * A camada de API busca o token por aqui a cada requisicao. Passar por
   * `getSession()` em vez de guardar o token em estado garante que o valor
   * renovado pelo cliente Supabase seja sempre o usado.
   */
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

  const applySession = useCallback(
    async (incoming: ApiSession) => {
      if (!supabase) return;

      const { data, error } = await supabase.auth.setSession({
        access_token: incoming.accessToken,
        refresh_token: incoming.refreshToken,
      });

      if (error || !acceptSession(data.session)) {
        throw new Error("A sessao recebida nao pode ser usada.");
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
