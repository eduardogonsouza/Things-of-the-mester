import {
  normalizeTabletopDocument,
  type TabletopDocument,
  type TabletopScene,
} from "../model";
import {
  assembleStoredDocument,
  createStoredDocumentHeader,
  type StoredDocumentHeader,
  type StoredDocumentLibraries,
} from "../storage";
import {
  openDatabase,
  REMOTE_TABLETOP_LIBRARY_STORE,
  REMOTE_TABLETOP_META_STORE,
  REMOTE_TABLETOP_SCENE_STORE,
  REMOTE_TABLETOP_STORE,
  requestResult,
  transactionCompletion,
} from "./database";
import {
  emptyTabletopChangeSet,
  mergeTabletopChangeSets,
  type TabletopChangeSet,
} from "./persistenceChange";

export interface RemoteTabletopCache {
  id: string;
  document: TabletopDocument;
  baseRevision: number;
  dirty: boolean;
  updatedAt: string;
  syncing: boolean;
  attempts: number;
  lastAttemptAt: string | null;
  errorMessage: string | null;
  pendingChanges: TabletopChangeSet | null;
  localGeneration: number;
  librarySignature?: string | null;
}

interface RemoteTabletopMetadata
  extends Omit<RemoteTabletopCache, "document"> {
  documentHeader: StoredDocumentHeader;
}

interface RemoteSceneRow {
  key: string;
  tabletopId: string;
  sceneId: string;
  scene: TabletopScene;
}

interface RemoteLibraryRow extends StoredDocumentLibraries {
  id: string;
}

type SyncMetadataFields =
  | "syncing"
  | "attempts"
  | "lastAttemptAt"
  | "errorMessage"
  | "librarySignature"
  | "pendingChanges"
  | "localGeneration";

function withSyncDefaults(
  row: Omit<RemoteTabletopCache, SyncMetadataFields> &
    Partial<Pick<RemoteTabletopCache, SyncMetadataFields>>,
): RemoteTabletopCache {
  return {
    syncing: false,
    attempts: 0,
    lastAttemptAt: null,
    errorMessage: null,
    librarySignature: null,
    pendingChanges: null,
    localGeneration: 0,
    ...row,
  };
}

function remoteSceneKey(tabletopId: string, sceneId: string): string {
  return `${tabletopId}:${sceneId}`;
}

function metadataFromCache(
  entry: RemoteTabletopCache,
): RemoteTabletopMetadata {
  const { document, ...metadata } = entry;
  return {
    ...metadata,
    documentHeader: createStoredDocumentHeader(document),
  };
}

async function readSplitRemoteCache(
  id: string,
): Promise<RemoteTabletopCache | null> {
  const database = await openDatabase();
  const metadataTransaction = database.transaction(
    [REMOTE_TABLETOP_META_STORE, REMOTE_TABLETOP_LIBRARY_STORE],
    "readonly",
  );
  const [metadata, libraries] = await Promise.all([
    requestResult<RemoteTabletopMetadata | undefined>(
      metadataTransaction.objectStore(REMOTE_TABLETOP_META_STORE).get(id),
    ),
    requestResult<RemoteLibraryRow | undefined>(
      metadataTransaction.objectStore(REMOTE_TABLETOP_LIBRARY_STORE).get(id),
    ),
  ]);
  if (!metadata || !libraries) return null;

  const sceneTransaction = database.transaction(
    REMOTE_TABLETOP_SCENE_STORE,
    "readonly",
  );
  const sceneStore = sceneTransaction.objectStore(REMOTE_TABLETOP_SCENE_STORE);
  const scenes = await Promise.all(
    metadata.documentHeader.sceneIds.map((sceneId) =>
      requestResult<RemoteSceneRow | undefined>(
        sceneStore.get(remoteSceneKey(id, sceneId)),
      ),
    ),
  );
  if (scenes.some((row) => !row)) return null;

  const document = assembleStoredDocument(
    metadata.documentHeader,
    libraries,
    scenes.map((row) => row!.scene),
  );
  if (!document) return null;

  const { documentHeader: _header, ...cacheMetadata } = metadata;
  return withSyncDefaults({ ...cacheMetadata, document });
}

