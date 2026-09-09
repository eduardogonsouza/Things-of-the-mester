import { signAssets, uploadAssetIdCached } from "@/api/assets";
import { ByteLruCache } from "@/helpers/assets/byteLruCache";
import { IMAGE_PAYLOAD_BUDGET_BYTES } from "@/helpers/assets/memoryBudget";
import { blobToDataUrl, inspectImageBlob } from "@/helpers/assets/imagePipeline";
import {
  getLocalImageAssetBlobForRemoteId,
  getLocalImageAssetBlob,
  getLocalImageAssetOriginalBlob,
  isLocalAssetUri,
  registerLocalImageAsset,
  rememberLocalImageSource,
  rememberRemoteAssetId,
  resolveRegisteredOriginalBlob,
} from "@/helpers/assets/localAssetRegistry";
import { normalizeTabletopDocument, type TabletopDocument } from "@/helpers/model";

const ASSET_URI_PREFIX = "asset://";

function assetUri(assetId: string): string {
  return `${ASSET_URI_PREFIX}${assetId}`;
}

function assetIdFromUri(value: string): string | null {
  return value.startsWith(ASSET_URI_PREFIX)
    ? value.slice(ASSET_URI_PREFIX.length)
    : null;
}

type ImageMapper = (value: string) => string;

function walkImageFields(value: unknown, mapper: ImageMapper): unknown {
  if (Array.isArray(value)) {
    return value.map((entry) => walkImageFields(entry, mapper));
  }

  if (value !== null && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, entryValue] of Object.entries(
      value as Record<string, unknown>,
    )) {
      if (key === "imageDataUrl" && typeof entryValue === "string") {
        result[key] = mapper(entryValue);
      } else if (
        key === "variants" &&
        Array.isArray(entryValue) &&
        entryValue.every((item) => typeof item === "string")
      ) {
        result[key] = (entryValue as string[]).map(mapper);
      } else {
        result[key] = walkImageFields(entryValue, mapper);
      }
    }
    return result;
  }

  return value;
}

function isDataUrl(value: string): boolean {
  return value.startsWith("data:");
}

async function imageSourceToBlob(source: string): Promise<Blob> {
  if (isLocalAssetUri(source)) {
    const blob = await getLocalImageAssetOriginalBlob(source);
    if (!blob) {
      throw new Error("O asset local não está disponível para sincronização.");
    }
    return blob;
  }
  const response = await fetch(source);
  const sourceBlob = await response.blob();
  const registeredOriginal = await resolveRegisteredOriginalBlob(
    sourceBlob,
  ).catch(() => null);
  return registeredOriginal?.blob ?? sourceBlob;
}

async function urlToDataUrl(
  url: string,
  remoteAssetId?: string,
): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Não foi possível baixar o asset remoto.");
  }
  const blob = await response.blob();
  try {
    const asset = await registerLocalImageAsset(blob);
    const renderBlob = (await getLocalImageAssetBlob(asset.id, 4_096)) ?? blob;
    await rememberLocalImageSource(renderBlob, asset.id);
    if (remoteAssetId) {
      await rememberRemoteAssetId(asset.hash, remoteAssetId);
    }
    return blobToDataUrl(renderBlob);
  } catch {
    await inspectImageBlob(blob);
    return blobToDataUrl(blob);
  }
}

const uploadedAssetUris = new ByteLruCache<string>(IMAGE_PAYLOAD_BUDGET_BYTES);

export function clearUploadedAssetUriCache(): void {
  uploadedAssetUris.clear();
}

export async function prepareSnapshotForSync(
  document: TabletopDocument,
): Promise<unknown> {
  const localSources = new Set<string>();
  walkImageFields(document, (value) => {
    if (isDataUrl(value) || isLocalAssetUri(value)) localSources.add(value);
    return value;
  });

  for (const source of localSources) {
    if (uploadedAssetUris.has(source)) continue;
    const blob = await imageSourceToBlob(source);
    const assetId = await uploadAssetIdCached(blob);
    uploadedAssetUris.set(source, {
      value: assetUri(assetId),
      bytes: source.length,
      pinned: false,
    });
  }

  return walkImageFields(
    document,
    (value) => uploadedAssetUris.get(value)?.value ?? value,
  );
}

export async function resolveSnapshotAssets(
  rawSnapshot: unknown,
): Promise<TabletopDocument> {
  const assetIds = new Set<string>();
  walkImageFields(rawSnapshot, (value) => {
    const id = assetIdFromUri(value);
    if (id) assetIds.add(id);
    return value;
  });

  if (assetIds.size === 0) {
    return normalizeTabletopDocument(rawSnapshot);
  }

  const dataUrls = new Map<string, string>();

  await Promise.all(
    [...assetIds].map(async (assetId) => {
      const localBlob = await getLocalImageAssetBlobForRemoteId(
        assetId,
        4_096,
      ).catch(() => null);
      if (localBlob) {
        dataUrls.set(assetId, await blobToDataUrl(localBlob));
      }
    }),
  );

  const missingAssetIds = [...assetIds].filter(
    (assetId) => !dataUrls.has(assetId),
  );

  if (missingAssetIds.length > 0) {
    const { assets } = await signAssets(missingAssetIds);
    await Promise.all(
      assets.map(async (asset) => {
        if (!asset.url) return;
        try {
          dataUrls.set(asset.id, await urlToDataUrl(asset.url, asset.id));
        } catch {}
      }),
    );
  }

  const unresolvedAssetIds = [...assetIds].filter(
    (assetId) => !dataUrls.has(assetId),
  );
  if (unresolvedAssetIds.length > 0) {
    throw new Error(
      `Não foi possível resolver ${unresolvedAssetIds.length} asset(s) remoto(s).`,
    );
  }

  const resolved = walkImageFields(rawSnapshot, (value) => {
    const id = assetIdFromUri(value);
    return id === null ? value : (dataUrls.get(id) ?? value);
  });

  return normalizeTabletopDocument(resolved);
}
