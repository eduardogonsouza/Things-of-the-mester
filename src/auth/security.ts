import type { Session } from "@supabase/supabase-js";

export interface AccessTokenClaims {
  aal?: unknown;
  exp?: unknown;
  sub?: unknown;
}

export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 72;

const MAX_RETURN_PATH_LENGTH = 2_048;

function decodeBase64Url(value: string): string | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;

  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(
    Math.ceil(value.length / 4) * 4,
    "=",
  );

  try {
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (character) =>
      character.charCodeAt(0),
    );
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function readAccessTokenClaims(
  accessToken: string,
): AccessTokenClaims | null {
  const parts = accessToken.split(".");
  if (parts.length !== 3 || !parts[1]) return null;

  const decoded = decodeBase64Url(parts[1]);
  if (!decoded) return null;

  try {
    const claims: unknown = JSON.parse(decoded);
    return typeof claims === "object" && claims !== null
      ? (claims as AccessTokenClaims)
      : null;
  } catch {
    return null;
  }
}

export function readAssuranceLevel(accessToken: string): string | null {
  const aal = readAccessTokenClaims(accessToken)?.aal;
  return typeof aal === "string" ? aal : null;
}

export function isSessionLocallyValid(
  session: Session | null,
  nowSeconds = Math.floor(Date.now() / 1_000),
): session is Session {
  if (
    !session?.access_token ||
    !session.refresh_token ||
    !session.user?.id
  ) {
    return false;
  }

  const claims = readAccessTokenClaims(session.access_token);
  if (!claims) return false;

  if (typeof claims.sub !== "string" || claims.sub !== session.user.id) {
    return false;
  }

  return typeof claims.exp === "number" && claims.exp > nowSeconds;
}

export function isAccessTokenFresh(
  session: Session,
  leewaySeconds = 60,
  nowSeconds = Math.floor(Date.now() / 1_000),
): boolean {
  const exp = readAccessTokenClaims(session.access_token)?.exp;
  return typeof exp === "number" && exp > nowSeconds + leewaySeconds;
}

const AUTHORIZATION_CODE_PATTERN = /^[A-Za-z0-9._~-]{8,4096}$/;

export function isSafeAuthorizationCode(code: string): boolean {
  return AUTHORIZATION_CODE_PATTERN.test(code);
}

export function requiresMfaUpgrade(
  assuranceLevel: string | null,
  hasVerifiedFactor: boolean,
): boolean {
  return hasVerifiedFactor && assuranceLevel !== "aal2";
}

export function describePasswordProblem(
  password: string,
  confirmation?: string,
): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `A senha precisa ter ao menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  }
  if (new Blob([password]).size > MAX_PASSWORD_LENGTH) {
    return `A senha pode ter no máximo ${MAX_PASSWORD_LENGTH} caracteres.`;
  }
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    return "Combine letras e números para uma senha mais resistente.";
  }
  if (confirmation !== undefined && password !== confirmation) {
    return "As senhas não coincidem.";
  }
  return null;
}

export function safeReturnPath(
  candidate: unknown,
  fallback = "/dashboard",
): string {
  if (
    typeof candidate !== "string" ||
    candidate.length === 0 ||
    candidate.length > MAX_RETURN_PATH_LENGTH ||
    !candidate.startsWith("/") ||
    candidate.startsWith("//") ||
    candidate.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(candidate)
  ) {
    return fallback;
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(candidate);
  } catch {
    return fallback;
  }

  if (decoded.startsWith("//") || decoded.includes("\\")) return fallback;

  const parsed = new URL(candidate, "https://mester.invalid");
  if (parsed.origin !== "https://mester.invalid") return fallback;
  if (parsed.pathname === "/" || parsed.pathname.startsWith("/auth/")) {
    return fallback;
  }

  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

export function normalizeOtp(value: string): string {
  return value.replace(/\D/g, "").slice(0, 6);
}
