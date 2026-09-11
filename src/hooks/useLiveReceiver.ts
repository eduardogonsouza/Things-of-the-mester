import { useCallback, useEffect, useRef, useState } from "react";
import type { EntityMover } from "@/components/TabletopStage";
import type { Point, TabletopDocument } from "@/helpers/model";
import type { TabletopStore } from "@/stores/tabletopStore";
import { openLiveChannel, type LiveChannel } from "@/stores/live/channel";
import { liveImageScope, liveSceneToDocument } from "@/stores/live/projection";
import type { LiveAssetMap } from "@/stores/live/protocol";
import {
  EMPTY_OVERLAYS,
  type LiveCamera,
  type LiveDiceRollMessage,
  type LiveOverlays,
} from "@/stores/live/protocol";

const PRESENCE_HEARTBEAT_MS = 4_000;
const STORE_POLL_MS = 2_000;
const DICE_ROLL_TTL_MS = 6_000;
const MAX_VISIBLE_DICE_ROLLS = 4;

export interface LiveReceiver {
  scene: TabletopDocument | null;
  overlays: LiveOverlays;
  live: boolean;
  forcedCamera: LiveCamera | null;
  diceRolls: LiveDiceRollMessage[];
  dismissDiceRoll: (id: string) => void;
  registerMover: (mover: EntityMover | null) => void;
  reportCamera: (camera: LiveCamera) => void;
  reportPointer: (point: Point | null) => void;
}

