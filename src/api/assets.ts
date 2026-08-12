import { apiFetch } from "./client";
import type { Asset } from "./types";

/**
 * Envia uma imagem e devolve o asset correspondente.
 *
 * A deduplicacao acontece no servidor por SHA-256: enviar o mesmo arquivo duas
 * vezes reaproveita o registro existente em vez de ocupar cota de novo.
 */
export function uploadAsset(file: Blob, fileName = "imagem"): Promise<Asset> {
  const form = new FormData();
  form.append("file", file, fileName);

  return apiFetch<Asset>("/assets/upload", { method: "POST", body: form });
}

export function getAsset(id: string): Promise<Asset> {
  return apiFetch<Asset>(`/assets/${id}`);
}

/**
 * Assina varias imagens de uma vez.
 *
 * Abrir uma mesa exige resolver todas as referencias `asset://` do snapshot;
 * pedir uma URL por imagem geraria dezenas de requisicoes por cena.
 */
export async function signAssets(
  assetIds: string[],
): Promise<{ assets: Asset[]; expiresInSeconds: number }> {
  if (assetIds.length === 0) {
    return { assets: [], expiresInSeconds: 0 };
  }

  return apiFetch<{ assets: Asset[]; expiresInSeconds: number }>(
    "/assets/sign",
    { method: "POST", body: { assetIds } },
  );
}

export function deleteAsset(id: string): Promise<void> {
  return apiFetch<void>(`/assets/${id}`, { method: "DELETE" });
}
