import { apiFetch } from "./client";
import type { Campaign } from "./types";

export interface UploadCampaignInput {
  campaign: { id?: string; name: string; description?: string | null };
  tabletops: { id?: string; name: string; snapshot: unknown }[];
}

export interface UploadCampaignResult {
  campaign: Campaign;
  tabletops: { localId: string | null; id: string; name: string }[];
}

/**
 * Sobe uma campanha inteira criada no modo convidado.
 *
 * As imagens precisam ter sido enviadas antes por `/assets/upload` e
 * substituidas no snapshot por referencias `asset://`.
 *
 * A `idempotencyKey` torna o envio retomavel: se a conexao cair no meio,
 * repetir a mesma chave devolve o resultado ja gravado em vez de criar uma
 * segunda campanha.
 */
export function uploadCampaign(
  input: UploadCampaignInput,
  idempotencyKey: string,
): Promise<UploadCampaignResult> {
  return apiFetch<UploadCampaignResult>("/guest/upload-campaign", {
    method: "POST",
    body: input,
    idempotencyKey,
  });
}