export function useLiveReceiver(
  store: TabletopStore,
  remoteTabletopId?: string,
): LiveReceiver {
  const [scene, setScene] = useState<TabletopDocument | null>(null);
  const [overlays, setOverlays] = useState<LiveOverlays>(EMPTY_OVERLAYS);
  const [live, setLive] = useState(false);
  const [forcedCamera, setForcedCamera] = useState<LiveCamera | null>(null);
  const [diceRolls, setDiceRolls] = useState<LiveDiceRollMessage[]>([]);
  const diceRollTimersRef = useRef(new Map<string, number>());

  const dismissDiceRoll = useCallback((id: string) => {
    setDiceRolls((rolls) => rolls.filter((roll) => roll.id !== id));
    const timer = diceRollTimersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      diceRollTimersRef.current.delete(id);
    }
  }, []);

  const pushDiceRoll = useCallback((roll: LiveDiceRollMessage) => {
    setDiceRolls((rolls) => [roll, ...rolls].slice(0, MAX_VISIBLE_DICE_ROLLS));
    const timer = window.setTimeout(() => {
      diceRollTimersRef.current.delete(roll.id);
      setDiceRolls((rolls) => rolls.filter((item) => item.id !== roll.id));
    }, DICE_ROLL_TTL_MS);
    diceRollTimersRef.current.set(roll.id, timer);
  }, []);

  const sceneRef = useRef<TabletopDocument | null>(null);
  sceneRef.current = scene;

  const channelRef = useRef<LiveChannel | null>(null);
  const moverRef = useRef<EntityMover | null>(null);
  const pendingPositionsRef = useRef(
    new Map<string, { kind: "token" | "object"; x: number; y: number }>(),
  );
  const appliedRevisionRef = useRef(0);
  const appliedSequenceRef = useRef(0);
  const cameraRef = useRef<LiveCamera>({ x: 0, y: 0, scale: 0.6 });
  const registerMover = useCallback((mover: EntityMover | null) => {
    moverRef.current = mover;
    if (!mover) return;
    for (const [key, position] of pendingPositionsRef.current) {
      const id = key.slice(key.indexOf(":") + 1);
      if (position.kind === "token") {
        mover.moveToken(id, position.x, position.y);
      } else {
        mover.moveObject(id, position.x, position.y);
      }
    }
  }, []);

  const applyMove = useCallback(
    (
      kind: "token" | "object",
      id: string,
      x: number,
      y: number,
      final: boolean,
      sceneId: string,
      sequence: number,
    ) => {
      const current = sceneRef.current;
      if (current === null || current.activeSceneId !== sceneId) return;
      if (!final && sequence <= appliedSequenceRef.current) return;
      appliedSequenceRef.current = sequence;

      const key = `${kind}:${id}`;
      const moved =
        kind === "token"
          ? (moverRef.current?.moveToken(id, x, y) ?? false)
          : (moverRef.current?.moveObject(id, x, y) ?? false);

      if (moved && !final) {
        pendingPositionsRef.current.set(key, { kind, x, y });
        return;
      }

      pendingPositionsRef.current.delete(key);
      setScene((document) => {
        if (document === null) return document;
        if (kind === "token") {
          return {
            ...document,
            tokens: document.tokens.map((token) =>
              token.id === id ? { ...token, x, y } : token,
            ),
          };
        }
        return {
          ...document,
          objects: document.objects.map((object) =>
            object.id === id ? { ...object, x, y } : object,
          ),
        };
      });
    },
    [],
  );

  const reportCamera = useCallback((camera: LiveCamera) => {
    cameraRef.current = camera;
    channelRef.current?.post({
      type: "presence",
      connected: true,
      width: window.innerWidth,
      height: window.innerHeight,
      camera,
    });
  }, []);

  const pointerFrameRef = useRef<number | null>(null);
  const pendingPointerRef = useRef<Point | null>(null);
  const reportPointer = useCallback((point: Point | null) => {
    pendingPointerRef.current = point;
    if (pointerFrameRef.current !== null) return;
    pointerFrameRef.current = window.requestAnimationFrame(() => {
      pointerFrameRef.current = null;
      channelRef.current?.post({
        type: "player-pointer",
        point: pendingPointerRef.current,
      });
    });
  }, []);

  useEffect(() => {
    let active = true;
    const imageScope = liveImageScope(remoteTabletopId);

    const adoptSnapshot = (
      revision: number,
      rawScene: unknown,
      assets: LiveAssetMap | undefined,
    ) => {
      void liveSceneToDocument(
        rawScene as Parameters<typeof liveSceneToDocument>[0],
        imageScope,
        remoteTabletopId && assets
          ? { tabletopId: remoteTabletopId, assets }
          : undefined,
      )
        .then((document) => {
          if (!active || revision < appliedRevisionRef.current) return;
          appliedRevisionRef.current = revision;
          appliedSequenceRef.current = 0;
          pendingPositionsRef.current.clear();
          setScene(document);
          setLive(true);
        })
        .catch(() => undefined);
    };

    let snapshotReceived = false;
    const sayHello = () => channelRef.current?.post({ type: "hello" });

    const channel = openLiveChannel((message) => {
      if (!active) return;

      switch (message.type) {
        case "snapshot":
          snapshotReceived = true;
          adoptSnapshot(message.revision, message.scene, message.assets);
          setOverlays(message.overlays);
          return;

        case "token-move":
          applyMove(
            "token",
            message.id,
            message.x,
            message.y,
            message.final,
            message.sceneId,
            message.sequence,
          );
          setLive(true);
          return;

        case "object-move":
          applyMove(
            "object",
            message.id,
            message.x,
            message.y,
            message.final,
            message.sceneId,
            message.sequence,
          );
          setLive(true);
          return;

        case "overlay": {
          const current = sceneRef.current;
          if (
            message.sceneId !== "" &&
            current !== null &&
            current.activeSceneId !== message.sceneId
          ) {
            return;
          }
          setOverlays({
            measurement: message.measurement,
            fogStroke: message.fogStroke,
            drawStroke: message.drawStroke,
          });
          return;
        }

        case "camera":
          setForcedCamera(message.camera);
          return;

        case "dice-roll":
          pushDiceRoll(message);
          return;

        default:
          return;
      }
    }, {
      role: "player",
      remoteTabletopId,
      onRemoteReady: sayHello,
    });

    channelRef.current = channel;

    const announce = (connected: boolean) =>
      channel.post({
        type: "presence",
        connected,
        width: window.innerWidth,
        height: window.innerHeight,
        camera: cameraRef.current,
      });

    sayHello();
    announce(true);
    const heartbeat = window.setInterval(() => {
      announce(true);
      if (!snapshotReceived) sayHello();
    }, PRESENCE_HEARTBEAT_MS);
    const handlePageHide = () => announce(false);
    window.addEventListener("pagehide", handlePageHide);

    let polling = false;
    const loadFromStore = async () => {
      if (polling || sceneRef.current !== null) return;
      polling = true;
      try {
        const stored = await store.load();
        if (active && stored && sceneRef.current === null) {
          setScene(stored);
        }
      } finally {
        polling = false;
      }
    };
    void loadFromStore();
    const poll = window.setInterval(() => void loadFromStore(), STORE_POLL_MS);

    return () => {
      active = false;
      window.clearInterval(heartbeat);
      window.clearInterval(poll);
      window.removeEventListener("pagehide", handlePageHide);
      if (pointerFrameRef.current !== null) {
        window.cancelAnimationFrame(pointerFrameRef.current);
        pointerFrameRef.current = null;
      }
      announce(false);
      channel.post({ type: "player-pointer", point: null });
      channel.close();
      channelRef.current = null;
    };
  }, [applyMove, pushDiceRoll, remoteTabletopId, store]);

  useEffect(
    () => () => {
      for (const timer of diceRollTimersRef.current.values()) {
        window.clearTimeout(timer);
      }
    },
    [],
  );

  return {
    scene,
    overlays,
    live,
    forcedCamera,
    diceRolls,
    dismissDiceRoll,
    registerMover,
    reportCamera,
    reportPointer,
  };
}
