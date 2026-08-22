import type { DrawStroke, FogStroke, Point, TabletopDocument } from "./model";

export const LIVE_SYNC_CHANNEL = "mester-tabletop-live-v1";

export interface LiveStateMessage {
  type: "state";
  document: TabletopDocument;
}

export interface LiveReadyMessage {
  type: "ready";
}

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
  drawStroke: DrawStroke | null;
}

export interface LivePlayerPointerMessage {
  type: "player-pointer";
  point: Point | null;
}

export interface LiveDiceRollMessage {
  type: "dice-roll";
  id: string;
  die: string;
  count: number;
  modifier: number;
  rolls: number[];
  total: number;
  label?: string;
}

export type LiveSyncMessage =
  | LiveStateMessage
  | LiveReadyMessage
  | LiveTokenMoveMessage
  | LiveObjectMoveMessage
  | LiveViewportMessage
  | LivePlayerStatusMessage
  | LiveOverlayMessage
  | LivePlayerPointerMessage
  | LiveDiceRollMessage;

export interface LiveSyncChannel {
  postMessage(message: unknown): void;
  onmessage: ((event: MessageEvent) => void) | null;
  close(): void;
}

export function createLiveSyncChannel(): LiveSyncChannel | null {
  if (typeof globalThis.BroadcastChannel !== "function") {
    return null;
  }

  try {
    return new globalThis.BroadcastChannel(LIVE_SYNC_CHANNEL);
  } catch {
    return null;
  }
}
