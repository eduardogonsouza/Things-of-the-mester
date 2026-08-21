import {
  AUDIO_BLOB_STORE,
  openDatabase,
  requestResult,
  transactionCompletion,
} from "../stores/database";

export interface StoredAudioBlob {
  id: string;
  blob: Blob;
  name: string;
  mimeType: string;
  size: number;
  createdAt: string;
}

const objectUrls = new Map<string, string>();
const pendingUrls = new Map<string, Promise<string | null>>();

export async function putAudioBlob(
  id: string,
  blob: Blob,
  name: string,
): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(AUDIO_BLOB_STORE, "readwrite");
  transaction.objectStore(AUDIO_BLOB_STORE).put({
    id,
    blob,
    name,
    mimeType: blob.type || "audio/mpeg",
    size: blob.size,
    createdAt: new Date().toISOString(),
  } satisfies StoredAudioBlob);
  await transactionCompletion(transaction);
}

export async function getAudioBlob(id: string): Promise<Blob | null> {
  try {
    const database = await openDatabase();
    const transaction = database.transaction(AUDIO_BLOB_STORE, "readonly");
    const row = await requestResult<StoredAudioBlob | undefined>(
      transaction.objectStore(AUDIO_BLOB_STORE).get(id),
    );
    return row?.blob ?? null;
  } catch {
    return null;
  }
}

export async function deleteAudioBlob(id: string): Promise<void> {
  releaseAudioObjectUrl(id);

  try {
    const database = await openDatabase();
    const transaction = database.transaction(AUDIO_BLOB_STORE, "readwrite");
    transaction.objectStore(AUDIO_BLOB_STORE).delete(id);
    await transactionCompletion(transaction);
  } catch {
  }
}

export function resolveAudioObjectUrl(id: string): Promise<string | null> {
  const cached = objectUrls.get(id);
  if (cached !== undefined) {
    return Promise.resolve(cached);
  }

  const pending = pendingUrls.get(id);
  if (pending !== undefined) {
    return pending;
  }

  const request = getAudioBlob(id)
    .then((blob) => {
      pendingUrls.delete(id);
      if (blob === null) {
        return null;
      }

      const existing = objectUrls.get(id);
      if (existing !== undefined) {
        return existing;
      }

      const url = URL.createObjectURL(blob);
      objectUrls.set(id, url);
      return url;
    })
    .catch(() => {
      pendingUrls.delete(id);
      return null;
    });

  pendingUrls.set(id, request);
  return request;
}

export function releaseAudioObjectUrl(id: string): void {
  const url = objectUrls.get(id);
  if (url === undefined) {
    return;
  }

  URL.revokeObjectURL(url);
  objectUrls.delete(id);
}