async function readLegacyRemoteCache(
  id: string,
): Promise<RemoteTabletopCache | null> {
  const database = await openDatabase();
  const transaction = database.transaction(REMOTE_TABLETOP_STORE, "readonly");
  const row = await requestResult<RemoteTabletopCache | undefined>(
    transaction.objectStore(REMOTE_TABLETOP_STORE).get(id),
  );
  if (!row) return null;
  return withSyncDefaults({
    ...row,
    document: normalizeTabletopDocument(row.document),
  });
}

export async function readRemoteCache(
  id: string,
): Promise<RemoteTabletopCache | null> {
  const split = await readSplitRemoteCache(id);
  if (split) return split;

  const legacy = await readLegacyRemoteCache(id);
  if (!legacy) return null;
  await writeRemoteCache(legacy, "checkpoint");
  return legacy;
}

function updateSplitRemoteMetadata(
  id: string,
  updater: (metadata: RemoteTabletopMetadata) => RemoteTabletopMetadata,
): Promise<RemoteTabletopMetadata | null> {
  return openDatabase().then(
    (database) =>
      new Promise<RemoteTabletopMetadata | null>((resolve, reject) => {
        const transaction = database.transaction(
          REMOTE_TABLETOP_META_STORE,
          "readwrite",
        );
        const store = transaction.objectStore(REMOTE_TABLETOP_META_STORE);
        const request = store.get(id);
        let updated: RemoteTabletopMetadata | null = null;

        request.onsuccess = () => {
          const existing = request.result as
            | RemoteTabletopMetadata
            | undefined;
          if (!existing) return;
          updated = updater(existing);
          store.put(updated);
        };
        request.onerror = () =>
          reject(request.error ?? new Error("IndexedDB request failed."));
        transaction.oncomplete = () => resolve(updated);
        transaction.onabort = () =>
          reject(
            transaction.error ?? new Error("IndexedDB transaction aborted."),
          );
        transaction.onerror = () =>
          reject(
            transaction.error ?? new Error("IndexedDB transaction failed."),
          );
      }),
  );
}

export async function markRemoteSyncing(id: string): Promise<void> {
  await updateSplitRemoteMetadata(id, (metadata) => ({
    ...metadata,
    syncing: true,
  }));
}

export async function finishRemoteSync(
  id: string,
  expectedGeneration: number,
  baseRevision: number,
  librarySignature: string | null,
): Promise<"synced" | "dirty" | null> {
  let status: "synced" | "dirty" | null = null;
  await updateSplitRemoteMetadata(id, (metadata) => {
    const stillCurrent = metadata.localGeneration === expectedGeneration;
    status = stillCurrent ? "synced" : "dirty";
    return {
      ...metadata,
      baseRevision,
      dirty: !stillCurrent,
      syncing: false,
      attempts: 0,
      lastAttemptAt: new Date().toISOString(),
      errorMessage: null,
      pendingChanges: stillCurrent ? null : metadata.pendingChanges,
      librarySignature,
    };
  });
  return status;
}

export async function failRemoteSync(
  id: string,
  errorMessage: string,
): Promise<void> {
  await updateSplitRemoteMetadata(id, (metadata) => ({
    ...metadata,
    syncing: false,
    attempts: metadata.attempts + 1,
    lastAttemptAt: new Date().toISOString(),
    errorMessage,
  }));
}

