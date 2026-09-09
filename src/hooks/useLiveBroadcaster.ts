import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { EntityMover } from "@/components/TabletopStage";
import type { Point, TabletopDocument } from "@/helpers/model";
import { openLiveChannel, type LiveChannel } from "@/stores/live/channel";
import {
  buildLiveScene,
  liveImageScope,
  liveSourcesMatch,
  readLiveSceneSources,
  type LiveSceneSources,
} from "@/stores/live/projection";
import {
  EMPTY_OVERLAYS,
  type LiveCamera,
  type LiveDiceRollMessage,
  type LiveOverlays,
} from "@/stores/live/protocol";

const PRESENCE_TIMEOUT_MS = 12_000;
const PRESENCE_SWEEP_MS = 3_000;

export interface PlayerPresence {
  width: number;
  height: number;
  camera: LiveCamera;
}

export interface LiveBroadcaster {
  connected: boolean;
  presence: PlayerPresence | null;
  publishScene: (document: TabletopDocument) => void;
  publishTokenMove: (id: string, x: number, y: number, final: boolean) => void;
  publishObjectMove: (id: string, x: number, y: number, final: boolean) => void;
  publishOverlays: (patch: Partial<LiveOverlays>) => void;
  publishCamera: (camera: LiveCamera) => void;
  publishDiceRoll: (roll: Omit<LiveDiceRollMessage, "type">) => void;
  overlays: LiveOverlays;
  registerMonitorMover: (mover: EntityMover | null) => void;
  subscribePointer: (listener: (point: Point | null) => void) => () => void;
}

