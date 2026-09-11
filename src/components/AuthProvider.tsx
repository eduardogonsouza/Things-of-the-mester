import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import type { User } from "@supabase/supabase-js";
import type { EmailLinkType } from "@/helpers/auth/callbackParams";
import {
  beginAuthFlow,
  consumeAuthFlow,
  discardAuthFlow,
  readAuthFlow,
  type AuthFlowKind,
  type StoredAuthFlow,
} from "@/helpers/auth/flowStorage";
import { queryClient } from "@/api/queryClient";
import { isSafeAuthorizationCode } from "@/helpers/auth/security";
import { getSupabaseClient, requireSupabaseClient } from "@/helpers/auth/supabaseClient";
import { useSupabaseSession, type AuthStatus } from "@/hooks/useSupabaseSession";

export type { AuthStatus } from "@/hooks/useSupabaseSession";

export type OAuthProvider = "google" | "discord";

export interface ProviderSignInOptions {
  returnTo?: unknown;
  chooseAccount?: boolean;
}

export interface SignOutOptions {
  scope?: "global" | "local";
}

const ACCOUNT_CHOOSER: Record<OAuthProvider, Record<string, string>> = {
  google: { prompt: "select_account" },
  discord: { prompt: "consent" },
};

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
    options?: ProviderSignInOptions,
  ) => Promise<void>;
  signOut: (options?: SignOutOptions) => Promise<void>;
  signUpWithPassword: (
    email: string,
    password: string,
    returnTo?: unknown,
  ) => Promise<PasswordSignUpResult>;
  updatePassword: (password: string) => Promise<void>;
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
    void import("@/stores/sync/syncEngine").then(({ startBackgroundSync }) => {
      if (cancelled) return;
      stopBackgroundSync = startBackgroundSync();
    });

    return () => {
      cancelled = true;
      stopBackgroundSync?.();
    };
  }, [state.status]);

  const signInWithProvider = useCallback(
    async (
      provider: OAuthProvider,
      { returnTo, chooseAccount = false }: ProviderSignInOptions = {},
    ) => {
      const client = requireSupabaseClient();
      const flow = beginAuthFlow("oauth", returnTo);

      const { error } = await client.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: flow.callbackUrl,
          ...(chooseAccount ? { queryParams: ACCOUNT_CHOOSER[provider] } : {}),
        },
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

  const refreshSecurityState = useCallback(async () => {
    if (!supabase) return "disabled" as const;

    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;

    return inspectSession(data.session);
  }, [inspectSession, supabase]);

  const signOut = useCallback(async ({ scope = "global" }: SignOutOptions = {}) => {
    clearSession();
    queryClient.clear();
    if (!supabase) return;

    try {
      const { error } = await supabase.auth.signOut({ scope });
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
    ],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
