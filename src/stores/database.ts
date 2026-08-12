/**
 * Dono unico da conexao com o IndexedDB.
 *
 * Antes, `storage.ts` abria o banco por conta propria na versao 1. Com a copia
 * local das mesas da nuvem surgiu um object store novo, e duas partes do
 * codigo abrindo o mesmo banco em versoes diferentes travam uma a outra: quem
 * chega depois com versao maior fica bloqueado, e quem chega depois com versao
 * menor recebe erro. Por isso a abertura passou a viver aqui.
 */

const DATABASE_NAME = "things-of-the-mester";
const DATABASE_VERSION = 2;

/**
 * Mesa local unica.
 *
 * E o mesmo store das versoes anteriores, e continua sendo a mesa do modo
 * convidado. Nada precisa ser migrado: quem ja usava o aplicativo encontra a
 * propria mesa ao entrar como convidado.
 */
export const LOCAL_DOCUMENT_STORE = "tabletop-documents";
export const LOCAL_ACTIVE_KEY = "active";

/**
 * Copia local das mesas da nuvem.
 *
 * O editor sempre escreve aqui, nunca direto na rede. A sincronizacao le desta
 * copia no momento que escolher, que e o que mantem a promessa de nao enviar
 * cada movimento para o servidor.
 */
export const REMOTE_TABLETOP_STORE = "remote-tabletops";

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
      if (!database.objectStoreNames.contains(REMOTE_TABLETOP_STORE)) {
        database.createObjectStore(REMOTE_TABLETOP_STORE, { keyPath: "id" });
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
