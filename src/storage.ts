import {
  normalizeImportedDocument,
  type TabletopDocument,
} from "./model";

const DATABASE_NAME = "things-of-the-mester";
const DATABASE_VERSION = 1;
const STORE_NAME = "tabletop-documents";
const ACTIVE_DOCUMENT_KEY = "active";
const LOCAL_STORAGE_KEY = "things-of-the-mester:tabletop:v1";

let databasePromise: Promise<IDBDatabase> | null = null;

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

function getDatabase(): Promise<IDBDatabase> {
  if (databasePromise !== null) {
    return databasePromise;
  }

  if (typeof globalThis.indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is not available."));
  }

  databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = globalThis.indexedDB.open(
      DATABASE_NAME,
      DATABASE_VERSION,
    );

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => {
        database.close();
        databasePromise = null;
      };
      resolve(database);
    };

    request.onerror = () => {
      databasePromise = null;
      reject(request.error ?? new Error("Could not open IndexedDB."));
    };

    request.onblocked = () => {
      databasePromise = null;
      reject(new Error("IndexedDB upgrade was blocked."));
    };
  });

  return databasePromise;
}

async function readFromIndexedDb(): Promise<unknown | undefined> {
  const database = await getDatabase();
  const transaction = database.transaction(STORE_NAME, "readonly");
  const request = transaction.objectStore(STORE_NAME).get(ACTIVE_DOCUMENT_KEY);
  return requestResult(request);
}

async function writeToIndexedDb(document: TabletopDocument): Promise<void> {
  const database = await getDatabase();
  const transaction = database.transaction(STORE_NAME, "readwrite");
  transaction.objectStore(STORE_NAME).put(document, ACTIVE_DOCUMENT_KEY);
  await transactionCompletion(transaction);
}

async function deleteFromIndexedDb(): Promise<void> {
  const database = await getDatabase();
  const transaction = database.transaction(STORE_NAME, "readwrite");
  transaction.objectStore(STORE_NAME).delete(ACTIVE_DOCUMENT_KEY);
  await transactionCompletion(transaction);
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("IndexedDB request failed."));
  });
}

function transactionCompletion(transaction: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("IndexedDB transaction aborted."));
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("IndexedDB transaction failed."));
  });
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
