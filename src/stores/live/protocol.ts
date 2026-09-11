import type {
  AreaTemplate,
  BackgroundSettings,
  DoorMarker,
  DrawStroke,
  FogStroke,
  GridSettings,
  ObjectEntity,
  ObjectLibraryItem,
  Point,
  TabletopScene,
  TokenEntity,
} from "@/helpers/model";

type LiveFog = TabletopScene["fog"];

export const LIVE_CHANNEL_NAME = "mester-tabletop-live-v2";

export interface LiveCamera {
  x: number;
  y: number;
  scale: number;
}

export interface LiveMeasurement {
  mode: "distance" | "area";
  start: Point;
  end: Point;
}

export interface LiveOverlays {
  measurement: LiveMeasurement | null;
  fogStroke: FogStroke | null;
  drawStroke: DrawStroke | null;
}

export interface LiveScene {
  title: string;
  sceneId: string;
  world: { width: number; height: number };
  background: BackgroundSettings;
  grid: GridSettings;
  tokens: TokenEntity[];
  objects: ObjectEntity[];
  objectLibrary: ObjectLibraryItem[];
  fog: LiveFog;
  drawings: DrawStroke[];
  templates: AreaTemplate[];
  doors: DoorMarker[];
  darkness: number;
}

export type LiveAssetMap = Record<string, string>;

export interface LiveSnapshotMessage {
  type: "snapshot";
  revision: number;
  scene: LiveScene;
  overlays: LiveOverlays;
  assets?: LiveAssetMap;
}

interface LiveMoveEnvelope {
  sceneId: string;
  sequence: number;
  final: boolean;
}

export interface LiveTokenMoveMessage extends LiveMoveEnvelope {
  type: "token-move";
  id: string;
  x: number;
  y: number;
}

export interface LiveObjectMoveMessage extends LiveMoveEnvelope {
  type: "object-move";
  id: string;
  x: number;
  y: number;
}

export interface LiveOverlayMessage extends LiveOverlays {
  type: "overlay";
  sceneId: string;
}

export interface LiveCameraMessage {
  type: "camera";
  camera: LiveCamera;
}

export interface LiveHelloMessage {
  type: "hello";
}

export interface LivePresenceMessage {
  type: "presence";
  connected: boolean;
  width: number;
  height: number;
  camera: LiveCamera;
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
  total: number;
  label?: string;
}

export type LiveMessage =
  | LiveSnapshotMessage
  | LiveTokenMoveMessage
  | LiveObjectMoveMessage
  | LiveOverlayMessage
  | LiveCameraMessage
  | LiveHelloMessage
  | LivePresenceMessage
  | LivePlayerPointerMessage
  | LiveDiceRollMessage;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function readCamera(value: unknown): LiveCamera | null {
  if (
    !isRecord(value) ||
    !isFiniteNumber(value.x) ||
    !isFiniteNumber(value.y) ||
    !isFiniteNumber(value.scale) ||
    value.scale <= 0
  ) {
    return null;
  }
  return { x: value.x, y: value.y, scale: value.scale };
}

function readPoint(value: unknown): Point | null {
  return isRecord(value) && isFiniteNumber(value.x) && isFiniteNumber(value.y)
    ? { x: value.x, y: value.y }
    : null;
}

export function readLiveMessage(value: unknown): LiveMessage | null {
  if (!isRecord(value) || typeof value.type !== "string") {
    return null;
  }

  switch (value.type) {
    case "hello":
      return { type: "hello" };

    case "snapshot": {
      if (!isFiniteNumber(value.revision) || !isRecord(value.scene)) {
        return null;
      }
      return {
        type: "snapshot",
        revision: value.revision,
        scene: value.scene as unknown as LiveScene,
        overlays: readOverlays(value.overlays),
        assets: readAssetMap(value.assets),
      };
    }

    case "token-move":
    case "object-move": {
      if (
        !isNonEmptyString(value.id) ||
        !isFiniteNumber(value.x) ||
        !isFiniteNumber(value.y) ||
        !isNonEmptyString(value.sceneId) ||
        !isFiniteNumber(value.sequence)
      ) {
        return null;
      }
      return {
        type: value.type,
        id: value.id,
        x: value.x,
        y: value.y,
        sceneId: value.sceneId,
        sequence: value.sequence,
        final: value.final === true,
      };
    }

    case "overlay":
      return {
        type: "overlay",
        sceneId: isNonEmptyString(value.sceneId) ? value.sceneId : "",
        ...readOverlays(value),
      };

    case "camera": {
      const camera = readCamera(value.camera);
      return camera ? { type: "camera", camera } : null;
    }

    case "presence": {
      const camera = readCamera(value.camera);
      if (
        camera === null ||
        typeof value.connected !== "boolean" ||
        !isFiniteNumber(value.width) ||
        !isFiniteNumber(value.height)
      ) {
        return null;
      }
      return {
        type: "presence",
        connected: value.connected,
        width: value.width,
        height: value.height,
        camera,
      };
    }

    case "player-pointer":
      return { type: "player-pointer", point: readPoint(value.point) };

    case "dice-roll": {
      if (
        !isNonEmptyString(value.id) ||
        !isNonEmptyString(value.die) ||
        !isFiniteNumber(value.count) ||
        !isFiniteNumber(value.modifier) ||
        !isFiniteNumber(value.total)
      ) {
        return null;
      }
      return {
        type: "dice-roll",
        id: value.id,
        die: value.die,
        count: value.count,
        modifier: value.modifier,
        total: value.total,
        ...(isNonEmptyString(value.label)
          ? { label: value.label.slice(0, 80) }
          : {}),
      };
    }

    default:
      return null;
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_ASSET_ENTRIES = 2_000;

function readAssetMap(value: unknown): LiveAssetMap | undefined {
  if (!isRecord(value)) return undefined;

  const map: LiveAssetMap = {};
  let count = 0;
  for (const [placeholder, assetId] of Object.entries(value)) {
    if (count >= MAX_ASSET_ENTRIES) break;
    if (!isNonEmptyString(placeholder) || typeof assetId !== "string") continue;
    if (!UUID.test(assetId)) continue;
    map[placeholder] = assetId;
    count += 1;
  }

  return count > 0 ? map : undefined;
}

function readOverlays(value: unknown): LiveOverlays {
  if (!isRecord(value)) {
    return { measurement: null, fogStroke: null, drawStroke: null };
  }

  return {
    measurement: readMeasurement(value.measurement),
    fogStroke: isRecord(value.fogStroke)
      ? (value.fogStroke as unknown as FogStroke)
      : null,
    drawStroke: isRecord(value.drawStroke)
      ? (value.drawStroke as unknown as DrawStroke)
      : null,
  };
}

function readMeasurement(value: unknown): LiveMeasurement | null {
  if (!isRecord(value) || (value.mode !== "distance" && value.mode !== "area")) {
    return null;
  }
  const start = readPoint(value.start);
  const end = readPoint(value.end);
  return start && end ? { mode: value.mode, start, end } : null;
}

export const EMPTY_OVERLAYS: LiveOverlays = {
  measurement: null,
  fogStroke: null,
  drawStroke: null,
};
