import { ByteLruCache } from "./byteLruCache";
import {
  DEFAULT_RENDER_MAX_EDGE,
  prepareImageBlob,
  selectImageBlob,
  type ImageDerivative,
  type ImageDimensions,
  type PrepareImageOptions,
} from "./imagePipeline";

const DATABASE_NAME = "things-of-the-mester-assets";
const DATABASE_VERSION = 3;
const ASSET_STORE = "images";
const ASSET_ACCESS_STORE = "asset-access";
const SOURCE_HASH_STORE = "source-hashes";
const REMOTE_HASH_STORE = "remote-hashes";
const LOCAL_ASSET_PREFIX = "local-asset://";

export const LOCAL_ASSET_MEMORY_BUDGET_BYTES = 192 * 1024 * 1024;
export const LOCAL_ASSET_STORAGE_BUDGET_BYTES = 512 * 1024 * 1024;

export interface LocalImageAsset {
  id: string;
  uri: string;
  hash: string;
  mimeType: string;
  originalBytes: number;
  storedBytes: number;
  metadata: ImageDimensions;
  derivativeEdges: number[];
  createdAt: number;
  lastAccessedAt: number;
}

interface StoredImageDerivative extends ImageDerivative {}

interface StoredImageAsset extends LocalImageAsset {
  original: Blob;
  derivatives: StoredImageDerivative[];
}

interface SourceHashEntry {
  hash: string;
  assetId: string;
  updatedAt: number;
}

interface RemoteHashEntry {
  hash: string;
  assetId: string;
  updatedAt: number;
}

interface AssetAccessEntry {
  id: string;
  lastAccessedAt: number;
}

const memoryAssets = new ByteLruCache<StoredImageAsset>(
  LOCAL_ASSET_MEMORY_BUDGET_BYTES,
);
const memorySourceHashes = new Map<string, string>();
const memoryRemoteHashes = new Map<string, string>();
const pendingRegistrations = new Map<string, Promise<LocalImageAsset>>();
let databasePromise: Promise<IDBDatabase | null> | null = null;

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () =>
      reject(
        transaction.error ?? new Error("A gravação do asset foi cancelada."),
      );
    transaction.onerror = () =>
      reject(
        transaction.error ?? new Error("Não foi possível gravar o asset."),
      );
  });
}

