import { apiFetch } from "./client";
import type { Profile } from "./types";

export function getProfile(): Promise<Profile> {
  return apiFetch<Profile>("/profile");
}

export function updateProfile(displayName: string | null): Promise<Profile> {
  return apiFetch<Profile>("/profile", {
    method: "PATCH",
    body: { displayName },
  });
}

/**
 * Exclui a conta e tudo que pertence a ela.
 *
 * Exige o codigo do autenticador no momento da acao: uma sessao AAL2 aberta ha
 * horas nao basta para uma operacao irreversivel.
 */
export function deleteAccount(code: string): Promise<void> {
  return apiFetch<void>("/profile", { method: "DELETE", body: { code } });
}
