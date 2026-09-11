import { safeReturnPath } from "@/helpers/auth/security";

const STORAGE_KEY = "mester-pending-invite";
const MAX_AGE_MS = 24 * 60 * 60 * 1_000;
const CLOCK_SKEW_MS = 60_000;
const TOKEN_PATTERN = /^[0-9a-f]{64}$/;

interface StoredInvite {
  token: string;
  savedAt: number;
}

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readPendingInviteToken(now = Date.now()): string | null {
  let raw: string | null;
  try {
    raw = storage()?.getItem(STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
  if (!raw) return null;

  let parsed: Partial<StoredInvite>;
  try {
    parsed = JSON.parse(raw) as Partial<StoredInvite>;
  } catch {
    return null;
  }

  const { token, savedAt } = parsed;
  const fresh =
    typeof savedAt === "number" &&
    savedAt <= now + CLOCK_SKEW_MS &&
    now - savedAt < MAX_AGE_MS;

  return fresh && typeof token === "string" && TOKEN_PATTERN.test(token)
    ? token
    : null;
}

export function invitePath(token: string): string {
  return `/convite/${token}`;
}

export function rememberPendingInvite(token: string): void {
  if (!TOKEN_PATTERN.test(token)) return;

  const pending: StoredInvite = { token, savedAt: Date.now() };
  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify(pending));
  } catch {
    return;
  }
}

export function forgetPendingInvite(): void {
  try {
    storage()?.removeItem(STORAGE_KEY);
  } catch {
    return;
  }
}

export function returnPathAfterSignIn(requested: unknown): string {
  const pending = readPendingInviteToken();
  return safeReturnPath(requested, pending ? invitePath(pending) : undefined);
}
