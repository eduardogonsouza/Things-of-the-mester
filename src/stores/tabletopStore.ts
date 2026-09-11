import { ApiError } from "@/api/client";
import { getSnapshot } from "@/api/sync";
import type { TabletopDocument } from "@/helpers/model";
import {
  clearSavedDocument,
  flushDocumentSync,
  loadDocument,
  saveDocument,
} from "@/stores/storage";
import { resolveSnapshotAssets } from "@/stores/sync/assetPipeline";
import { requestSync } from "@/stores/sync/syncEngine";
import type { TabletopChangeSet } from "@/stores/persistenceChange";
import {
  cacheLocalEdit,
  cacheServerDocument,
  dropRemoteCache,
  flushRemoteCacheSync,
  readRemoteCacheWithEmergencyFallback,
} from "@/stores/remoteStore";

const ACCESS_DENIED_STATUSES = new Set([401, 403, 404]);

function isAccessDenied(error: unknown): boolean {
  return error instanceof ApiError && ACCESS_DENIED_STATUSES.has(error.status);
}

export interface TabletopStore {
  load: () => Promise<TabletopDocument | null>;
  save: (
    document: TabletopDocument,
    changes?: TabletopChangeSet,
  ) => Promise<void>;

clear?: () => Promise<void>;

flushSync?: (document: TabletopDocument) => void;

pushRemote?: () => void;
}

export const localTabletopStore: TabletopStore = {
  load: loadDocument,
  save: saveDocument,
  clear: clearSavedDocument,
  flushSync: flushDocumentSync,
};

export const memberTabletopStore: TabletopStore = {
  load: async () => null,
  save: async () => undefined,
};

export function createRemoteTabletopStore(tabletopId: string): TabletopStore {
  return {
    load: async () => {
      const cached = await readRemoteCacheWithEmergencyFallback(tabletopId);

      if (cached?.dirty) {
        return cached.document;
      }

      try {
        const remote = await getSnapshot(tabletopId);

        if (remote.snapshot === null || remote.snapshot === undefined) {
          return cached?.document ?? null;
        }

        const document = await resolveSnapshotAssets(remote.snapshot);
        await cacheServerDocument(tabletopId, document, remote.revision);
        return document;
      } catch (error) {
        if (isAccessDenied(error)) {
          await dropRemoteCache(tabletopId).catch(() => undefined);
          return null;
        }
        return cached?.document ?? null;
      }
    },
    save: async (document, changes) => {
      await cacheLocalEdit(tabletopId, document, changes);
    },
    flushSync: (document) => {
      flushRemoteCacheSync(tabletopId, document);
    },
    pushRemote: () => {
      void requestSync(tabletopId);
    },
  };
}
