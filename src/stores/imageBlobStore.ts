import { ByteLruCache } from "@/helpers/assets/byteLruCache";
import { IMAGE_PAYLOAD_BUDGET_BYTES } from "@/helpers/assets/memoryBudget";
import {
  IMAGE_BLOB_STORE,
  openDatabase,
  requestResult,
  transactionCompletion,
} from "@/stores/database";

const STORED_IMAGE_PREFIX = "stored-image://";
const MIN_EXTERNALIZED_LENGTH = 2_048;
const PRUNE_GRACE_MS = 60_000;

export interface StoredImageBlob {
  key: string;
  scope: string;
  id: string;
  data: string;
  createdAt: number;
}

export interface DehydratedValue<T> {
  value: T;
  blobs: StoredImageBlob[];
}

const payloadCache = new ByteLruCache<{ id: string; data: string }>(
  IMAGE_PAYLOAD_BUDGET_BYTES,
);
const idByContent = new Map<string, string>();
const persistedKeys = new Set<string>();
const prunedScopes = new Set<string>();

function blobKey(scope: string, id: string): string {
  return `${scope}:${id}`;
}

function placeholderId(value: string): string | null {
  return value.startsWith(STORED_IMAGE_PREFIX)
    ? value.slice(STORED_IMAGE_PREFIX.length)
    : null;
}

function forgetContent(evicted: { id: string; data: string }): void {
  idByContent.delete(evicted.data);
}

function rememberContent(id: string, data: string): void {
  idByContent.set(data, id);
  payloadCache.set(id, {
    value: { id, data },
    bytes: data.length,
    pinned: false,
    dispose: forgetContent,
  });
}

function readContent(id: string): string | undefined {
  return payloadCache.get(id)?.value.data;
}

function touchContent(id: string): void {
  payloadCache.get(id);
}

function externalizedId(data: string): string {
  const known = idByContent.get(data);
  if (known) {
    touchContent(known);
    return known;
  }

  const id = crypto.randomUUID();
  rememberContent(id, data);
  return id;
}

function shouldExternalize(value: string): boolean {
  return (
    value.length >= MIN_EXTERNALIZED_LENGTH &&
    placeholderId(value) === null
  );
}

function mapImageFields(value: unknown, mapper: (image: string) => string): unknown {
  if (Array.isArray(value)) {
    return value.map((entry) => mapImageFields(entry, mapper));
  }

  if (value !== null && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (key === "imageDataUrl" && typeof entry === "string") {
        result[key] = mapper(entry);
      } else if (
        key === "variants" &&
        Array.isArray(entry) &&
        entry.every((item) => typeof item === "string")
      ) {
        result[key] = (entry as string[]).map(mapper);
      } else {
        result[key] = mapImageFields(entry, mapper);
      }
    }
    return result;
  }

  return value;
}

export function dehydrateImages<T>(
  scope: string,
  value: T,
  { onlyPersisted = false }: { onlyPersisted?: boolean } = {},
): DehydratedValue<T> {
  const blobs = new Map<string, StoredImageBlob>();
  const createdAt = Date.now();

  const dehydrated = mapImageFields(value, (image) => {
    if (!shouldExternalize(image)) {
      return image;
    }
    const id = externalizedId(image);
    const key = blobKey(scope, id);
    const stored = persistedKeys.has(key);
    if (onlyPersisted && !stored) {
      return image;
    }
    if (!stored && !blobs.has(id)) {
      blobs.set(id, { key, scope, id, data: image, createdAt });
    }
    return `${STORED_IMAGE_PREFIX}${id}`;
  }) as T;

  return { value: dehydrated, blobs: [...blobs.values()] };
}

export function collectPlaceholderIds(value: unknown, into: Set<string>): void {
  mapImageFields(value, (image) => {
    const id = placeholderId(image);
    if (id !== null) into.add(id);
    return image;
  });
}

export async function loadImageBlobs(
  scope: string,
  ids: Iterable<string>,
): Promise<void> {
  const missing = [...new Set(ids)].filter((id) => !payloadCache.has(id));
  if (missing.length === 0) {
    return;
  }

  const database = await openDatabase();
  const transaction = database.transaction(IMAGE_BLOB_STORE, "readonly");
  const store = transaction.objectStore(IMAGE_BLOB_STORE);
  const rows = await Promise.all(
    missing.map((id) =>
      requestResult<StoredImageBlob | undefined>(store.get(blobKey(scope, id))),
    ),
  );

  for (const row of rows) {
    if (!row) continue;
    rememberContent(row.id, row.data);
    persistedKeys.add(row.key);
  }
}

