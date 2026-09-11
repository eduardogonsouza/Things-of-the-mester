import { signAssets } from "@/api/assets";
import { listCreatures } from "@/api/bestiary";
import { listObjectItems, listTokenItems } from "@/api/library";
import type {
  ObjectLibraryItem as AccountObjectItem,
  TokenLibraryItem as AccountTokenItem,
} from "@/types/api";
import type { ObjectLibraryItem, TokenLibraryItem } from "@/helpers/model";

export const ACCOUNT_ID_PREFIX = "account:";

export function isAccountLibraryId(id: string): boolean {
  return id.startsWith(ACCOUNT_ID_PREFIX);
}

export function accountIdOf(localId: string): string | null {
  return isAccountLibraryId(localId)
    ? localId.slice(ACCOUNT_ID_PREFIX.length)
    : null;
}

export function localIdForAccountItem(accountId: string): string {
  return `${ACCOUNT_ID_PREFIX}${accountId}`;
}

export interface AccountLibrarySnapshot {
  tokens: TokenLibraryItem[];
  objects: ObjectLibraryItem[];
  imageUrls: Map<string, string>;
  variantUrls: Map<string, string[]>;
}

export const EMPTY_ACCOUNT_LIBRARY: AccountLibrarySnapshot = {
  tokens: [],
  objects: [],
  imageUrls: new Map(),
  variantUrls: new Map(),
};

function toTokenItem(item: AccountTokenItem): TokenLibraryItem {
  return {
    id: localIdForAccountItem(item.id),
    name: item.name,
    imageDataUrl: null,
    variants: [],
    color: item.color,
    frame: item.frame,
    opacity: item.opacity,
    defaultSize: item.defaultSize,
    rotation: item.rotation,
    mirrorX: item.mirrorX,
    mirrorY: item.mirrorY,
    showLabel: item.showLabel,
  };
}

function toObjectItem(item: AccountObjectItem): ObjectLibraryItem {
  return {
    id: localIdForAccountItem(item.id),
    name: item.name,
    imageDataUrl: null,
    defaultWidth: item.defaultWidth,
    defaultHeight: item.defaultHeight,
    defaultLayer: item.defaultLayer,
    lockAspectRatio: item.lockAspectRatio,
  };
}

export const CREATURE_LIBRARY_KEY = "libraryItemId";

export async function loadAccountLibrary(): Promise<AccountLibrarySnapshot> {
  const [tokenItems, objectItems, creatures] = await Promise.all([
    listTokenItems(),
    listObjectItems(),
    listCreatures().catch(() => []),
  ]);

  const creatureByLibraryItem = new Map<string, string>();
  for (const creature of creatures) {
    const linked = creature.data?.[CREATURE_LIBRARY_KEY];
    if (typeof linked === "string" && linked) {
      creatureByLibraryItem.set(linked, creature.id);
    }
  }

  const assetIds = [
    ...tokenItems.map((item) => item.imageAssetId),
    ...tokenItems.flatMap((item) => item.variantAssetIds),
    ...objectItems.map((item) => item.imageAssetId),
  ].filter((id): id is string => Boolean(id));

  const signed = new Map<string, string>();
  if (assetIds.length > 0) {
    const { assets } = await signAssets(assetIds);
    for (const asset of assets) {
      if (asset.url) signed.set(asset.id, asset.url);
    }
  }

  const imageUrls = new Map<string, string>();
  const remember = (localId: string, assetId: string | null) => {
    const url = assetId ? signed.get(assetId) : undefined;
    if (url) imageUrls.set(localId, url);
  };

  const variantUrls = new Map<string, string[]>();

  for (const item of tokenItems) {
    const localId = localIdForAccountItem(item.id);
    remember(localId, item.imageAssetId);

    const urls = item.variantAssetIds
      .map((assetId) => signed.get(assetId))
      .filter((url): url is string => Boolean(url));
    if (urls.length > 0) variantUrls.set(localId, urls);
  }
  for (const item of objectItems) {
    remember(localIdForAccountItem(item.id), item.imageAssetId);
  }

  return {
    tokens: tokenItems.map((item) => {
      const creatureId = creatureByLibraryItem.get(item.id);
      const mapped = toTokenItem(item);
      return creatureId ? { ...mapped, creatureId } : mapped;
    }),
    objects: objectItems.map(toObjectItem),
    imageUrls,
    variantUrls,
  };
}

export async function imageToDataUrl(url: string | undefined): Promise<string | null> {
  if (!url) return null;
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}
