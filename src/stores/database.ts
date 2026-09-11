const DATABASE_NAME = "things-of-the-mester";
const DATABASE_VERSION = 6;

export const LOCAL_DOCUMENT_STORE = "tabletop-documents";
export const LOCAL_ACTIVE_KEY = "active";
export const LOCAL_DOCUMENT_META_STORE = "tabletop-document-meta";
export const LOCAL_SCENE_STORE = "tabletop-scenes";
export const LOCAL_LIBRARY_STORE = "tabletop-libraries";
export const AUDIO_BLOB_STORE = "tabletop-audio";

export const REMOTE_TABLETOP_STORE = "remote-tabletops";
export const REMOTE_TABLETOP_META_STORE = "remote-tabletop-meta";
export const REMOTE_TABLETOP_SCENE_STORE = "remote-tabletop-scenes";
export const REMOTE_TABLETOP_LIBRARY_STORE = "remote-tabletop-libraries";
export const IMAGE_BLOB_STORE = "tabletop-image-blobs";

let databasePromise: Promise<IDBDatabase> | null = null;

export function openDatabase(): Promise<IDBDatabase> {
  if (databasePromise !== null) {
    return databasePromise;
  }

  if (typeof globalThis.indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is not available."));
  }

  databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = globalThis.indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;

      if (!database.objectStoreNames.contains(LOCAL_DOCUMENT_STORE)) {
        database.createObjectStore(LOCAL_DOCUMENT_STORE);
      }
      if (!database.objectStoreNames.contains(LOCAL_DOCUMENT_META_STORE)) {
        database.createObjectStore(LOCAL_DOCUMENT_META_STORE);
      }
      if (!database.objectStoreNames.contains(LOCAL_SCENE_STORE)) {
        database.createObjectStore(LOCAL_SCENE_STORE);
      }
      if (!database.objectStoreNames.contains(LOCAL_LIBRARY_STORE)) {
        database.createObjectStore(LOCAL_LIBRARY_STORE);
      }
      if (!database.objectStoreNames.contains(AUDIO_BLOB_STORE)) {
        database.createObjectStore(AUDIO_BLOB_STORE, { keyPath: "id" });
      }
      if (!database.objectStoreNames.contains(REMOTE_TABLETOP_STORE)) {
        database.createObjectStore(REMOTE_TABLETOP_STORE, { keyPath: "id" });
      }
      if (!database.objectStoreNames.contains(REMOTE_TABLETOP_META_STORE)) {
        database.createObjectStore(REMOTE_TABLETOP_META_STORE, {
          keyPath: "id",
        });
      }
      if (!database.objectStoreNames.contains(REMOTE_TABLETOP_SCENE_STORE)) {
        const scenes = database.createObjectStore(REMOTE_TABLETOP_SCENE_STORE, {
          keyPath: "key",
        });
        scenes.createIndex("tabletopId", "tabletopId", { unique: false });
      }
      if (!database.objectStoreNames.contains(REMOTE_TABLETOP_LIBRARY_STORE)) {
        database.createObjectStore(REMOTE_TABLETOP_LIBRARY_STORE, {
          keyPath: "id",
        });
      }
      if (!database.objectStoreNames.contains(IMAGE_BLOB_STORE)) {
        const images = database.createObjectStore(IMAGE_BLOB_STORE, {
          keyPath: "key",
        });
        images.createIndex("scope", "scope", { unique: false });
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

export function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("IndexedDB request failed."));
  });
}

export function transactionCompletion(
  transaction: IDBTransaction,
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("IndexedDB transaction aborted."));
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("IndexedDB transaction failed."));
  });
}
