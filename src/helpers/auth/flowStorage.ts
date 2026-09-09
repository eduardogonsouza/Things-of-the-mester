import { safeReturnPath } from "@/helpers/auth/security";

export type AuthFlowKind = "oauth" | "signup" | "password-recovery";

export interface StoredAuthFlow {
  kind: AuthFlowKind;
  returnTo: string;
}

interface SerializedAuthFlow extends StoredAuthFlow {
  version: 1;
  flowId: string;
  createdAt: number;
}

const STORAGE_KEY = "mester-tabletop-auth-flow";
const FLOW_MAX_AGE_MS = 24 * 60 * 60 * 1_000;
const FLOW_ID_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;
const CLOCK_SKEW_MS = 60_000;

function randomFlowId(): string {
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isAuthFlowKind(value: unknown): value is AuthFlowKind {
  return (
    value === "oauth" || value === "signup" || value === "password-recovery"
  );
}

function defaultReturnTo(kind: AuthFlowKind): string {
  return kind === "password-recovery" ? "/auth/update-password" : "/campaigns";
}

function buildCallbackUrl(flowId: string, kind: AuthFlowKind): string {
  const callback = new URL("/auth/callback", window.location.origin);
  callback.searchParams.set("flow", flowId);
  callback.searchParams.set("intent", kind);
  return callback.toString();
}

function readPendingFlow(now: number): SerializedAuthFlow | null {
  let raw: string | null = null;
  try {
    raw = storage()?.getItem(STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
  if (!raw) return null;

  let parsed: Partial<SerializedAuthFlow>;
  try {
    parsed = JSON.parse(raw) as Partial<SerializedAuthFlow>;
  } catch {
    return null;
  }

  const { version, flowId, kind, createdAt } = parsed;
  if (
    version !== 1 ||
    typeof flowId !== "string" ||
    !FLOW_ID_PATTERN.test(flowId) ||
    !isAuthFlowKind(kind) ||
    typeof createdAt !== "number" ||
    createdAt > now + CLOCK_SKEW_MS ||
    now - createdAt > FLOW_MAX_AGE_MS
  ) {
    return null;
  }

  return {
    version,
    flowId,
    kind,
    createdAt,
    returnTo: safeReturnPath(parsed.returnTo, defaultReturnTo(kind)),
  };
}

function matchPendingFlow(
  flowId: unknown,
  expectedKind: AuthFlowKind,
  now: number,
): SerializedAuthFlow | null {
  if (typeof flowId !== "string" || !FLOW_ID_PATTERN.test(flowId)) {
    return null;
  }

  const pending = readPendingFlow(now);
  return pending?.flowId === flowId && pending.kind === expectedKind
    ? pending
    : null;
}

function forgetPendingFlow(): void {
  try {
    storage()?.removeItem(STORAGE_KEY);
  } catch {
    return;
  }
}

export function beginAuthFlow(
  kind: AuthFlowKind,
  returnTo?: unknown,
): { callbackUrl: string; flowId: string } {
  const flowId = randomFlowId();
  const pending: SerializedAuthFlow = {
    version: 1,
    flowId,
    kind,
    returnTo: safeReturnPath(returnTo, defaultReturnTo(kind)),
    createdAt: Date.now(),
  };

  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify(pending));
  } catch {
    throw new Error(
      "O navegador bloqueou o armazenamento local, necessário para concluir a autenticação com segurança.",
    );
  }

  return { callbackUrl: buildCallbackUrl(flowId, kind), flowId };
}

export function discardAuthFlow(flowId: string): void {
  if (readPendingFlow(Date.now())?.flowId === flowId) {
    forgetPendingFlow();
  }
}

export function readAuthFlow(
  flowId: unknown,
  expectedKind: AuthFlowKind,
  now = Date.now(),
): StoredAuthFlow | null {
  const pending = matchPendingFlow(flowId, expectedKind, now);
  return pending && { kind: pending.kind, returnTo: pending.returnTo };
}

export function consumeAuthFlow(
  flowId: unknown,
  expectedKind: AuthFlowKind,
  now = Date.now(),
): StoredAuthFlow | null {
  const pending = matchPendingFlow(flowId, expectedKind, now);
  if (!pending) return null;

  forgetPendingFlow();
  return { kind: pending.kind, returnTo: pending.returnTo };
}

export function parseAuthFlowKind(value: unknown): AuthFlowKind {
  return isAuthFlowKind(value) ? value : "oauth";
}
