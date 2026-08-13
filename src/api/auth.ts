import { apiFetch } from "./client";
import type {
  ApiSession,
  RecoverResponse,
  RegisterResponse,
} from "./types";

export function register(email: string): Promise<RegisterResponse> {
  return apiFetch<RegisterResponse>("/auth/register", {
    method: "POST",
    body: { email },
    anonymous: true,
  });
}

export function login(email: string): Promise<{ factorId: string }> {
  return apiFetch<{ factorId: string }>("/auth/login", {
    method: "POST",
    body: { email },
    anonymous: true,
  });
}

export async function verifyTotp(
  email: string,
  code: string,
): Promise<ApiSession> {
  const response = await apiFetch<{ session: ApiSession }>(
    "/auth/verify-totp",
    { method: "POST", body: { email, code }, anonymous: true },
  );
  return response.session;
}

export function recoverMfa(
  email: string,
  recoveryCode: string,
): Promise<RecoverResponse> {
  return apiFetch<RecoverResponse>("/auth/recover-mfa", {
    method: "POST",
    body: { email, recoveryCode },
    anonymous: true,
  });
}
