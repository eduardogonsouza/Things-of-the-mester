import { apiFetch } from "./client";
import type {
  ApiSession,
  RecoverResponse,
  RegisterResponse,
} from "./types";

/**
 * Cria a conta a partir do e-mail e devolve o segredo do autenticador.
 *
 * A conta ainda nao esta utilizavel: o fator TOTP nasce nao verificado e so e
 * ativado por `verifyTotp`, que confirma que o usuario guardou o segredo.
 */
export function register(email: string): Promise<RegisterResponse> {
  return apiFetch<RegisterResponse>("/auth/register", {
    method: "POST",
    body: { email },
    anonymous: true,
  });
}

/**
 * Primeira etapa do login.
 *
 * Responde do mesmo jeito para e-mail cadastrado ou nao, entao um `factorId`
 * aqui nao significa que a conta existe.
 */
export function login(email: string): Promise<{ factorId: string }> {
  return apiFetch<{ factorId: string }>("/auth/login", {
    method: "POST",
    body: { email },
    anonymous: true,
  });
}

/** Segunda etapa: valida o codigo e devolve a sessao ja em nivel AAL2. */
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

/** Troca o autenticador consumindo um codigo de recuperacao. */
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
