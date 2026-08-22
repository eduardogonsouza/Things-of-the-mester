import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConditionBadgesList } from "./components/ConditionBadges";
import { CloseIcon, ExpandIcon } from "./components/Icons";
import {
  TabletopStage,
  type EntityMover,
  type Viewport,
} from "./components/TabletopStage";
import {
  createLiveSyncChannel,
  type LiveDiceRollMessage,
  type LiveMeasurementOverlay,
  type LiveObjectMoveMessage,
  type LivePlayerPointerMessage,
  type LivePlayerStatusMessage,
  type LiveReadyMessage,
  type LiveSyncChannel,
  type LiveTokenMoveMessage,
  type LiveViewportMessage,
} from "./liveSync";
import { getSupabaseClient } from "./auth/supabaseClient";
import { createRemoteLiveChannel } from "./sync/realtimeLiveChannel";
import {
  normalizeImportedDocument,
  type DrawStroke,
  type FogStroke,
  type Point,
  type TabletopDocument,
} from "./model";
import {
  localTabletopStore,
  type TabletopStore,
} from "./stores/tabletopStore";
import { usePerformanceMode } from "./usePerformanceMode";

const POLLING_INTERVAL = 1_500;
const NOOP = () => undefined;

function readStateDocument(message: unknown): unknown | null {
  if (
    typeof message !== "object" ||
    message === null ||
    !("type" in message) ||
    message.type !== "state" ||
    !("document" in message)
  ) {
    return null;
  }

  const document = message.document;
  if (
    typeof document !== "object" ||
    document === null ||
    !("version" in document) ||
    (document.version !== 1 && document.version !== 2)
  ) {
    return null;
  }

  return document;
}

function readMoveEnvelope(message: object): {
  sceneId?: string;
  sequence?: number;
  final?: boolean;
} {
  const envelope: { sceneId?: string; sequence?: number; final?: boolean } = {};

  if (
    "sceneId" in message &&
    typeof message.sceneId === "string" &&
    message.sceneId.length > 0
  ) {
    envelope.sceneId = message.sceneId;
  }
  if (
    "sequence" in message &&
    typeof message.sequence === "number" &&
    Number.isFinite(message.sequence)
  ) {
    envelope.sequence = message.sequence;
  }
  if ("final" in message && typeof message.final === "boolean") {
    envelope.final = message.final;
  }

  return envelope;
}

function readObjectMoveMessage(message: unknown): LiveObjectMoveMessage | null {
  if (
    typeof message !== "object" ||
    message === null ||
    !("type" in message) ||
    message.type !== "object-move" ||
    !("objectId" in message) ||
    typeof message.objectId !== "string" ||
    message.objectId.trim().length === 0 ||
    !("x" in message) ||
    typeof message.x !== "number" ||
    !Number.isFinite(message.x) ||
    !("y" in message) ||
    typeof message.y !== "number" ||
    !Number.isFinite(message.y)
  ) {
    return null;
  }

  return {
    type: "object-move",
    objectId: message.objectId,
    x: message.x,
    y: message.y,
    ...readMoveEnvelope(message),
  };
}

function readTokenMoveMessage(message: unknown): LiveTokenMoveMessage | null {
  if (
    typeof message !== "object" ||
    message === null ||
    !("type" in message) ||
    message.type !== "token-move" ||
    !("tokenId" in message) ||
    typeof message.tokenId !== "string" ||
    message.tokenId.trim().length === 0 ||
    !("x" in message) ||
    typeof message.x !== "number" ||
    !Number.isFinite(message.x) ||
    !("y" in message) ||
    typeof message.y !== "number" ||
    !Number.isFinite(message.y)
  ) {
    return null;
  }

  return {
    type: "token-move",
    tokenId: message.tokenId,
    x: message.x,
    y: message.y,
    ...readMoveEnvelope(message),
  };
}

function readViewportMessage(message: unknown): LiveViewportMessage | null {
  if (
    typeof message !== "object" ||
    message === null ||
    !("type" in message) ||
    message.type !== "viewport" ||
    !("x" in message) ||
    typeof message.x !== "number" ||
    !Number.isFinite(message.x) ||
    !("y" in message) ||
    typeof message.y !== "number" ||
    !Number.isFinite(message.y) ||
    !("scale" in message) ||
    typeof message.scale !== "number" ||
    !Number.isFinite(message.scale)
  ) {
    return null;
  }

  return {
    type: "viewport",
    x: message.x,
    y: message.y,
    scale: message.scale,
  };
}

