import { getSnapshot } from "../api/sync";
import type { TabletopDocument } from "../model";
import {
  clearSavedDocument,
  flushDocumentSync,
  loadDocument,
  saveDocument,
} from "../storage";
import { resolveSnapshotAssets } from "../sync/assetPipeline";
import { requestSync } from "../sync/syncEngine";
import type { TabletopChangeSet } from "./persistenceChange";
import {
  cacheLocalEdit,
  cacheServerDocument,
  flushRemoteCacheSync,
  readRemoteCacheWithEmergencyFallback,
} from "./remoteStore";

export interface TabletopStore {
  load: () => Promise<TabletopDocument | null>;
  save: (
    document: TabletopDocument,
    changes?: TabletopChangeSet,
  ) => Promise<void>;

clear?: () => Promise<void>;

flushSync?: (document: TabletopDocument) => void;
}

export const localTabletopStore: TabletopStore = {
  load: loadDocument,
  save: saveDocument,
  clear: clearSavedDocument,
  flushSync: flushDocumentSync,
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
      } catch {
        return cached?.document ?? null;
      }
    },
    save: async (document, changes) => {
      await cacheLocalEdit(tabletopId, document, changes);
    },
    flushSync: (document) => {
      flushRemoteCacheSync(tabletopId, document);

void requestSync(tabletopId);
    },
  };
}
