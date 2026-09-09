import { uploadAssetIdCached } from "@/api/assets";
import {
  getLocalImageAssetOriginalBlob,
  isLocalAssetUri,
  resolveRegisteredOriginalBlob,
} from "@/helpers/assets/localAssetRegistry";
import { ApiError } from "@/api/client";
import {
  createObjectItem,
  createTokenItem,
  listObjectItems,
  listTokenItems,
  updateObjectItem,
  updateTokenItem,
} from "@/api/library";
import type { TabletopDocument } from "@/helpers/model";
import { accountIdOf } from "@/stores/sync/accountLibrary";

const UUID_SALT = "mester-library-item";

const MAX_VARIANTS = 9;

export async function stableUuidFrom(localId: string): Promise<string> {
  const source = new TextEncoder().encode(`${UUID_SALT}:${localId}`);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", source));
  const bytes = digest.slice(0, 16);

  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;

  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(Number.isFinite(value) ? value : min, min), max);

function fingerprint(image: string | null): string {
  if (!image) return "0";
  return `${image.length}~${image.slice(-24)}`;
}

export function librarySignature(document: TabletopDocument): string {
  return [
    ...document.tokenLibrary.map(
      (item) =>
        `${item.id}:${item.name}:${fingerprint(item.imageDataUrl)}:${item.variants
          .map(fingerprint)
          .join(",")}`,
    ),
    ...document.objectLibrary.map(
      (item) => `${item.id}:${item.name}:${fingerprint(item.imageDataUrl)}`,
    ),
  ].join("|");
}

async function uploadImage(dataUrl: string | null): Promise<string | null> {
  if (!dataUrl) return null;

  if (isLocalAssetUri(dataUrl)) {
    const blob = await getLocalImageAssetOriginalBlob(dataUrl);
    if (!blob) {
      throw new Error("O asset local não está disponível para envio.");
    }
    return uploadAssetIdCached(blob);
  }
  const sourceBlob = await (await fetch(dataUrl)).blob();
  const registeredOriginal = await resolveRegisteredOriginalBlob(
    sourceBlob,
  ).catch(() => null);
  return uploadAssetIdCached(registeredOriginal?.blob ?? sourceBlob);
}

async function upsert(
  create: () => Promise<unknown>,
  update: () => Promise<unknown>,
): Promise<void> {
  try {
    await create();
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) {
      await update();
      return;
    }
    throw error;
  }
}

function mergeVariants(local: string[], remote: string[]): string[] {
  return [...new Set([...local, ...remote])].slice(0, MAX_VARIANTS);
}

async function readAccountLibrary(): Promise<{
  tokens: Map<string, { imageAssetId: string | null; variantAssetIds: string[] }>;
  objects: Map<string, { imageAssetId: string | null }>;
}> {
  const [tokens, objects] = await Promise.all([
    listTokenItems().catch(() => []),
    listObjectItems().catch(() => []),
  ]);

  return {
    tokens: new Map(
      tokens.map((item) => [
        item.id,
        {
          imageAssetId: item.imageAssetId,
          variantAssetIds: item.variantAssetIds ?? [],
        },
      ]),
    ),
    objects: new Map(
      objects.map((item) => [item.id, { imageAssetId: item.imageAssetId }]),
    ),
  };
}

export async function pushLibraryToAccount(
  document: TabletopDocument,
): Promise<void> {
  const account = await readAccountLibrary();

  for (const item of document.tokenLibrary) {
    const upstreamId = accountIdOf(item.id);
    const id = upstreamId ?? (await stableUuidFrom(item.id));
    const imageAssetId = await uploadImage(item.imageDataUrl);

    const localVariantIds: string[] = [];
    for (const variant of item.variants.slice(0, MAX_VARIANTS)) {
      const assetId = await uploadImage(variant);
      if (assetId) localVariantIds.push(assetId);
    }

    const stored = account.tokens.get(id);
    const variantAssetIds = mergeVariants(
      localVariantIds,
      stored?.variantAssetIds ?? [],
    );

    const payload = {
      name: item.name.slice(0, 160),
      color: item.color,
      frame: item.frame,
      opacity: clamp(item.opacity, 0.1, 1),
      defaultSize: clamp(item.defaultSize, 12, 600),
      rotation: clamp(item.rotation, 0, 359.999),
      mirrorX: item.mirrorX,
      mirrorY: item.mirrorY,
      showLabel: item.showLabel,
      imageAssetId: imageAssetId ?? stored?.imageAssetId ?? null,
      variantAssetIds,
    };

    await upsert(
      () => createTokenItem({ id, ...payload }),
      () => updateTokenItem(id, payload),
    );
  }

  for (const item of document.objectLibrary) {
    const upstreamId = accountIdOf(item.id);
    const id = upstreamId ?? (await stableUuidFrom(item.id));
    const imageAssetId = await uploadImage(item.imageDataUrl);

    const payload = {
      name: item.name.slice(0, 160),
      defaultWidth: clamp(item.defaultWidth, 12, 1600),
      defaultHeight: clamp(item.defaultHeight, 12, 1600),
      defaultLayer: item.defaultLayer,
      lockAspectRatio: item.lockAspectRatio,
      imageAssetId:
        imageAssetId ?? account.objects.get(id)?.imageAssetId ?? null,
    };

    await upsert(
      () => createObjectItem({ id, ...payload }),
      () => updateObjectItem(id, payload),
    );
  }
}
