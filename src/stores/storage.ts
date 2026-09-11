import {
  normalizeImportedDocument,
  type AudioLibraryItem,
  type InitiativeState,
  type ObjectLibraryItem,
  type TabletopDocument,
  type TabletopScene,
  type TokenLibraryItem,
} from "@/helpers/model";
import {
  IMAGE_BLOB_STORE,
  LOCAL_ACTIVE_KEY,
  LOCAL_DOCUMENT_META_STORE,
  LOCAL_DOCUMENT_STORE,
  LOCAL_LIBRARY_STORE,
  LOCAL_SCENE_STORE,
  openDatabase,
  requestResult,
  transactionCompletion,
} from "@/stores/database";
import {
  collectPlaceholderIds,
  dehydrateImages,
  dropImageBlobScope,
  hydrateImages,
  hydrateStoredImages,
  loadImageBlobs,
  pruneImageBlobScopeOnce,
  putImageBlobs,
  type StoredImageBlob,
} from "@/stores/imageBlobStore";
import type { TabletopChangeSet } from "@/stores/persistenceChange";

const LOCAL_STORAGE_KEY = "things-of-the-mester:tabletop:v1";
const LOCAL_IMAGE_SCOPE = "local";

export interface StoredDocumentHeader {
  version: 2;
  title: string;
  activeSceneId: string;
  sceneIds: string[];
  updatedAt: string;
  initiative?: InitiativeState;
  playerSceneId?: string | null;
}

export interface StoredDocumentLibraries {
  tokenLibrary: TokenLibraryItem[];
  objectLibrary: ObjectLibraryItem[];
  audioLibrary?: AudioLibraryItem[];
}

export function createStoredDocumentHeader(
  document: TabletopDocument,
): StoredDocumentHeader {
  return {
    version: document.version,
    title: document.title,
    activeSceneId: document.activeSceneId,
    sceneIds: document.scenes.map((scene) => scene.id),
    updatedAt: document.updatedAt,
    initiative: document.initiative,
    playerSceneId: document.playerSceneId,
  };
}

export function assembleStoredDocument(
  header: StoredDocumentHeader,
  libraries: StoredDocumentLibraries | null,
  scenes: TabletopScene[],
): TabletopDocument | null {
  if (scenes.length === 0) return null;

  return normalizeImportedDocument({
    version: header.version,
    title: header.title,
    activeSceneId: header.activeSceneId,
    scenes,
    tokenLibrary: libraries?.tokenLibrary ?? [],
    objectLibrary: libraries?.objectLibrary ?? [],
    audioLibrary: libraries?.audioLibrary ?? [],
    updatedAt: header.updatedAt,
    initiative: header.initiative,
    playerSceneId: header.playerSceneId,
  });
}

export async function loadDocument(): Promise<TabletopDocument | null> {
  let fromIndexedDb: TabletopDocument | null = null;
  try {
    fromIndexedDb =
      (await readIncrementalDocument()) ??
      normalizeStoredDocument(await readLegacyDocument());
  } catch {
  }

  const localValue = readFromLocalStorage();
  const fromLocalStorage =
    localValue === null
      ? null
      : normalizeImportedDocument(
          await hydrateStoredImages(LOCAL_IMAGE_SCOPE, localValue),
        );

  if (
    fromLocalStorage &&
    (!fromIndexedDb ||
      Date.parse(fromLocalStorage.updatedAt) >
        Date.parse(fromIndexedDb.updatedAt))
  ) {
    return fromLocalStorage;
  }

  return fromIndexedDb;
}

export function flushDocumentSync(document: TabletopDocument): void {
  try {
    writeToLocalStorage(
      dehydrateImages(LOCAL_IMAGE_SCOPE, document, { onlyPersisted: true })
        .value,
    );
  } catch {
  }
}

export async function saveDocument(
  document: TabletopDocument,
  changes?: TabletopChangeSet,
): Promise<void> {
  assertTrustedDocumentInDevelopment(document);

  try {
    await writeIncrementalDocument(document, changes);
    return;
  } catch {
  }

  writeToLocalStorage(document);
}

