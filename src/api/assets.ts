import { apiFetch } from "@/api/client";
import type { Asset } from "@/types/api";
import {
  findRemoteAssetId,
  forgetRemoteAssetId,
  rememberRemoteAssetId,
  resolveRegisteredOriginalBlob,
  sha256Blob,
} from "@/helpers/assets/localAssetRegistry";
import { inspectImageBlob } from "@/helpers/assets/imagePipeline";
import { validateImageFile } from "@/helpers/assets/files";

export async function uploadAsset(
  file: Blob,
  fileName = "imagem",
): Promise<Asset> {
  validateImageFile(file);
  await inspectImageBlob(file);
  const form = new FormData();
  form.append("file", file, fileName);

  return apiFetch<Asset>("/assets/upload", { method: "POST", body: form });
}

async function resolveUploadBlob(
  file: Blob,
): Promise<{ blob: Blob; hash: string }> {
  const registeredOriginal = await resolveRegisteredOriginalBlob(file).catch(
    () => null,
  );
  const blob = registeredOriginal?.blob ?? file;
  const hash = registeredOriginal?.asset.hash ?? (await sha256Blob(blob));
  return { blob, hash };
}

export async function findUploadedAssetId(file: Blob): Promise<string | null> {
  const { hash } = await resolveUploadBlob(file);
  return findRemoteAssetId(hash);
}

export async function uploadAssetIdCached(
  file: Blob,
  fileName = "imagem",
): Promise<string> {
  const { blob, hash } = await resolveUploadBlob(file);
  const existingAssetId = await findRemoteAssetId(hash);
  if (existingAssetId) {
    return existingAssetId;
  }

  const asset = await uploadAsset(blob, fileName);
  await rememberRemoteAssetId(hash, asset.id);
  return asset.id;
}

export function getAsset(id: string): Promise<Asset> {
  return apiFetch<Asset>(`/assets/${id}`);
}

export async function signTabletopAssets(
  tabletopId: string,
  assetIds: string[],
): Promise<{ assets: Asset[]; expiresInSeconds: number }> {
  if (assetIds.length === 0) {
    return { assets: [], expiresInSeconds: 0 };
  }

  return apiFetch<{ assets: Asset[]; expiresInSeconds: number }>(
    `/tabletops/${tabletopId}/assets/sign`,
    { method: "POST", body: { assetIds } },
  );
}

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

export async function deleteAsset(id: string): Promise<void> {
  await apiFetch<void>(`/assets/${id}`, { method: "DELETE" });
  await forgetRemoteAssetId(id);
}