async function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") {
    return null;
  }
  if (databasePromise) {
    return databasePromise;
  }

  databasePromise = new Promise((resolve) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(ASSET_STORE)) {
        const store = database.createObjectStore(ASSET_STORE, { keyPath: "id" });
        store.createIndex("hash", "hash", { unique: true });
      }
      if (!database.objectStoreNames.contains(SOURCE_HASH_STORE)) {
        const store = database.createObjectStore(SOURCE_HASH_STORE, {
          keyPath: "hash",
        });
        store.createIndex("assetId", "assetId", { unique: false });
      }
      if (!database.objectStoreNames.contains(ASSET_ACCESS_STORE)) {
        database.createObjectStore(ASSET_ACCESS_STORE, { keyPath: "id" });
      }
      let remoteStore: IDBObjectStore | null = null;
      if (!database.objectStoreNames.contains(REMOTE_HASH_STORE)) {
        remoteStore = database.createObjectStore(REMOTE_HASH_STORE, {
          keyPath: "hash",
        });
      } else if (request.transaction) {
        remoteStore = request.transaction.objectStore(REMOTE_HASH_STORE);
      }
      if (remoteStore && !remoteStore.indexNames.contains("assetId")) {
        remoteStore.createIndex("assetId", "assetId", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
  return databasePromise;
}

export function createLocalAssetUri(hash: string, mimeType?: string): string {
  const suffix = mimeType ? `?mime=${encodeURIComponent(mimeType)}` : "";
  return `${LOCAL_ASSET_PREFIX}${hash}${suffix}`;
}

export function localAssetIdFromUri(uri: string): string | null {
  if (!uri.startsWith(LOCAL_ASSET_PREFIX)) {
    return null;
  }
  const value = uri.slice(LOCAL_ASSET_PREFIX.length).split(/[?#]/, 1)[0];
  return value ? `local-${value}` : null;
}

export function localAssetMimeTypeFromUri(uri: string): string | null {
  if (!isLocalAssetUri(uri)) {
    return null;
  }
  const query = uri.split("?", 2)[1]?.split("#", 1)[0];
  return query ? new URLSearchParams(query).get("mime") : null;
}

export function isLocalAssetUri(value: string): boolean {
  return localAssetIdFromUri(value) !== null;
}

function publicAsset(asset: StoredImageAsset): LocalImageAsset {
  const {
    original: _original,
    derivatives: _derivatives,
    ...metadata
  } = asset;
  return metadata;
}

function cacheAsset(asset: StoredImageAsset): void {
  memoryAssets.set(asset.id, {
    value: asset,
    bytes: asset.storedBytes,
    pinned: false,
  });
}

async function persistLastAccess(asset: StoredImageAsset): Promise<void> {
  const database = await openDatabase();
  if (!database) {
    return;
  }
  try {
    const transaction = database.transaction(ASSET_ACCESS_STORE, "readwrite");
    const access: AssetAccessEntry = {
      id: asset.id,
      lastAccessedAt: asset.lastAccessedAt,
    };
    transaction.objectStore(ASSET_ACCESS_STORE).put(access);
    await transactionDone(transaction);
  } catch {
  }
}

function touchAsset(asset: StoredImageAsset): void {
  const now = Date.now();
  if (now - asset.lastAccessedAt < 60_000) {
    return;
  }
  asset.lastAccessedAt = now;
  void persistLastAccess(asset);
}

async function getStoredAsset(id: string): Promise<StoredImageAsset | null> {
  const memoryAsset = memoryAssets.get(id)?.value;
  if (memoryAsset) {
    touchAsset(memoryAsset);
    return memoryAsset;
  }

  const database = await openDatabase();
  if (!database) {
    return null;
  }

  try {
    const transaction = database.transaction(
      [ASSET_STORE, ASSET_ACCESS_STORE],
      "readonly",
    );
    const [asset, access] = await Promise.all([
      requestResult(
        transaction.objectStore(ASSET_STORE).get(id) as IDBRequest<
          StoredImageAsset | undefined
        >,
      ),
      requestResult(
        transaction.objectStore(ASSET_ACCESS_STORE).get(id) as IDBRequest<
          AssetAccessEntry | undefined
        >,
      ),
    ]);
    if (asset) {
      asset.storedBytes ??=
        asset.original.size +
        asset.derivatives.reduce((bytes, item) => bytes + item.blob.size, 0);
      asset.lastAccessedAt = Math.max(
        asset.lastAccessedAt ?? asset.createdAt,
        access?.lastAccessedAt ?? 0,
      );
      cacheAsset(asset);
      touchAsset(asset);
      return asset;
    }
  } catch {
  }
  return null;
}

async function persistAsset(asset: StoredImageAsset): Promise<void> {
  cacheAsset(asset);
  const database = await openDatabase();
  if (!database) {
    return;
  }

  try {
    const transaction = database.transaction(
      [ASSET_STORE, ASSET_ACCESS_STORE],
      "readwrite",
    );
    transaction.objectStore(ASSET_STORE).put(asset);
    const access: AssetAccessEntry = {
      id: asset.id,
      lastAccessedAt: asset.lastAccessedAt,
    };
    transaction.objectStore(ASSET_ACCESS_STORE).put(access);
    await transactionDone(transaction);
    await pruneLocalAssetRegistry(asset.id);
  } catch {
  }
}

export async function sha256Blob(blob: Blob): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Este navegador não oferece hash SHA-256 para os assets.");
  }
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    await blob.arrayBuffer(),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function registerLocalImageAsset(
  blob: Blob,
  options: PrepareImageOptions = {},
): Promise<LocalImageAsset> {
  const hash = await sha256Blob(blob);
  const id = `local-${hash}`;
  const existing = await getStoredAsset(id);
  if (existing) {
    return publicAsset(existing);
  }

  const pending = pendingRegistrations.get(id);
  if (pending) {
    return pending;
  }

  const registration = (async () => {
    const prepared = await prepareImageBlob(blob, options);
    const now = Date.now();
    const storedBytes =
      blob.size +
      prepared.derivatives.reduce(
        (bytes, derivative) => bytes + derivative.blob.size,
        0,
      );
    const asset: StoredImageAsset = {
      id,
      uri: createLocalAssetUri(hash, blob.type),
      hash,
      mimeType: blob.type,
      originalBytes: blob.size,
      storedBytes,
      metadata: prepared.metadata,
      derivativeEdges: prepared.derivatives.map(
        (derivative) => derivative.maxEdge,
      ),
      createdAt: now,
      lastAccessedAt: now,
      original: blob,
      derivatives: prepared.derivatives,
    };
    await persistAsset(asset);
    return publicAsset(asset);
  })();

  pendingRegistrations.set(id, registration);
  try {
    return await registration;
  } finally {
    pendingRegistrations.delete(id);
  }
}

export async function getLocalImageAsset(
  idOrUri: string,
): Promise<LocalImageAsset | null> {
  const id = localAssetIdFromUri(idOrUri) ?? idOrUri;
  const asset = await getStoredAsset(id);
  return asset ? publicAsset(asset) : null;
}

export async function getLocalImageAssetBlob(
  idOrUri: string,
  desiredMaxEdge = DEFAULT_RENDER_MAX_EDGE,
): Promise<Blob | null> {
  const id = localAssetIdFromUri(idOrUri) ?? idOrUri;
  const asset = await getStoredAsset(id);
  if (!asset) {
    return null;
  }

  return selectImageBlob(
    {
      original: asset.original,
      metadata: asset.metadata,
      derivatives: asset.derivatives,
    },
    desiredMaxEdge,
  );
}

export async function getLocalImageAssetOriginalBlob(
  idOrUri: string,
): Promise<Blob | null> {
  const id = localAssetIdFromUri(idOrUri) ?? idOrUri;
  return (await getStoredAsset(id))?.original ?? null;
}

async function putHashEntry(
  storeName: typeof SOURCE_HASH_STORE | typeof REMOTE_HASH_STORE,
  entry: SourceHashEntry | RemoteHashEntry,
): Promise<void> {
  const database = await openDatabase();
  if (!database) {
    return;
  }
  try {
    const transaction = database.transaction(storeName, "readwrite");
    transaction.objectStore(storeName).put(entry);
    await transactionDone(transaction);
  } catch {
  }
}

async function getHashEntry<T extends SourceHashEntry | RemoteHashEntry>(
  storeName: typeof SOURCE_HASH_STORE | typeof REMOTE_HASH_STORE,
  hash: string,
): Promise<T | null> {
  const database = await openDatabase();
  if (!database) {
    return null;
  }
  try {
    const transaction = database.transaction(storeName, "readonly");
    return (
      (await requestResult(
        transaction.objectStore(storeName).get(hash) as IDBRequest<
          T | undefined
        >,
      )) ?? null
    );
  } catch {
    return null;
  }
}

async function forgetSourceHashesForAssets(assetIds: Set<string>): Promise<void> {
  if (assetIds.size === 0) {
    return;
  }
  for (const [hash, assetId] of memorySourceHashes) {
    if (assetIds.has(assetId)) {
      memorySourceHashes.delete(hash);
    }
  }

  const database = await openDatabase();
  if (!database) {
    return;
  }
  try {
    const transaction = database.transaction(SOURCE_HASH_STORE, "readwrite");
    const store = transaction.objectStore(SOURCE_HASH_STORE);
    const entries = await requestResult(
      store.getAll() as IDBRequest<SourceHashEntry[]>,
    );
    for (const entry of entries) {
      if (assetIds.has(entry.assetId)) {
        store.delete(entry.hash);
      }
    }
    await transactionDone(transaction);
  } catch {
  }
}

export async function rememberLocalImageSource(
  sourceBlob: Blob,
  assetIdOrUri: string,
): Promise<string> {
  const hash = await sha256Blob(sourceBlob);
  const assetId = localAssetIdFromUri(assetIdOrUri) ?? assetIdOrUri;
  memorySourceHashes.set(hash, assetId);
  await putHashEntry(SOURCE_HASH_STORE, {
    hash,
    assetId,
    updatedAt: Date.now(),
  });
  return hash;
}

export async function findLocalImageAssetIdForSource(
  sourceBlob: Blob,
): Promise<string | null> {
  const hash = await sha256Blob(sourceBlob);
  const memoryAssetId = memorySourceHashes.get(hash);
  if (memoryAssetId) {
    return memoryAssetId;
  }
  const entry = await getHashEntry<SourceHashEntry>(SOURCE_HASH_STORE, hash);
  if (entry?.assetId) {
    memorySourceHashes.set(hash, entry.assetId);
    return entry.assetId;
  }
  return null;
}

export async function resolveRegisteredOriginalBlob(
  sourceBlob: Blob,
): Promise<{ blob: Blob; asset: LocalImageAsset } | null> {
  const assetId = await findLocalImageAssetIdForSource(sourceBlob);
  if (!assetId) {
    return null;
  }
  const stored = await getStoredAsset(assetId);
  return stored
    ? { blob: stored.original, asset: publicAsset(stored) }
    : null;
}

export async function rememberRemoteAssetId(
  hash: string,
  assetId: string,
): Promise<void> {
  memoryRemoteHashes.set(hash, assetId);
  await putHashEntry(REMOTE_HASH_STORE, {
    hash,
    assetId,
    updatedAt: Date.now(),
  });
}

export async function findRemoteAssetId(hash: string): Promise<string | null> {
  const memoryAssetId = memoryRemoteHashes.get(hash);
  if (memoryAssetId) {
    return memoryAssetId;
  }
  const entry = await getHashEntry<RemoteHashEntry>(REMOTE_HASH_STORE, hash);
  if (entry?.assetId) {
    memoryRemoteHashes.set(hash, entry.assetId);
    return entry.assetId;
  }
  return null;
}

export async function clearRemoteAssetIdMap(): Promise<void> {
  memoryRemoteHashes.clear();

  const database = await openDatabase();
  if (!database) {
    return;
  }
  try {
    const transaction = database.transaction(REMOTE_HASH_STORE, "readwrite");
    transaction.objectStore(REMOTE_HASH_STORE).clear();
    await transactionDone(transaction);
  } catch {
    return;
  }
}

async function findHashForRemoteAssetId(
  remoteAssetId: string,
): Promise<string | null> {
  for (const [hash, assetId] of memoryRemoteHashes) {
    if (assetId === remoteAssetId) {
      return hash;
    }
  }

  const database = await openDatabase();
  if (!database) {
    return null;
  }
  try {
    const transaction = database.transaction(REMOTE_HASH_STORE, "readonly");
    const entry = await requestResult(
      transaction
        .objectStore(REMOTE_HASH_STORE)
        .index("assetId")
        .get(remoteAssetId) as IDBRequest<RemoteHashEntry | undefined>,
    );
    if (entry) {
      memoryRemoteHashes.set(entry.hash, entry.assetId);
      return entry.hash;
    }
  } catch {
  }
  return null;
}

export async function getLocalImageAssetBlobForRemoteId(
  remoteAssetId: string,
  desiredMaxEdge = DEFAULT_RENDER_MAX_EDGE,
): Promise<Blob | null> {
  const hash = await findHashForRemoteAssetId(remoteAssetId);
  return hash
    ? getLocalImageAssetBlob(`local-${hash}`, desiredMaxEdge)
    : null;
}

export async function forgetRemoteAssetId(
  remoteAssetId: string,
): Promise<void> {
  const hashes = new Set<string>();
  for (const [hash, assetId] of memoryRemoteHashes) {
    if (assetId === remoteAssetId) {
      hashes.add(hash);
      memoryRemoteHashes.delete(hash);
    }
  }

  const database = await openDatabase();
  if (!database) {
    return;
  }
  try {
    const transaction = database.transaction(REMOTE_HASH_STORE, "readwrite");
    const store = transaction.objectStore(REMOTE_HASH_STORE);
    const entries = await requestResult(
      store.index("assetId").getAll(remoteAssetId) as IDBRequest<
        RemoteHashEntry[]
      >,
    );
    for (const entry of entries) {
      hashes.add(entry.hash);
    }
    for (const hash of hashes) {
      store.delete(hash);
    }
    await transactionDone(transaction);
  } catch {
  }
}

export async function pruneLocalAssetRegistry(
  protectedAssetId?: string,
): Promise<void> {
  const database = await openDatabase();
  if (!database) {
    return;
  }
  try {
    const read = database.transaction(
      [ASSET_STORE, ASSET_ACCESS_STORE],
      "readonly",
    );
    const [assets, accessEntries] = await Promise.all([
      requestResult(
        read.objectStore(ASSET_STORE).getAll() as IDBRequest<
          StoredImageAsset[]
        >,
      ),
      requestResult(
        read.objectStore(ASSET_ACCESS_STORE).getAll() as IDBRequest<
          AssetAccessEntry[]
        >,
      ),
    ]);
    const accessById = new Map(
      accessEntries.map((entry) => [entry.id, entry.lastAccessedAt]),
    );
    let totalBytes = assets.reduce(
      (total, asset) =>
        total +
        (asset.storedBytes ??
          asset.original.size +
            asset.derivatives.reduce(
              (bytes, derivative) => bytes + derivative.blob.size,
              0,
            )),
      0,
    );
    if (totalBytes <= LOCAL_ASSET_STORAGE_BUDGET_BYTES) {
      return;
    }

    const victims = assets
      .filter((asset) => asset.id !== protectedAssetId)
      .sort(
        (left, right) =>
          (accessById.get(left.id) ?? left.lastAccessedAt ?? left.createdAt) -
          (accessById.get(right.id) ??
            right.lastAccessedAt ??
            right.createdAt),
      );
    const ids: string[] = [];
    for (const asset of victims) {
      if (totalBytes <= LOCAL_ASSET_STORAGE_BUDGET_BYTES) {
        break;
      }
      ids.push(asset.id);
      totalBytes -=
        asset.storedBytes ??
        asset.original.size +
          asset.derivatives.reduce(
            (bytes, derivative) => bytes + derivative.blob.size,
            0,
          );
    }
    if (ids.length === 0) {
      return;
    }
    const write = database.transaction(
      [ASSET_STORE, ASSET_ACCESS_STORE],
      "readwrite",
    );
    for (const id of ids) {
      write.objectStore(ASSET_STORE).delete(id);
      write.objectStore(ASSET_ACCESS_STORE).delete(id);
      memoryAssets.delete(id);
    }
    await transactionDone(write);
    await forgetSourceHashesForAssets(new Set(ids));
  } catch {
  }
}

export function getLocalAssetMemoryStats(): {
  entries: number;
  bytes: number;
  budgetBytes: number;
} {
  return {
    entries: memoryAssets.size,
    bytes: memoryAssets.bytes,
    budgetBytes: memoryAssets.maxBytes,
  };
}

export function clearLocalAssetMemoryCache(): void {
  memoryAssets.clear();
  memorySourceHashes.clear();
  memoryRemoteHashes.clear();
}
