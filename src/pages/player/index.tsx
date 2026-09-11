import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/Button";
import { LuMaximize, LuX } from "react-icons/lu";
import { TabletopStage, type Viewport } from "@/components/TabletopStage";
import { useLiveReceiver } from "@/hooks/useLiveReceiver";
import { localTabletopStore, type TabletopStore } from "@/stores/tabletopStore";
import { usePerformanceMode } from "@/hooks/usePerformanceMode";
import "@/styles/player.css";

const NOOP = () => undefined;
const CHROME_IDLE_MS = 2_600;

export interface PlayerScreenProps {
  store?: TabletopStore;
  remoteTabletopId?: string;
  waitingHint?: string;
  exitAction?: ReactNode;
}

export function PlayerScreen({
  store = localTabletopStore,
  remoteTabletopId,
  waitingHint = "Abra a mesa na janela do mestre.",
  exitAction,
}: PlayerScreenProps = {}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [performanceMode] = usePerformanceMode();
  const {
    scene,
    overlays,
    live,
    forcedCamera,
    diceRolls,
    dismissDiceRoll,
    registerMover,
    reportCamera,
    reportPointer,
  } = useLiveReceiver(store, remoteTabletopId);

  const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, scale: 0.6 });
  const [fitRequest, setFitRequest] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [chromeVisible, setChromeVisible] = useState(true);

  const handleViewportChange = useCallback(
    (next: Viewport) => {
      setViewport(next);
      reportCamera(next);
    },
    [reportCamera],
  );

  useEffect(() => {
    if (!forcedCamera) return;
    setViewport({
      x: forcedCamera.x,
      y: forcedCamera.y,
      scale: forcedCamera.scale,
    });
  }, [forcedCamera]);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = scene ? `${scene.title} · Jogadores` : "Mester · Jogadores";
    return () => {
      document.title = previousTitle;
    };
  }, [scene]);

  useEffect(() => {
    const refit = () => setFitRequest((value) => value + 1);
    const syncFullscreen = () => {
      setFullscreen(document.fullscreenElement === hostRef.current);
      refit();
    };

    window.addEventListener("resize", refit);
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => {
      window.removeEventListener("resize", refit);
      document.removeEventListener("fullscreenchange", syncFullscreen);
    };
  }, []);

  useEffect(() => {
    let timer = 0;
    const wake = () => {
      setChromeVisible(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setChromeVisible(false), CHROME_IDLE_MS);
    };

    wake();
    window.addEventListener("pointermove", wake);
    window.addEventListener("keydown", wake);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("keydown", wake);
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }
    void hostRef.current?.requestFullscreen().catch(() => undefined);
  }, []);

  const visibleTokens = scene?.tokens ?? [];
  const visibleObjects = scene?.objects ?? [];

  return (
    <div
      ref={hostRef}
      className={`player-view${chromeVisible ? "" : " is-idle"}`}
      data-token-count={visibleTokens.length}
      data-object-count={visibleObjects.length}
      data-visible-object-count={visibleObjects.length}
      data-live={live ? "true" : "false"}
      data-document-updated-at={scene?.updatedAt ?? ""}
      data-visible-token-positions={visibleTokens
        .map((token) => `${token.id}:${token.x.toFixed(1)},${token.y.toFixed(1)}`)
        .join("|")}
      data-visible-object-positions={visibleObjects
        .map(
          (object) => `${object.id}:${object.x.toFixed(1)},${object.y.toFixed(1)}`,
        )
        .join("|")}
    >
      <div className="player-view-chrome">
        <div className="player-view-chrome-start">
          {exitAction ? <div className="player-exit">{exitAction}</div> : null}
          <span className={`player-live${live ? " is-live" : ""}`}>
            {live ? "Ao vivo" : "Aguardando"}
          </span>
        </div>
        <Button
          type="button"
          variant="outline"
          className="player-fullscreen"
          aria-label={fullscreen ? "Sair da tela cheia" : "Abrir em tela cheia"}
          onClick={toggleFullscreen}
        >
          {fullscreen ? <LuX size={18} /> : <LuMaximize size={18} />}
          <span>{fullscreen ? "Sair" : "Tela cheia"}</span>
        </Button>
      </div>

      {diceRolls.length > 0 ? (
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
                {roll.label ? (
                  <b className="player-dice-roll-name">{roll.label}</b>
                ) : null}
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
      ) : null}

      {scene ? (
        <TabletopStage
          document={scene}
          animationFps={performanceMode ? 24 : 60}
          performanceMode={performanceMode}
          measurementOverlay={overlays.measurement}
          fogPreviewOverlay={overlays.fogStroke}
          drawPreviewOverlay={overlays.drawStroke}
          onRegisterEntityMover={registerMover}
          tool="pan"
          brushSize={120}
          drawColor="#e2483d"
          drawSize={6}
          selectedTokenId={null}
          selectedObjectId={null}
          presentation
          viewport={viewport}
          fitRequest={fitRequest}
          fitMode="cover"
          onViewportChange={handleViewportChange}
          onSelectToken={NOOP}
          onSelectObject={NOOP}
          onAddToken={NOOP}
          onAddObject={NOOP}
          onUpdateToken={NOOP}
          onUpdateObject={NOOP}
          onAddFogStroke={NOOP}
          onAddDrawStroke={NOOP}
          onPointerWorldChange={reportPointer}
        />
      ) : (
        <div className="player-empty" role="status">
          <strong>Aguardando a mesa</strong>
          <span>{waitingHint}</span>
        </div>
      )}
    </div>
  );
}