export async function clearSavedDocument(): Promise<void> {
  let indexedDbError: unknown = null;

  try {
    const database = await openDatabase();
    const transaction = database.transaction(
      [
        LOCAL_DOCUMENT_STORE,
        LOCAL_DOCUMENT_META_STORE,
        LOCAL_LIBRARY_STORE,
        LOCAL_SCENE_STORE,
      ],
      "readwrite",
    );
    transaction.objectStore(LOCAL_DOCUMENT_STORE).delete(LOCAL_ACTIVE_KEY);
    transaction.objectStore(LOCAL_DOCUMENT_META_STORE).delete(LOCAL_ACTIVE_KEY);
    transaction.objectStore(LOCAL_LIBRARY_STORE).delete(LOCAL_ACTIVE_KEY);
    transaction.objectStore(LOCAL_SCENE_STORE).clear();
    await transactionCompletion(transaction);
    await dropImageBlobScope(LOCAL_IMAGE_SCOPE);
  } catch (error) {
    indexedDbError = error;
  }

  const localStorage = getLocalStorage();
  if (localStorage !== null) {
    localStorage.removeItem(LOCAL_STORAGE_KEY);
    return;
  }

  if (indexedDbError !== null) throw indexedDbError;
}

function normalizeStoredDocument(value: unknown): TabletopDocument | null {
  return value === undefined || value === null
    ? null
    : normalizeImportedDocument(value);
}

function localSceneKey(sceneId: string): string {
  return `${LOCAL_ACTIVE_KEY}:${sceneId}`;
}

async function readIncrementalDocument(): Promise<TabletopDocument | null> {
  const database = await openDatabase();
  const metadataTransaction = database.transaction(
    [LOCAL_DOCUMENT_META_STORE, LOCAL_LIBRARY_STORE],
    "readonly",
  );
  const headerPromise = requestResult<StoredDocumentHeader | undefined>(
    metadataTransaction
      .objectStore(LOCAL_DOCUMENT_META_STORE)
      .get(LOCAL_ACTIVE_KEY),
  );
  const librariesPromise = requestResult<StoredDocumentLibraries | undefined>(
    metadataTransaction.objectStore(LOCAL_LIBRARY_STORE).get(LOCAL_ACTIVE_KEY),
  );
  const [header, libraries] = await Promise.all([
    headerPromise,
    librariesPromise,
  ]);
  if (!header || !Array.isArray(header.sceneIds)) return null;

  const sceneTransaction = database.transaction(LOCAL_SCENE_STORE, "readonly");
  const sceneStore = sceneTransaction.objectStore(LOCAL_SCENE_STORE);
  const scenes = await Promise.all(
    header.sceneIds.map((sceneId) =>
      requestResult<TabletopScene | undefined>(sceneStore.get(localSceneKey(sceneId))),
    ),
  );
  if (scenes.some((scene) => !scene)) return null;

  const referencedIds = new Set<string>();
  collectPlaceholderIds(libraries, referencedIds);
  collectPlaceholderIds(scenes, referencedIds);
  await loadImageBlobs(LOCAL_IMAGE_SCOPE, referencedIds);
  void pruneImageBlobScopeOnce(LOCAL_IMAGE_SCOPE, referencedIds).catch(
    () => undefined,
  );

  return assembleStoredDocument(
    header,
    hydrateImages(libraries ?? null),
    hydrateImages(scenes as TabletopScene[]),
  );
}

async function readLegacyDocument(): Promise<unknown | undefined> {
  const database = await openDatabase();
  const transaction = database.transaction(LOCAL_DOCUMENT_STORE, "readonly");
  return requestResult(
    transaction.objectStore(LOCAL_DOCUMENT_STORE).get(LOCAL_ACTIVE_KEY),
  );
}

