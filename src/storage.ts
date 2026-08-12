import {
  normalizeImportedDocument,
  type TabletopDocument,
} from "./model";
import {
  LOCAL_ACTIVE_KEY,
  LOCAL_DOCUMENT_STORE,
  openDatabase,
  requestResult,
  transactionCompletion,
} from "./stores/database";

const LOCAL_STORAGE_KEY = "things-of-the-mester:tabletop:v1";

export async function loadDocument(): Promise<TabletopDocument | null> {
  try {
    const stored = await readFromIndexedDb();
    if (stored !== undefined && stored !== null) {
      return normalizeImportedDocument(stored);
    }
  } catch {
    // IndexedDB can be unavailable in private browsing or blocked contexts.
  }

  const localValue = readFromLocalStorage();
  return localValue === null ? null : normalizeImportedDocument(localValue);
}

export async function saveDocument(
  document: TabletopDocument,
): Promise<void> {
  const normalized = normalizeImportedDocument(document);

  try {
    await writeToIndexedDb(normalized);
    return;
  } catch {
    // Fall through to the simpler storage when IndexedDB cannot be used.
  }

  writeToLocalStorage(normalized);
}

export async function clearSavedDocument(): Promise<void> {
  let indexedDbError: unknown = null;

  try {
    await deleteFromIndexedDb();
  } catch (error) {
    indexedDbError = error;
  }

  const localStorage = getLocalStorage();
  if (localStorage !== null) {
    localStorage.removeItem(LOCAL_STORAGE_KEY);
    return;
  }

  if (indexedDbError !== null) {
    throw indexedDbError;
  }
}

async function readFromIndexedDb(): Promise<unknown | undefined> {
  const database = await openDatabase();
  const transaction = database.transaction(LOCAL_DOCUMENT_STORE, "readonly");
  const request = transaction
    .objectStore(LOCAL_DOCUMENT_STORE)
    .get(LOCAL_ACTIVE_KEY);
  return requestResult(request);
}

async function writeToIndexedDb(document: TabletopDocument): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(LOCAL_DOCUMENT_STORE, "readwrite");
  transaction
    .objectStore(LOCAL_DOCUMENT_STORE)
    .put(document, LOCAL_ACTIVE_KEY);
  await transactionCompletion(transaction);
}

async function deleteFromIndexedDb(): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(LOCAL_DOCUMENT_STORE, "readwrite");
  transaction.objectStore(LOCAL_DOCUMENT_STORE).delete(LOCAL_ACTIVE_KEY);
  await transactionCompletion(transaction);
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
  if (localStorage === null) {
    return null;
  }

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
