import { useCallback, useEffect, useRef, useState } from "react";
import type { Session, SupabaseClient, User } from "@supabase/supabase-js";
import { setApiTokenProvider, setApiUnauthorizedHandler } from "../api/client";
import { env } from "../config/env";
import { reconcileAccountScope } from "./accountScope";
import {
  isAccessTokenFresh,
  isSessionLocallyValid,
  readAssuranceLevel,
  requiresMfaUpgrade,
} from "./security";

export type AuthStatus =
  | "loading"
  | "disabled"
  | "anonymous"
  | "mfa_required"
  | "authenticated";

export interface SessionState {
  session: Session | null;
  status: AuthStatus;
  user: User | null;
}

export interface SupabaseSession {
  state: SessionState;
  clearSession: () => void;
  inspectSession: (candidate: Session | null) => Promise<AuthStatus>;
}

const SIGNED_OUT: SessionState = {
  session: null,
  status: "anonymous",
  user: null,
};

function signedOutStatus(): AuthStatus {
  return env.remoteEnabled ? "anonymous" : "disabled";
}

function isSameSessionState(
  current: SessionState,
  next: SessionState,
): boolean {
  return (
    current.status === next.status &&
    current.session?.access_token === next.session?.access_token &&
    current.user?.id === next.user?.id &&
    current.user?.updated_at === next.user?.updated_at
  );
}

export function hasVerifiedFactor(user: User): boolean {
  return user.factors?.some((factor) => factor.status === "verified") ?? false;
}

export function useSupabaseSession(
  supabase: SupabaseClient | null,
): SupabaseSession {
  const [state, setState] = useState<SessionState>({
    ...SIGNED_OUT,
    status: env.remoteEnabled ? "loading" : "disabled",
  });
  const stateRef = useRef<SessionState>(state);
  const evaluationRef = useRef(0);
  const refreshPromiseRef = useRef<Promise<string | null> | null>(null);

  const commit = useCallback((next: SessionState) => {
    if (isSameSessionState(stateRef.current, next)) {
      return;
    }
    stateRef.current = next;
    setState(next);
  }, []);

  const clearSession = useCallback(() => {
    evaluationRef.current += 1;
    commit({ ...SIGNED_OUT, status: signedOutStatus() });
  }, [commit]);

  const inspectSession = useCallback(
    async (candidate: Session | null): Promise<AuthStatus> => {
      const evaluation = ++evaluationRef.current;
      const isCurrent = () => evaluation === evaluationRef.current;

      if (!supabase || !isSessionLocallyValid(candidate)) {
        const nextStatus = signedOutStatus();
        if (isCurrent()) commit({ ...SIGNED_OUT, status: nextStatus });
        return nextStatus;
      }

      const { data, error } = await supabase.auth.getUser(
        candidate.access_token,
      );
      if (error || !data.user || data.user.id !== candidate.user.id) {
        throw error ?? new Error("A sessão não pôde ser validada.");
      }

      const nextStatus: AuthStatus = requiresMfaUpgrade(
        readAssuranceLevel(candidate.access_token),
        hasVerifiedFactor(data.user),
      )
        ? "mfa_required"
        : "authenticated";

      if (nextStatus === "authenticated") {
        await reconcileAccountScope(data.user.id).catch(() => undefined);
      }

      if (isCurrent()) {
        commit({ session: candidate, status: nextStatus, user: data.user });
      }
      return nextStatus;
    },
    [commit, supabase],
  );

  useEffect(() => {
    if (!supabase) return;

    let active = true;

    const restoreStoredSession = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (active) await inspectSession(data.session);
      } catch {
        if (active) clearSession();
      }
    };
    void restoreStoredSession();

    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active || event === "INITIAL_SESSION") return;
      if (event === "SIGNED_OUT" || !nextSession) {
        clearSession();
        return;
      }

      window.setTimeout(() => {
        if (!active) return;
        void inspectSession(nextSession).catch(() => {
          if (active && stateRef.current.status === "loading") clearSession();
        });
      }, 0);
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [clearSession, inspectSession, supabase]);

  useEffect(() => {
    if (!supabase) {
      setApiTokenProvider(async () => null);
      return;
    }

    const refreshAccessToken = async (): Promise<string | null> => {
      refreshPromiseRef.current ??= (async () => {
        const { data, error } = await supabase.auth.refreshSession();
        if (error || !data.session) return null;

        return (await inspectSession(data.session)) === "authenticated"
          ? data.session.access_token
          : null;
      })().finally(() => {
        refreshPromiseRef.current = null;
      });

      return refreshPromiseRef.current;
    };

    const provideToken = async (
      forceRefresh: boolean,
    ): Promise<string | null> => {
      if (stateRef.current.status !== "authenticated") return null;

      const { data, error } = await supabase.auth.getSession();
      if (error || !isSessionLocallyValid(data.session)) return null;

      return !forceRefresh && isAccessTokenFresh(data.session)
        ? data.session.access_token
        : refreshAccessToken();
    };

    setApiTokenProvider((request) =>
      provideToken(request?.forceRefresh === true),
    );

    return () => setApiTokenProvider(async () => null);
  }, [inspectSession, supabase]);

  useEffect(() => {
    if (!supabase) return;

    setApiUnauthorizedHandler(() => {
      clearSession();
      void supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    });

    return () => setApiUnauthorizedHandler(() => undefined);
  }, [clearSession, supabase]);

  return { state, clearSession, inspectSession };
}