async function writeIncrementalDocument(
  document: TabletopDocument,
  changes?: TabletopChangeSet,
): Promise<void> {
  const database = await openDatabase();
  const existingTransaction = database.transaction(
    LOCAL_DOCUMENT_META_STORE,
    "readonly",
  );
  const existingHeader = await requestResult<StoredDocumentHeader | undefined>(
    existingTransaction
      .objectStore(LOCAL_DOCUMENT_META_STORE)
      .get(LOCAL_ACTIVE_KEY),
  );

  const mustCheckpoint = !existingHeader || changes === undefined;
  const changedSceneIds = mustCheckpoint
    ? new Set(document.scenes.map((scene) => scene.id))
    : new Set(changes.changedSceneIds);
  const removedSceneIds = mustCheckpoint
    ? new Set(
        (existingHeader?.sceneIds ?? []).filter(
          (sceneId) => !document.scenes.some((scene) => scene.id === sceneId),
        ),
      )
    : new Set(changes.removedSceneIds);

  const blobs: StoredImageBlob[] = [];
  const writeLibraries = mustCheckpoint || changes.librariesChanged;
  const storedLibraries = writeLibraries
    ? dehydrate(
        {
          tokenLibrary: document.tokenLibrary,
          objectLibrary: document.objectLibrary,
          audioLibrary: document.audioLibrary,
        } satisfies StoredDocumentLibraries,
        blobs,
      )
    : null;
  const storedScenes = [...changedSceneIds]
    .map((sceneId) =>
      document.scenes.find((candidate) => candidate.id === sceneId),
    )
    .filter((scene): scene is TabletopScene => scene !== undefined)
    .map((scene) => ({ id: scene.id, scene: dehydrate(scene, blobs) }));

  const transaction = database.transaction(
    [
      LOCAL_DOCUMENT_STORE,
      LOCAL_DOCUMENT_META_STORE,
      LOCAL_LIBRARY_STORE,
      LOCAL_SCENE_STORE,
      IMAGE_BLOB_STORE,
    ],
    "readwrite",
  );
  putImageBlobs(transaction, blobs);
  transaction
    .objectStore(LOCAL_DOCUMENT_META_STORE)
    .put(createStoredDocumentHeader(document), LOCAL_ACTIVE_KEY);

  if (storedLibraries) {
    transaction
      .objectStore(LOCAL_LIBRARY_STORE)
      .put(storedLibraries, LOCAL_ACTIVE_KEY);
  }

  const sceneStore = transaction.objectStore(LOCAL_SCENE_STORE);
  for (const { id, scene } of storedScenes) {
    sceneStore.put(scene, localSceneKey(id));
  }
  for (const sceneId of removedSceneIds) {
    sceneStore.delete(localSceneKey(sceneId));
  }

  transaction.objectStore(LOCAL_DOCUMENT_STORE).delete(LOCAL_ACTIVE_KEY);
  await transactionCompletion(transaction);
}

function dehydrate<T>(value: T, blobs: StoredImageBlob[]): T {
  const dehydrated = dehydrateImages(LOCAL_IMAGE_SCOPE, value);
  blobs.push(...dehydrated.blobs);
  return dehydrated.value;
}

function assertTrustedDocumentInDevelopment(
  document: TabletopDocument,
): void {
  if (!import.meta.env.DEV) return;
  if (document.version !== 2) throw new Error("Invalid internal version.");
  if (!document.scenes.some((scene) => scene.id === document.activeSceneId)) {
    throw new Error("The active scene is missing from the internal document.");
  }
  if (new Set(document.scenes.map((scene) => scene.id)).size !== document.scenes.length) {
    throw new Error("Internal scene ids must be unique.");
  }
}

function getLocalStorage(): Storage | null {
  try {
    return typeof globalThis.localStorage === "undefined"
      ? null
      : globalThis.localStorage;
  } catch {
    return null;
  }
}

function readFromLocalStorage(): unknown | null {
  const localStorage = getLocalStorage();
  if (localStorage === null) return null;

  try {
    const value = localStorage.getItem(LOCAL_STORAGE_KEY);
    return value === null ? null : (JSON.parse(value) as unknown);
  } catch {
    return null;
  }
}

function writeToLocalStorage(document: TabletopDocument): void {
  const localStorage = getLocalStorage();
  if (localStorage === null) {
    throw new Error("No browser storage is available.");
  }
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(document));
}