export async function writeRemoteCache(
  entry: RemoteTabletopCache,
  changes?: TabletopChangeSet | "checkpoint",
): Promise<void> {
  const database = await openDatabase();
  const lookupTransaction = database.transaction(
    REMOTE_TABLETOP_META_STORE,
    "readonly",
  );
  const existingMetadata = await requestResult<
    RemoteTabletopMetadata | undefined
  >(lookupTransaction.objectStore(REMOTE_TABLETOP_META_STORE).get(entry.id));
  const checkpoint = changes === "checkpoint" || !existingMetadata;
  const effectiveChanges =
    changes && changes !== "checkpoint" ? changes : emptyTabletopChangeSet();
  const changedSceneIds = checkpoint
    ? new Set(entry.document.scenes.map((scene) => scene.id))
    : new Set(effectiveChanges.changedSceneIds);
  const removedSceneIds = checkpoint
    ? new Set(
        (existingMetadata?.documentHeader.sceneIds ?? []).filter(
          (sceneId) =>
            !entry.document.scenes.some((scene) => scene.id === sceneId),
        ),
      )
    : new Set(effectiveChanges.removedSceneIds);

  const transaction = database.transaction(
    [
      REMOTE_TABLETOP_STORE,
      REMOTE_TABLETOP_META_STORE,
      REMOTE_TABLETOP_LIBRARY_STORE,
      REMOTE_TABLETOP_SCENE_STORE,
    ],
    "readwrite",
  );
  transaction
    .objectStore(REMOTE_TABLETOP_META_STORE)
    .put(metadataFromCache(entry));

  if (checkpoint || effectiveChanges.librariesChanged) {
    transaction.objectStore(REMOTE_TABLETOP_LIBRARY_STORE).put({
      id: entry.id,
      tokenLibrary: entry.document.tokenLibrary,
      objectLibrary: entry.document.objectLibrary,
      audioLibrary: entry.document.audioLibrary,
    } satisfies RemoteLibraryRow);
  }

  const sceneStore = transaction.objectStore(REMOTE_TABLETOP_SCENE_STORE);
  for (const sceneId of changedSceneIds) {
    const scene = entry.document.scenes.find(
      (candidate) => candidate.id === sceneId,
    );
    if (scene) {
      sceneStore.put({
        key: remoteSceneKey(entry.id, scene.id),
        tabletopId: entry.id,
        sceneId: scene.id,
        scene,
      } satisfies RemoteSceneRow);
    }
  }
  for (const sceneId of removedSceneIds) {
    sceneStore.delete(remoteSceneKey(entry.id, sceneId));
  }

  transaction.objectStore(REMOTE_TABLETOP_STORE).delete(entry.id);
  await transactionCompletion(transaction);
}

export async function cacheServerDocument(
  id: string,
  document: TabletopDocument,
  revision: number,
): Promise<RemoteTabletopCache> {
  const entry: RemoteTabletopCache = {
    id,
    document,
    baseRevision: revision,
    dirty: false,
    updatedAt: new Date().toISOString(),
    syncing: false,
    attempts: 0,
    lastAttemptAt: null,
    errorMessage: null,
    pendingChanges: null,
    localGeneration: 0,
  };

  await writeRemoteCache(entry, "checkpoint");
  clearEmergencyDocument(id);
  return entry;
}

export async function cacheLocalEdit(
  id: string,
  document: TabletopDocument,
  changes?: TabletopChangeSet,
): Promise<void> {
  const database = await openDatabase();
  const metadataTransaction = database.transaction(
    REMOTE_TABLETOP_META_STORE,
    "readonly",
  );
  let existingMetadata = await requestResult<
    RemoteTabletopMetadata | undefined
  >(metadataTransaction.objectStore(REMOTE_TABLETOP_META_STORE).get(id));
  if (!existingMetadata) {
    const legacy = await readLegacyRemoteCache(id);
    if (legacy) {
      await writeRemoteCache(legacy, "checkpoint");
      existingMetadata = metadataFromCache(legacy);
    }
  }
  const effectiveChanges =
    changes ??
    ({
      changedSceneIds: document.scenes.map((scene) => scene.id),
      removedSceneIds: [],
      librariesChanged: true,
    } satisfies TabletopChangeSet);

  await writeRemoteCache(
    {
      id,
      document,
      baseRevision: existingMetadata?.baseRevision ?? 0,
      dirty: true,
      updatedAt: new Date().toISOString(),
      syncing: existingMetadata?.syncing ?? false,
      attempts: 0,
      lastAttemptAt: existingMetadata?.lastAttemptAt ?? null,
      errorMessage: null,
      pendingChanges: mergeTabletopChangeSets(
        existingMetadata?.pendingChanges ?? null,
        effectiveChanges,
      ),
      localGeneration: (existingMetadata?.localGeneration ?? 0) + 1,
      librarySignature: existingMetadata?.librarySignature ?? null,
    },
    effectiveChanges,
  );
}

export async function listDirtyTabletopIds(): Promise<string[]> {
  const database = await openDatabase();
  const metadataTransaction = database.transaction(
    REMOTE_TABLETOP_META_STORE,
    "readonly",
  );
  const metadataRows = await requestResult<RemoteTabletopMetadata[]>(
    metadataTransaction.objectStore(REMOTE_TABLETOP_META_STORE).getAll(),
  );

  const legacyTransaction = database.transaction(
    REMOTE_TABLETOP_STORE,
    "readonly",
  );
  const legacyRows = await requestResult<RemoteTabletopCache[]>(
    legacyTransaction.objectStore(REMOTE_TABLETOP_STORE).getAll(),
  );

  return [
    ...new Set([
      ...metadataRows.filter((row) => row.dirty).map((row) => row.id),
      ...legacyRows.filter((row) => row.dirty).map((row) => row.id),
    ]),
  ];
}

