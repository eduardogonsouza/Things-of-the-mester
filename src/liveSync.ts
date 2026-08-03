import type { TabletopDocument } from "./model";

export const LIVE_SYNC_CHANNEL = "mester-tabletop-live-v1";

export interface LiveStateMessage {
  type: "state";
  document: TabletopDocument;
}

export interface LiveReadyMessage {
  type: "ready";
}

export interface LiveTokenMoveMessage {
  type: "token-move";
  tokenId: string;
  x: number;
  y: number;
}

export interface LiveViewportMessage {
  type: "viewport";
  x: number;
  y: number;
  scale: number;
}

export type LiveSyncMessage =
  | LiveStateMessage
  | LiveReadyMessage
  | LiveTokenMoveMessage
  | LiveViewportMessage;

export function createLiveSyncChannel(): BroadcastChannel | null {
  if (typeof globalThis.BroadcastChannel !== "function") {
    return null;
  }

  try {
    return new globalThis.BroadcastChannel(LIVE_SYNC_CHANNEL);
  } catch {
    return null;
  }
}