export async function readStoredImagePayloads(
  scope: string,
  ids: Iterable<string>,
): Promise<Map<string, string>> {
  const wanted = [...new Set(ids)];
  if (wanted.length === 0) return new Map();

  await loadImageBlobs(scope, wanted);

  const payloads = new Map<string, string>();
  for (const id of wanted) {
    const data = readContent(id);
    if (data !== undefined) payloads.set(id, data);
  }
  return payloads;
}

export function adoptImagePayloads(payloads: Map<string, string>): void {
  for (const [id, data] of payloads) rememberContent(id, data);
}

export function hydrateImages<T>(value: T): T {
  return mapImageFields(value, (image) => {
    const id = placeholderId(image);
    if (id === null) return image;
    return readContent(id) ?? image;
  }) as T;
}

export async function hydrateStoredImages<T>(
  scope: string,
  value: T,
): Promise<T> {
  const ids = new Set<string>();
  collectPlaceholderIds(value, ids);
  if (ids.size === 0) {
    return value;
  }

  await loadImageBlobs(scope, ids);
  return hydrateImages(value);
}

export function putImageBlobs(
  transaction: IDBTransaction,
  blobs: readonly StoredImageBlob[],
): void {
  if (blobs.length === 0) {
    return;
  }
  const store = transaction.objectStore(IMAGE_BLOB_STORE);
  for (const blob of blobs) {
    store.put(blob);
  }
  transaction.addEventListener("complete", () => {
    for (const blob of blobs) persistedKeys.add(blob.key);
  });
}

export async function dropImageBlobScope(scope: string): Promise<void> {
  const database = await openDatabase();
  const readTransaction = database.transaction(IMAGE_BLOB_STORE, "readonly");
  const keys = await requestResult<IDBValidKey[]>(
    readTransaction
      .objectStore(IMAGE_BLOB_STORE)
      .index("scope")
      .getAllKeys(scope),
  );

  const transaction = database.transaction(IMAGE_BLOB_STORE, "readwrite");
  const store = transaction.objectStore(IMAGE_BLOB_STORE);
  for (const key of keys) {
    store.delete(key);
    persistedKeys.delete(String(key));
  }
  await transactionCompletion(transaction);
  prunedScopes.delete(scope);
}

export async function dropImageBlobScopesExcept(
  keep: ReadonlySet<string>,
): Promise<void> {
  const database = await openDatabase();
  const readTransaction = database.transaction(IMAGE_BLOB_STORE, "readonly");
  const rows = await requestResult<StoredImageBlob[]>(
    readTransaction.objectStore(IMAGE_BLOB_STORE).getAll(),
  );
  const doomed = rows.filter((row) => !keep.has(row.scope));
  if (doomed.length === 0) {
    return;
  }

  const transaction = database.transaction(IMAGE_BLOB_STORE, "readwrite");
  const store = transaction.objectStore(IMAGE_BLOB_STORE);
  for (const row of doomed) {
    store.delete(row.key);
    persistedKeys.delete(row.key);
    prunedScopes.delete(row.scope);
  }
  await transactionCompletion(transaction);
}

export async function clearImageBlobs(): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(IMAGE_BLOB_STORE, "readwrite");
  transaction.objectStore(IMAGE_BLOB_STORE).clear();
  await transactionCompletion(transaction);
  payloadCache.clear();
  persistedKeys.clear();
  prunedScopes.clear();
}

export async function pruneImageBlobScopeOnce(
  scope: string,
  referencedIds: ReadonlySet<string>,
): Promise<void> {
  if (prunedScopes.has(scope)) {
    return;
  }
  prunedScopes.add(scope);

  const database = await openDatabase();
  const readTransaction = database.transaction(IMAGE_BLOB_STORE, "readonly");
  const rows = await requestResult<StoredImageBlob[]>(
    readTransaction.objectStore(IMAGE_BLOB_STORE).index("scope").getAll(scope),
  );

  const cutoff = Date.now() - PRUNE_GRACE_MS;
  const orphans = rows.filter(
    (row) => !referencedIds.has(row.id) && row.createdAt < cutoff,
  );
  if (orphans.length === 0) {
    return;
  }

  const transaction = database.transaction(IMAGE_BLOB_STORE, "readwrite");
  const store = transaction.objectStore(IMAGE_BLOB_STORE);
  for (const orphan of orphans) {
    store.delete(orphan.key);
    persistedKeys.delete(orphan.key);
    payloadCache.delete(orphan.id);
  }
  await transactionCompletion(transaction);
}