function readDiceRollMessage(message: unknown): LiveDiceRollMessage | null {
  if (
    typeof message !== "object" ||
    message === null ||
    !("type" in message) ||
    message.type !== "dice-roll" ||
    !("id" in message) ||
    typeof message.id !== "string" ||
    !("die" in message) ||
    typeof message.die !== "string" ||
    !("count" in message) ||
    typeof message.count !== "number" ||
    !("modifier" in message) ||
    typeof message.modifier !== "number" ||
    !("rolls" in message) ||
    !Array.isArray(message.rolls) ||
    !message.rolls.every((value) => typeof value === "number") ||
    !("total" in message) ||
    typeof message.total !== "number"
  ) {
    return null;
  }

  return {
    type: "dice-roll",
    id: message.id,
    die: message.die,
    count: message.count,
    modifier: message.modifier,
    rolls: message.rolls as number[],
    total: message.total,
  };
}

function newerDocument(
  current: TabletopDocument | null,
  candidate: TabletopDocument,
): TabletopDocument {
  if (
    current &&
    Date.parse(current.updatedAt) >= Date.parse(candidate.updatedAt)
  ) {
    return current;
  }

  return candidate;
}

function withinWorld(
  current: TabletopDocument,
  x: number,
  y: number,
): boolean {
  return (
    x >= 0 && y >= 0 && x <= current.world.width && y <= current.world.height
  );
}

export interface PlayerViewProps {
  store?: TabletopStore;
  remoteTabletopId?: string;
}

