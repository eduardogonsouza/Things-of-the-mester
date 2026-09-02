import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import type { User } from "@supabase/supabase-js";
import type { EmailLinkType } from "./callbackParams";
import {
  beginAuthFlow,
  consumeAuthFlow,
  discardAuthFlow,
  readAuthFlow,
  type AuthFlowKind,
  type StoredAuthFlow,
} from "./flowStorage";
import { isSafeAuthorizationCode } from "./security";
import { getSupabaseClient, requireSupabaseClient } from "./supabaseClient";
import {
  hasVerifiedFactor,
  useSupabaseSession,
  type AuthStatus,
} from "./useSupabaseSession";

export type { AuthStatus } from "./useSupabaseSession";

export type OAuthProvider = "google" | "discord";

export interface PasswordSignUpResult {
  confirmationRequired: boolean;
  status: AuthStatus;
}

export interface AuthContextValue {
  status: AuthStatus;
  userId: string | null;
  email: string | null;
  primaryProvider: string | null;
  hasPasswordIdentity: boolean;
  hasVerifiedMfa: boolean;

  completeAuthCallback: (
    code: string,
    flowId: string | null,
    fallbackKind?: AuthFlowKind,
  ) => Promise<StoredAuthFlow & { status: AuthStatus }>;
  completeEmailLink: (
    tokenHash: string,
    type: EmailLinkType,
  ) => Promise<AuthStatus>;
  refreshSecurityState: () => Promise<AuthStatus>;
  requestPasswordReset: (email: string) => Promise<void>;
  resendSignUpConfirmation: (
    email: string,
    returnTo?: unknown,
  ) => Promise<void>;
  signInWithPassword: (email: string, password: string) => Promise<AuthStatus>;
  signInWithProvider: (
    provider: OAuthProvider,
    returnTo?: unknown,
  ) => Promise<void>;
  signOut: () => Promise<void>;
  signUpWithPassword: (
    email: string,
    password: string,
    returnTo?: unknown,
  ) => Promise<PasswordSignUpResult>;
  updatePassword: (password: string) => Promise<void>;
  verifyMfa: (code: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = use(AuthContext);
  if (!value) {
    throw new Error("useAuth precisa estar dentro de <AuthProvider>.");
  }
  return value;
}

function hasPasswordIdentity(user: User | null): boolean {
  return (
    user?.identities?.some((identity) => identity.provider === "email") ?? false
  );
}

function readPrimaryProvider(user: User | null): string | null {
  const provider = user?.app_metadata.provider;
  return typeof provider === "string" ? provider : null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const supabase = getSupabaseClient();
  const { state, clearSession, inspectSession } = useSupabaseSession(supabase);

  useEffect(() => {
    if (state.status !== "authenticated") return;

    let stopBackgroundSync: (() => void) | null = null;
    let cancelled = false;
    void import("../sync/syncEngine").then(({ startBackgroundSync }) => {
      if (cancelled) return;
      stopBackgroundSync = startBackgroundSync();
    });

    return () => {
      cancelled = true;
      stopBackgroundSync?.();
    };
  }, [state.status]);

  const signInWithProvider = useCallback(
    async (provider: OAuthProvider, returnTo?: unknown) => {
      const client = requireSupabaseClient();
      const flow = beginAuthFlow("oauth", returnTo);

      const { error } = await client.auth.signInWithOAuth({
        provider,
        options: { redirectTo: flow.callbackUrl },
      });
      if (error) {
        discardAuthFlow(flow.flowId);
        throw error;
      }
    },
    [],
  );

  const signInWithPassword = useCallback(
    async (email: string, password: string) => {
      const { data, error } = await requireSupabaseClient()
        .auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;

      return inspectSession(data.session);
    },
    [inspectSession],
  );

  const signUpWithPassword = useCallback(
    async (
      email: string,
      password: string,
      returnTo?: unknown,
    ): Promise<PasswordSignUpResult> => {
      const client = requireSupabaseClient();
      const flow = beginAuthFlow("signup", returnTo);

      const { data, error } = await client.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: flow.callbackUrl },
      });
      if (error) {
        discardAuthFlow(flow.flowId);
        throw error;
      }

      if (!data.session) {
        return { confirmationRequired: true, status: "anonymous" };
      }