export function useLiveBroadcaster(
  document: TabletopDocument,
  remoteTabletopId?: string,
): LiveBroadcaster {
  const channelRef = useRef<LiveChannel | null>(null);
  const documentRef = useRef(document);
  documentRef.current = document;

  const imageScope = useMemo(
    () => liveImageScope(remoteTabletopId),
    [remoteTabletopId],
  );
  const imageScopeRef = useRef(imageScope);
  imageScopeRef.current = imageScope;

  const [presence, setPresence] = useState<PlayerPresence | null>(null);
  const lastSeenRef = useRef(0);

  const sentSourcesRef = useRef<LiveSceneSources | null>(null);
  const revisionRef = useRef(0);
  const sequenceRef = useRef(0);

  const overlaysRef = useRef<LiveOverlays>(EMPTY_OVERLAYS);
  const [overlays, setOverlays] = useState<LiveOverlays>(EMPTY_OVERLAYS);
  const overlayFrameRef = useRef<number | null>(null);

  const moveFrameRef = useRef<number | null>(null);
  const pendingMovesRef = useRef(
    new Map<string, { kind: "token" | "object"; x: number; y: number }>(),
  );
  const cameraFrameRef = useRef<number | null>(null);
  const pendingCameraRef = useRef<LiveCamera | null>(null);
  const monitorMoverRef = useRef<EntityMover | null>(null);
  const pointerRef = useRef<Point | null>(null);
  const pointerListenersRef = useRef(
    new Set<(point: Point | null) => void>(),
  );

  const registerMonitorMover = useCallback((mover: EntityMover | null) => {
    monitorMoverRef.current = mover;
  }, []);

  const hasListener = useCallback(
    () => channelRef.current !== null && lastSeenRef.current > 0,
    [],
  );

  const sendSnapshot = useCallback(() => {
    const channel = channelRef.current;
    if (!channel) return;

    const sources = readLiveSceneSources(documentRef.current);
    sentSourcesRef.current = sources;
    revisionRef.current += 1;
    channel.post({
      type: "snapshot",
      revision: revisionRef.current,
      scene: buildLiveScene(documentRef.current, imageScopeRef.current),
      overlays: overlaysRef.current,
    });
  }, []);

  const publishScene = useCallback(
    (next: TabletopDocument) => {
      documentRef.current = next;
      if (!hasListener()) return;

      const sources = readLiveSceneSources(next);
      if (liveSourcesMatch(sentSourcesRef.current, sources)) {
        return;
      }
      sendSnapshot();
    },
    [hasListener, sendSnapshot],
  );

  const applyToMonitor = useCallback(
    (kind: "token" | "object", id: string, x: number, y: number) => {
      const mover = monitorMoverRef.current;
      if (!mover) return;
      if (kind === "token") mover.moveToken(id, x, y);
      else mover.moveObject(id, x, y);
    },
    [],
  );

  const flushMoves = useCallback(() => {
    const pending = pendingMovesRef.current;
    if (pending.size === 0) return;

    const sendToChannel = hasListener();
    const channel = sendToChannel ? channelRef.current : null;
    const sceneId = channel
      ? readLiveSceneSources(documentRef.current).sceneId
      : "";

    for (const [key, move] of pending) {
      const id = key.slice(move.kind.length + 1);
      applyToMonitor(move.kind, id, move.x, move.y);
      if (channel) {
        sequenceRef.current += 1;
        channel.post({
          type: move.kind === "token" ? "token-move" : "object-move",
          id,
          x: move.x,
          y: move.y,
          sceneId,
          sequence: sequenceRef.current,
          final: false,
        });
      }
    }
    pending.clear();
  }, [applyToMonitor, hasListener]);

  const publishMove = useCallback(
    (kind: "token" | "object", id: string, x: number, y: number, final: boolean) => {
      if (final) {
        if (moveFrameRef.current !== null) {
          window.cancelAnimationFrame(moveFrameRef.current);
          moveFrameRef.current = null;
        }
        pendingMovesRef.current.delete(`${kind}:${id}`);
        applyToMonitor(kind, id, x, y);

        if (hasListener()) {
          sequenceRef.current += 1;
          channelRef.current?.post({
            type: kind === "token" ? "token-move" : "object-move",
            id,
            x,
            y,
            sceneId: readLiveSceneSources(documentRef.current).sceneId,
            sequence: sequenceRef.current,
            final: true,
          });
        }
        return;
      }

      pendingMovesRef.current.set(`${kind}:${id}`, { kind, x, y });
      if (moveFrameRef.current !== null) return;
      moveFrameRef.current = window.requestAnimationFrame(() => {
        moveFrameRef.current = null;
        flushMoves();
      });
    },
    [applyToMonitor, flushMoves, hasListener],
  );

  const publishTokenMove = useCallback(
    (id: string, x: number, y: number, final: boolean) =>
      publishMove("token", id, x, y, final),
    [publishMove],
  );

  const publishObjectMove = useCallback(
    (id: string, x: number, y: number, final: boolean) =>
      publishMove("object", id, x, y, final),
    [publishMove],
  );

  const publishOverlays = useCallback((patch: Partial<LiveOverlays>) => {
    const current = overlaysRef.current;
    const next = { ...current, ...patch };

    if (
      next.measurement === current.measurement &&
      next.fogStroke === current.fogStroke &&
      next.drawStroke === current.drawStroke
    ) {
      return;
    }

    overlaysRef.current = next;
    setOverlays(next);

    if (!channelRef.current || overlayFrameRef.current !== null) return;
    overlayFrameRef.current = window.requestAnimationFrame(() => {
      overlayFrameRef.current = null;
      channelRef.current?.post({
        type: "overlay",
        sceneId: documentRef.current.activeSceneId,
        ...overlaysRef.current,
      });
    });
  }, []);

  const publishCamera = useCallback(
    (camera: LiveCamera) => {
      if (!hasListener()) return;
      pendingCameraRef.current = camera;
      if (cameraFrameRef.current !== null) return;
      cameraFrameRef.current = window.requestAnimationFrame(() => {
        cameraFrameRef.current = null;
        const pending = pendingCameraRef.current;
        pendingCameraRef.current = null;
        if (pending) channelRef.current?.post({ type: "camera", camera: pending });
      });
    },
    [hasListener],
  );

  const publishDiceRoll = useCallback(
    (roll: Omit<LiveDiceRollMessage, "type">) => {
      if (!hasListener()) return;
      channelRef.current?.post({ type: "dice-roll", ...roll });
    },
    [hasListener],
  );

  const subscribePointer = useCallback(
    (listener: (point: Point | null) => void) => {
      pointerListenersRef.current.add(listener);
      listener(pointerRef.current);
      return () => {
        pointerListenersRef.current.delete(listener);
      };
    },
    [],
  );

  const adoptPointer = useCallback((point: Point | null) => {
    pointerRef.current = point;
    for (const listener of pointerListenersRef.current) listener(point);
  }, []);

  useEffect(() => {
    const channel = openLiveChannel((message) => {
      switch (message.type) {
        case "hello":
          lastSeenRef.current = Date.now();
          sendSnapshot();
          channel.post({
            type: "overlay",
            sceneId: documentRef.current.activeSceneId,
            ...overlaysRef.current,
          });
          return;

        case "presence":
          if (message.connected) {
            lastSeenRef.current = Date.now();
            setPresence({
              width: message.width,
              height: message.height,
              camera: message.camera,
            });
          } else {
            lastSeenRef.current = 0;
            setPresence(null);
            adoptPointer(null);
          }
          return;

        case "player-pointer":
          adoptPointer(message.point);
          return;

        default:
          return;
      }
    }, remoteTabletopId);

    channelRef.current = channel;

    const sweep = window.setInterval(() => {
      if (
        lastSeenRef.current > 0 &&
        Date.now() - lastSeenRef.current > PRESENCE_TIMEOUT_MS
      ) {
        lastSeenRef.current = 0;
        setPresence(null);
      }
    }, PRESENCE_SWEEP_MS);

    return () => {
      window.clearInterval(sweep);
      if (moveFrameRef.current !== null) {
        window.cancelAnimationFrame(moveFrameRef.current);
        moveFrameRef.current = null;
      }
      if (overlayFrameRef.current !== null) {
        window.cancelAnimationFrame(overlayFrameRef.current);
        overlayFrameRef.current = null;
      }
      if (cameraFrameRef.current !== null) {
        window.cancelAnimationFrame(cameraFrameRef.current);
        cameraFrameRef.current = null;
      }
      pendingMovesRef.current.clear();
      pointerListenersRef.current.clear();
      lastSeenRef.current = 0;
      sentSourcesRef.current = null;
      channel.close();
      channelRef.current = null;
    };
  }, [adoptPointer, remoteTabletopId, sendSnapshot]);

  return {
    connected: presence !== null,
    presence,
    publishScene,
    publishTokenMove,
    publishObjectMove,
    publishOverlays,
    publishCamera,
    publishDiceRoll,
    overlays,
    registerMonitorMover,
    subscribePointer,
  };
}