export function PlayerView({
  store = localTabletopStore,
  remoteTabletopId,
}: PlayerViewProps = {}) {
  const viewRef = useRef<HTMLDivElement | null>(null);
  const channelRef = useRef<LiveSyncChannel | null>(null);
  const pointerFrameRef = useRef<number | null>(null);
  const pendingPointerRef = useRef<Point | null>(null);
  const [tabletop, setTabletop] = useState<TabletopDocument | null>(null);
  const [live, setLive] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [measurementOverlay, setMeasurementOverlay] =
    useState<LiveMeasurementOverlay | null>(null);
  const [fogPreviewOverlay, setFogPreviewOverlay] = useState<FogStroke | null>(
    null,
  );
  const [drawPreviewOverlay, setDrawPreviewOverlay] =
    useState<DrawStroke | null>(null);
  const [diceRolls, setDiceRolls] = useState<LiveDiceRollMessage[]>([]);
  const [performanceMode] = usePerformanceMode();
  const [viewport, setViewport] = useState<Viewport>({
    x: 0,
    y: 0,
    scale: 0.6,
  });
  const [fitRequest, setFitRequest] = useState(0);
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  const tabletopRef = useRef(tabletop);
  tabletopRef.current = tabletop;

  const entityMoverRef = useRef<EntityMover | null>(null);
  const pendingTokenPositionsRef = useRef(new Map<string, Point>());
  const pendingObjectPositionsRef = useRef(new Map<string, Point>());
  const lastSequenceRef = useRef(0);

  const registerEntityMover = useCallback((mover: EntityMover | null) => {
    entityMoverRef.current = mover;
  }, []);

  const diagnosticsFrameRef = useRef<number | null>(null);
  const scheduleLivePositionDiagnostics = useCallback(() => {
    if (!import.meta.env.DEV || diagnosticsFrameRef.current !== null) {
      return;
    }

    diagnosticsFrameRef.current = window.requestAnimationFrame(() => {
      diagnosticsFrameRef.current = null;
      const host = viewRef.current;
      const current = tabletopRef.current;
      if (!host || !current) {
        return;
      }

      const tokenPositions = current.tokens
        .filter((token) => token.visible)
        .map((token) => {
          const live = pendingTokenPositionsRef.current.get(token.id) ?? token;
          return `${token.id}:${live.x.toFixed(1)},${live.y.toFixed(1)}`;
        })
        .join("|");
      const objectPositions = current.objects
        .filter((object) => object.visible)
        .map((object) => {
          const live =
            pendingObjectPositionsRef.current.get(object.id) ?? object;
          return `${object.id}:${live.x.toFixed(1)},${live.y.toFixed(1)}`;
        })
        .join("|");

      host.setAttribute("data-visible-token-positions", tokenPositions);
      host.setAttribute("data-visible-object-positions", objectPositions);
    });
  }, []);

  useEffect(
    () => () => {
      if (diagnosticsFrameRef.current !== null) {
        window.cancelAnimationFrame(diagnosticsFrameRef.current);
      }
    },
    [],
  );

  const acceptsDelta = useCallback(
    (delta: { sceneId?: string; sequence?: number; final?: boolean }): boolean => {
      const current = tabletopRef.current;
      if (current === null) {
        return false;
      }

      if (delta.sceneId !== undefined && delta.sceneId !== current.activeSceneId) {
        return false;
      }

      if (delta.sequence !== undefined) {
        if (delta.sequence <= lastSequenceRef.current && !delta.final) {
          return false;
        }
        lastSequenceRef.current = delta.sequence;
      }

      return true;
    },
    [],
  );

  const applyTokenDelta = useCallback(
    (move: LiveTokenMoveMessage) => {
      const current = tabletopRef.current;
      if (
        current === null ||
        !withinWorld(current, move.x, move.y) ||
        !current.tokens.some((token) => token.id === move.tokenId) ||
        !acceptsDelta(move)
      ) {
        return;
      }

      const position = { x: move.x, y: move.y };
      const applied =
        entityMoverRef.current?.moveToken(move.tokenId, move.x, move.y) ?? false;

      if (applied && !move.final) {
        pendingTokenPositionsRef.current.set(move.tokenId, position);
        scheduleLivePositionDiagnostics();
        return;
      }

      pendingTokenPositionsRef.current.delete(move.tokenId);
      setTabletop((document) =>
        document === null
          ? document
          : {
              ...document,
              tokens: document.tokens.map((token) =>
                token.id === move.tokenId ? { ...token, ...position } : token,
              ),
            },
      );
    },
    [acceptsDelta, scheduleLivePositionDiagnostics],
  );

  const applyObjectDelta = useCallback(
    (move: LiveObjectMoveMessage) => {
      const current = tabletopRef.current;
      if (
        current === null ||
        !withinWorld(current, move.x, move.y) ||
        !current.objects.some((object) => object.id === move.objectId) ||
        !acceptsDelta(move)
      ) {
        return;
      }

      const position = { x: move.x, y: move.y };
      const applied =
        entityMoverRef.current?.moveObject(move.objectId, move.x, move.y) ??
        false;

      if (applied && !move.final) {
        pendingObjectPositionsRef.current.set(move.objectId, position);
        scheduleLivePositionDiagnostics();
        return;
      }

      pendingObjectPositionsRef.current.delete(move.objectId);
      setTabletop((document) =>
        document === null
          ? document
          : {
              ...document,
              objects: document.objects.map((object) =>
                object.id === move.objectId ? { ...object, ...position } : object,
              ),
            },
      );
    },
    [acceptsDelta, scheduleLivePositionDiagnostics],
  );

  useEffect(() => {
    const mover = entityMoverRef.current;
    if (!mover) {
      return;
    }
    for (const [tokenId, position] of pendingTokenPositionsRef.current) {
      mover.moveToken(tokenId, position.x, position.y);
    }
    for (const [objectId, position] of pendingObjectPositionsRef.current) {
      mover.moveObject(objectId, position.x, position.y);
    }
  });

  const adoptAuthoritativeState = useCallback(() => {
    pendingTokenPositionsRef.current.clear();
    pendingObjectPositionsRef.current.clear();
    lastSequenceRef.current = 0;
  }, []);

  const diceRollTimersRef = useRef(new Map<string, number>());

  const dismissDiceRoll = useCallback((id: string) => {
    setDiceRolls((prev) => prev.filter((roll) => roll.id !== id));
    const timer = diceRollTimersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      diceRollTimersRef.current.delete(id);
    }
  }, []);

  const pushDiceRoll = useCallback((roll: LiveDiceRollMessage) => {
    setDiceRolls((prev) => [roll, ...prev].slice(0, 4));
    const timer = window.setTimeout(() => {
      diceRollTimersRef.current.delete(roll.id);
      setDiceRolls((prev) => prev.filter((item) => item.id !== roll.id));
    }, 6_000);
    diceRollTimersRef.current.set(roll.id, timer);
  }, []);

  useEffect(
    () => () => {
      for (const timer of diceRollTimersRef.current.values()) {
        window.clearTimeout(timer);
      }
    },
    [],
  );

  const publishPlayerPointer = useCallback((point: Point | null) => {
    pendingPointerRef.current = point;
    if (pointerFrameRef.current !== null) {
      return;
    }

    pointerFrameRef.current = window.requestAnimationFrame(() => {
      pointerFrameRef.current = null;
      const channel = channelRef.current;
      if (!channel) {
        return;
      }

      const message: LivePlayerPointerMessage = {
        type: "player-pointer",
        point: pendingPointerRef.current,
      };
      channel.postMessage(message);
    });
  }, []);

  useEffect(
    () => () => {
      if (pointerFrameRef.current !== null) {
        window.cancelAnimationFrame(pointerFrameRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Mester · Jogadores";

    return () => {
      document.title = previousTitle;
    };
  }, []);

  useEffect(() => {
    let active = true;
    let polling = false;
    const supabase = remoteTabletopId ? getSupabaseClient() : null;
    const channel =
      remoteTabletopId && supabase
        ? createRemoteLiveChannel(supabase, remoteTabletopId)
        : createLiveSyncChannel();
    channelRef.current = channel;

    const postPlayerStatus = (connected: boolean) => {
      if (!channel) {
        return;
      }

      const status: LivePlayerStatusMessage = {
        type: "player-status",
        connected,
        width: window.innerWidth,
        height: window.innerHeight,
        viewport: viewportRef.current,
      };
      channel.postMessage(status);
    };

    const applyStoredDocument = async () => {
      if (polling) {
        return;
      }

      polling = true;
      try {
        const stored = await store.load();
        if (active && stored) {
          setTabletop((current) => newerDocument(current, stored));
          if (!channel) {
            setLive(true);
          }
        }
      } finally {
        polling = false;
      }
    };

    if (channel) {
      channel.onmessage = (event: MessageEvent<unknown>) => {
        if (
          typeof event.data === "object" &&
          event.data !== null &&
          "type" in event.data &&
          event.data.type === "overlay" &&
          "measurement" in event.data &&
          "fogStroke" in event.data &&
          "drawStroke" in event.data
        ) {
          setMeasurementOverlay(
            event.data.measurement as LiveMeasurementOverlay | null,
          );
          setFogPreviewOverlay(event.data.fogStroke as FogStroke | null);
          setDrawPreviewOverlay(event.data.drawStroke as DrawStroke | null);
          return;
        }

        const diceRoll = readDiceRollMessage(event.data);
        if (diceRoll !== null) {
          pushDiceRoll(diceRoll);
          return;
        }

        const rawDocument = readStateDocument(event.data);
        if (!active) {
          return;
        }

        if (rawDocument !== null) {
          const normalized = normalizeImportedDocument(rawDocument);
          adoptAuthoritativeState();
          setTabletop(normalized);
          setLive(true);
          return;
        }

        const move = readTokenMoveMessage(event.data);
        if (move !== null) {
          applyTokenDelta(move);
          setLive(true);
          return;
        }

        const objectMove = readObjectMoveMessage(event.data);
        if (objectMove !== null) {
          applyObjectDelta(objectMove);
          setLive(true);
          return;
        }

        const viewportMove = readViewportMessage(event.data);
        if (viewportMove !== null) {
          setViewport({
            x: viewportMove.x,
            y: viewportMove.y,
            scale: viewportMove.scale,
          });
          return;
        }
      };

      const readyMessage: LiveReadyMessage = { type: "ready" };
      channel.postMessage(readyMessage);
      postPlayerStatus(true);
    }

    void applyStoredDocument();
    const pollingTimer = channel
      ? null
      : window.setInterval(
          () => void applyStoredDocument(),
          POLLING_INTERVAL,
        );
    const presenceTimer = window.setInterval(
      () => postPlayerStatus(true),
      4_000,
    );
    const handlePageHide = () => postPlayerStatus(false);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      active = false;
      if (pollingTimer !== null) {
        window.clearInterval(pollingTimer);
      }
      window.clearInterval(presenceTimer);
      window.removeEventListener("pagehide", handlePageHide);
      if (channel) {
        postPlayerStatus(false);
        channel.onmessage = null;
        channel.close();
      }
      channelRef.current = null;
    };
  }, [store, pushDiceRoll, remoteTabletopId]);

  useEffect(() => {
    const channel = channelRef.current;
    if (!channel) {
      return;
    }

    const status: LivePlayerStatusMessage = {
      type: "player-status",
      connected: true,
      width: window.innerWidth,
      height: window.innerHeight,
      viewport,
    };
    channel.postMessage(status);
  }, [viewport]);

  useEffect(() => {
    const handleResize = () => setFitRequest((value) => value + 1);
    const handleFullscreenChange = () => {
      setFullscreen(document.fullscreenElement === viewRef.current);
      handleResize();
    };

    window.addEventListener("resize", handleResize);
    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }

    void viewRef.current?.requestFullscreen().catch(() => undefined);
  }, []);

  return (
    <div
      ref={viewRef}
      className="player-view"
      data-token-count={tabletop?.tokens.length ?? 0}
      data-object-count={tabletop?.objects.length ?? 0}
      data-visible-object-count={
        tabletop?.objects.filter((object) => object.visible).length ?? 0
      }
      data-visible-object-positions={
        tabletop?.objects
          .filter((object) => object.visible)
          .map(
            (object) =>
              `${object.id}:${object.x.toFixed(1)},${object.y.toFixed(1)}`,
          )
          .join("|") ?? ""
      }
      data-document-updated-at={tabletop?.updatedAt ?? ""}
      data-visible-token-positions={
        tabletop?.tokens
          .filter((token) => token.visible)
          .map(
            (token) =>
              `${token.id}:${token.x.toFixed(1)},${token.y.toFixed(1)}`,
          )
          .join("|") ?? ""
      }
    >
      <div className="player-view-chrome">
        <div className="player-brand">
          <strong>{tabletop?.title ?? "Mester"}</strong>
          <span>VISÃO DOS JOGADORES</span>
        </div>
        <span className={`player-live${live ? " is-live" : ""}`}>
          {live ? "Ao vivo" : "Aguardando"}
        </span>
        <Button
          type="button"
          variant="outline"
          className="player-fullscreen"
          aria-label={fullscreen ? "Sair da tela cheia" : "Abrir em tela cheia"}
          onClick={toggleFullscreen}
        >
          {fullscreen ? <CloseIcon size={18} /> : <ExpandIcon size={18} />}
          <span>{fullscreen ? "Sair" : "Tela cheia"}</span>
        </Button>
      </div>

      {tabletop && tabletop.initiative.combatants.length > 0 ? (
        <div className="player-initiative" role="status">
          <div className="player-initiative-header">
            <span>ORDEM DE COMBATE</span>
            <span className="player-initiative-round">
              Rodada {tabletop.initiative.round}
            </span>
          </div>
          <ol className="player-initiative-list">
            {tabletop.initiative.combatants.map((combatant, index) => {
              const isCurrentTurn =
                index === tabletop.initiative.currentTurnIndex;
              return (
                <li
                  key={combatant.id}
                  className={`player-initiative-item${
                    isCurrentTurn ? " is-active-turn" : ""
                  }`}
                >
                  <span
                    className="player-initiative-dot"
                    style={{ backgroundColor: combatant.color ?? "#7a8698" }}
                  />
                  <span className="player-initiative-name">
                    {combatant.name}
                  </span>
                  {combatant.hp && (
                    <span className="player-initiative-hp">
                      {combatant.hp.current}/{combatant.hp.max}
                    </span>
                  )}
                  {combatant.conditions && combatant.conditions.length > 0 && (
                    <ConditionBadgesList conditions={combatant.conditions} />
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}

      {diceRolls.length > 0 && (
        <div className="player-dice-rolls">
          {diceRolls.map((roll) => (
            <button
              key={roll.id}
              type="button"
              className="player-dice-roll"
              onClick={() => dismissDiceRoll(roll.id)}
              title="Dispensar"
            >
              <span className="player-dice-roll-label">
                {roll.count > 1 ? roll.count : ""}
                {roll.die.toUpperCase()}
                {roll.modifier !== 0
                  ? ` ${roll.modifier > 0 ? "+" : ""}${roll.modifier}`
                  : ""}
              </span>
              <span className="player-dice-roll-total">{roll.total}</span>
            </button>
          ))}
        </div>
      )}

      {tabletop ? (
        <TabletopStage
          document={tabletop}
          animationFps={performanceMode ? 24 : 60}
          performanceMode={performanceMode}
          measurementOverlay={measurementOverlay}
          fogPreviewOverlay={fogPreviewOverlay}
          drawPreviewOverlay={drawPreviewOverlay}
          onRegisterEntityMover={registerEntityMover}
          tool="pan"
          brushSize={120}
          drawColor="#ef4444"
          drawSize={6}
          selectedTokenId={null}
          selectedObjectId={null}
          presentation
          viewport={viewport}
          fitRequest={fitRequest}
          fitMode="cover"
          onViewportChange={setViewport}
          onSelectToken={NOOP}
          onSelectObject={NOOP}
          onAddToken={NOOP}
          onAddObject={NOOP}
          onUpdateToken={NOOP}
          onUpdateObject={NOOP}
          onAddFogStroke={NOOP}
          onAddDrawStroke={NOOP}
          onPointerWorldChange={publishPlayerPointer}
        />
      ) : (
        <div className="player-empty" role="status">
          <strong>Aguardando a mesa</strong>
          <span>Abra a mesa no painel do mestre.</span>
        </div>
      )}
    </div>
  );
}