      discardAuthFlow(flow.flowId);
      return {
        confirmationRequired: false,
        status: await inspectSession(data.session),
      };
    },
    [inspectSession],
  );

  const completeAuthCallback = useCallback(
    async (
      code: string,
      flowId: string | null,
      fallbackKind: AuthFlowKind = "oauth",
    ) => {
      const client = requireSupabaseClient();

      if (!isSafeAuthorizationCode(code)) {
        throw new Error("O retorno de autenticação é inválido.");
      }
      if (!readAuthFlow(flowId, fallbackKind)) {
        throw new Error(
          "O retorno não corresponde a uma autenticação iniciada neste navegador.",
        );
      }

      const { data, error } = await client.auth.exchangeCodeForSession(code);
      if (error) throw error;

      const flow = consumeAuthFlow(flowId, fallbackKind);
      if (!flow) {
        await client.auth.signOut({ scope: "local" }).catch(() => undefined);
        throw new Error("O fluxo de autenticação já foi utilizado.");
      }

      return { ...flow, status: await inspectSession(data.session) };
    },
    [inspectSession],
  );

  const resendSignUpConfirmation = useCallback(
    async (email: string, returnTo?: unknown) => {
      const client = requireSupabaseClient();
      const flow = beginAuthFlow("signup", returnTo);

      const { error } = await client.auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo: flow.callbackUrl },
      });
      if (error) {
        discardAuthFlow(flow.flowId);
        throw error;
      }
    },
    [],
  );

  const completeEmailLink = useCallback(
    async (tokenHash: string, type: EmailLinkType) => {
      const { data, error } = await requireSupabaseClient().auth.verifyOtp({
        token_hash: tokenHash,
        type,
      });
      if (error) throw error;

      return inspectSession(data.session);
    },
    [inspectSession],
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    const client = requireSupabaseClient();
    const flow = beginAuthFlow("password-recovery", "/auth/update-password");

    const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: flow.callbackUrl,
    });
    if (error) {
      discardAuthFlow(flow.flowId);
      throw error;
    }
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    const client = requireSupabaseClient();

    const { error } = await client.auth.updateUser({ password });
    if (error) throw error;

    await client.auth.signOut({ scope: "others" }).catch(() => undefined);
  }, []);

  const verifyMfa = useCallback(
    async (code: string) => {
      const client = requireSupabaseClient();

      const { data: factors, error: factorsError } =
        await client.auth.mfa.listFactors();
      if (factorsError) throw factorsError;

      const factor = factors?.totp[0];
      if (!factor) throw new Error("Nenhum autenticador foi encontrado.");

      const { error } = await client.auth.mfa.challengeAndVerify({
        factorId: factor.id,
        code,
      });
      if (error) throw error;

      const { data: current, error: sessionError } =
        await client.auth.getSession();
      if (sessionError || !current.session) {
        throw sessionError ?? new Error("A sessão AAL2 não foi criada.");
      }

      if ((await inspectSession(current.session)) !== "authenticated") {
        throw new Error("A verificação em duas etapas não foi concluída.");
      }
    },
    [inspectSession],
  );

  const refreshSecurityState = useCallback(async () => {
    if (!supabase) return "disabled" as const;

    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;

    return inspectSession(data.session);
  }, [inspectSession, supabase]);

  const signOut = useCallback(async () => {
    clearSession();
    if (!supabase) return;

    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch {
      await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    }
  }, [clearSession, supabase]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status: state.status,
      userId: state.user?.id ?? null,
      email: state.user?.email ?? state.session?.user.email ?? null,
      primaryProvider: readPrimaryProvider(state.user),
      hasPasswordIdentity: hasPasswordIdentity(state.user),
      hasVerifiedMfa: state.user ? hasVerifiedFactor(state.user) : false,
      completeAuthCallback,
      completeEmailLink,
      refreshSecurityState,
      requestPasswordReset,
      resendSignUpConfirmation,
      signInWithPassword,
      signInWithProvider,
      signOut,
      signUpWithPassword,
      updatePassword,
      verifyMfa,
    }),
    [
      completeAuthCallback,
      completeEmailLink,
      refreshSecurityState,
      requestPasswordReset,
      resendSignUpConfirmation,
      signInWithPassword,
      signInWithProvider,
      signOut,
      signUpWithPassword,
      state,
      updatePassword,
      verifyMfa,
    ],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
