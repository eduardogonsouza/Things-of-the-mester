import type { FogStroke, Point, TabletopDocument } from "./model";

export const LIVE_SYNC_CHANNEL = "mester-tabletop-live-v1";

export interface LiveStateMessage {
  type: "state";
  document: TabletopDocument;
}

export interface LiveReadyMessage {
  type: "ready";
}

/**
 * Movement deltas (Fase 7.3).
 *
 * Intermediate frames are explicitly droppable — the receiver may coalesce or
 * discard them — but a message flagged `final` carries the committed position
 * and must always be applied. `sceneId` lets the receiver discard deltas that
 * belong to a scene it is no longer showing, and `sequence` lets it ignore
 * frames that arrive out of order.
 */
interface LiveMoveEnvelope {
  sceneId?: string;
  sequence?: number;
  final?: boolean;
  sentAt?: number;
}

export interface LiveTokenMoveMessage extends LiveMoveEnvelope {
  type: "token-move";
  tokenId: string;
  x: number;
  y: number;
}

export interface LiveObjectMoveMessage extends LiveMoveEnvelope {
  type: "object-move";
  objectId: string;
  x: number;
  y: number;
}

export interface LiveViewportMessage {
  type: "viewport";
  x: number;
  y: number;
  scale: number;
}

export interface LivePlayerStatusMessage {
  type: "player-status";
  connected: boolean;
  width: number;
  height: number;
  viewport: {
    x: number;
    y: number;
    scale: number;
  };
}

export interface LiveMeasurementOverlay {
  mode: "distance" | "area";
  start: Point;
  end: Point;
}

export interface LiveOverlayMessage {
  type: "overlay";
  measurement: LiveMeasurementOverlay | null;
  fogStroke: FogStroke | null;
}

export interface LivePlayerPointerMessage {
  type: "player-pointer";
  point: Point | null;
}

export type LiveSyncMessage =
  | LiveStateMessage
  | LiveReadyMessage
  | LiveTokenMoveMessage
  | LiveObjectMoveMessage
  | LiveViewportMessage
  | LivePlayerStatusMessage
  | LiveOverlayMessage
  | LivePlayerPointerMessage;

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