export async function dropRemoteCache(id: string): Promise<void> {
  const database = await openDatabase();
  const readTransaction = database.transaction(
    REMOTE_TABLETOP_SCENE_STORE,
    "readonly",
  );
  const sceneKeys = await requestResult<IDBValidKey[]>(
    readTransaction
      .objectStore(REMOTE_TABLETOP_SCENE_STORE)
      .index("tabletopId")
      .getAllKeys(id),
  );

  const transaction = database.transaction(
    [
      REMOTE_TABLETOP_STORE,
      REMOTE_TABLETOP_META_STORE,
      REMOTE_TABLETOP_LIBRARY_STORE,
      REMOTE_TABLETOP_SCENE_STORE,
    ],
    "readwrite",
  );
  transaction.objectStore(REMOTE_TABLETOP_STORE).delete(id);
  transaction.objectStore(REMOTE_TABLETOP_META_STORE).delete(id);
  transaction.objectStore(REMOTE_TABLETOP_LIBRARY_STORE).delete(id);
  const sceneStore = transaction.objectStore(REMOTE_TABLETOP_SCENE_STORE);
  for (const key of sceneKeys) sceneStore.delete(key);
  await transactionCompletion(transaction);
  clearEmergencyDocument(id);
}

export async function clearRemoteTabletopCaches(): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(
    [
      REMOTE_TABLETOP_STORE,
      REMOTE_TABLETOP_META_STORE,
      REMOTE_TABLETOP_LIBRARY_STORE,
      REMOTE_TABLETOP_SCENE_STORE,
    ],
    "readwrite",
  );
  transaction.objectStore(REMOTE_TABLETOP_STORE).clear();
  transaction.objectStore(REMOTE_TABLETOP_META_STORE).clear();
  transaction.objectStore(REMOTE_TABLETOP_LIBRARY_STORE).clear();
  transaction.objectStore(REMOTE_TABLETOP_SCENE_STORE).clear();
  await transactionCompletion(transaction);
  clearAllEmergencyDocuments();
}

const EMERGENCY_KEY_PREFIX = "mester-tabletop-remote-emergency:";

function emergencyKey(id: string): string {
  return `${EMERGENCY_KEY_PREFIX}${id}`;
}

function clearAllEmergencyDocuments(): void {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(EMERGENCY_KEY_PREFIX))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    return;
  }
}

export function flushRemoteCacheSync(
  id: string,
  document: TabletopDocument,
): void {
  try {
    localStorage.setItem(
      emergencyKey(id),
      JSON.stringify({ document, updatedAt: document.updatedAt }),
    );
  } catch {
  }
}

function clearEmergencyDocument(id: string): void {
  try {
    localStorage.removeItem(emergencyKey(id));
  } catch {
  }
}

export async function readRemoteCacheWithEmergencyFallback(
  id: string,
): Promise<RemoteTabletopCache | null> {
  const cached = await readRemoteCache(id);

  let emergency: TabletopDocument | null = null;
  try {
    const raw = localStorage.getItem(emergencyKey(id));
    if (raw) {
      const parsed = JSON.parse(raw) as { document: unknown };
      emergency = normalizeTabletopDocument(parsed.document);
    }
  } catch {
    emergency = null;
  }

  if (
    emergency &&
    (!cached ||
      Date.parse(emergency.updatedAt) > Date.parse(cached.document.updatedAt))
  ) {
    return {
      id,
      document: emergency,
      baseRevision: cached?.baseRevision ?? 0,
      dirty: true,
      updatedAt: emergency.updatedAt,
      syncing: false,
      attempts: 0,
      lastAttemptAt: cached?.lastAttemptAt ?? null,
      errorMessage: null,
      librarySignature: cached?.librarySignature ?? null,
      pendingChanges: cached?.pendingChanges ?? null,
      localGeneration: (cached?.localGeneration ?? 0) + 1,
    };
  }

  return cached;
}
