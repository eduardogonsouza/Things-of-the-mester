import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CloseIcon,
  ExpandIcon,
  MinusIcon,
  PresentIcon,
} from "./Icons";
import { TabletopStage, type Viewport } from "./TabletopStage";
import type {
  LiveMeasurementOverlay,
  LivePlayerStatusMessage,
} from "../liveSync";
import type { FogStroke, TabletopDocument } from "../model";

interface PlayerMonitorProps {
  document: TabletopDocument;
  playerStatus: LivePlayerStatusMessage | null;
  measurementOverlay: LiveMeasurementOverlay | null;
  fogPreviewOverlay: FogStroke | null;
  performanceMode: boolean;
  onClose: () => void;
  onOpenExternal: () => void;
}

interface Position {
  x: number;
  y: number;
}

interface PreviewSize {
  width: number;
  height: number;
}

const NOOP = () => undefined;

function localCoverViewport(
  document: TabletopDocument,
  size: PreviewSize,
): Viewport {
  const scale = Math.max(
    size.width / document.world.width,
    size.height / document.world.height,
  );

  return {
    scale,
    x: (size.width - document.world.width * scale) / 2,
    y: (size.height - document.world.height * scale) / 2,
  };
}

function mirroredPlayerViewport(
  status: LivePlayerStatusMessage,
  size: PreviewSize,
): Viewport {
  const playerWidth = Math.max(1, status.width);
  const playerHeight = Math.max(1, status.height);
  const ratio = Math.min(size.width / playerWidth, size.height / playerHeight);
  const offsetX = (size.width - playerWidth * ratio) / 2;
  const offsetY = (size.height - playerHeight * ratio) / 2;

  return {
    scale: status.viewport.scale * ratio,
    x: offsetX + status.viewport.x * ratio,
    y: offsetY + status.viewport.y * ratio,
  };
}

export function PlayerMonitor({
  document,
  playerStatus,
  measurementOverlay,
  fogPreviewOverlay,
  performanceMode,
  onClose,
  onOpenExternal,
}: PlayerMonitorProps) {
  const panelRef = useRef<HTMLElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const [position, setPosition] = useState<Position | null>(null);
  const [previewSize, setPreviewSize] = useState<PreviewSize>({
    width: 400,
    height: 225,
  });
  const [minimized, setMinimized] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [fullQuality, setFullQuality] = useState(false);

  useEffect(() => {
    const preview = previewRef.current;
    if (!preview || minimized) {
      return;
    }

    const updateSize = () => {
      const bounds = preview.getBoundingClientRect();
      setPreviewSize({
        width: Math.max(1, Math.floor(bounds.width)),
        height: Math.max(1, Math.floor(bounds.height)),
      });
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(preview);
    return () => observer.disconnect();
  }, [expanded, minimized]);

  useEffect(() => {
    const keepInsideViewport = () => {
      const panel = panelRef.current;
      if (!panel || !position || expanded) {
        return;
      }

      const bounds = panel.getBoundingClientRect();
      setPosition({
        x: Math.min(
          Math.max(8, position.x),
          Math.max(8, window.innerWidth - bounds.width - 8),
        ),
        y: Math.min(
          Math.max(8, position.y),
          Math.max(8, window.innerHeight - bounds.height - 8),
        ),
      });
    };

    window.addEventListener("resize", keepInsideViewport);
    return () => window.removeEventListener("resize", keepInsideViewport);
  }, [expanded, position]);

  const viewport = useMemo(
    () =>
      playerStatus?.connected
        ? mirroredPlayerViewport(playerStatus, previewSize)
        : localCoverViewport(document, previewSize),
    [document, playerStatus, previewSize],
  );

  const startDragging = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (
        expanded ||
        event.button !== 0 ||
        (event.target as HTMLElement).closest("button")
      ) {
        return;
      }

      const panel = panelRef.current;
      if (!panel) {
        return;
      }

      const bounds = panel.getBoundingClientRect();
      dragRef.current = {
        pointerId: event.pointerId,
        offsetX: event.clientX - bounds.left,
        offsetY: event.clientY - bounds.top,
      };
      setPosition({ x: bounds.left, y: bounds.top });
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    [expanded],
  );

  const drag = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    const dragState = dragRef.current;
    const panel = panelRef.current;
    if (!dragState || !panel || dragState.pointerId !== event.pointerId) {
      return;
    }

    const bounds = panel.getBoundingClientRect();
    setPosition({
      x: Math.min(
        Math.max(8, event.clientX - dragState.offsetX),
        Math.max(8, window.innerWidth - bounds.width - 8),
      ),
      y: Math.min(
        Math.max(8, event.clientY - dragState.offsetY),
        Math.max(8, window.innerHeight - bounds.height - 8),
      ),
    });
  }, []);

  const stopDragging = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (dragRef.current?.pointerId === event.pointerId) {
        dragRef.current = null;
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    },
    [],
  );

  return (
    <section
      ref={panelRef}
      className={`player-monitor${minimized ? " is-minimized" : ""}${
        expanded ? " is-expanded" : ""
      }`}
      aria-label="Monitor dos jogadores"
      data-connected={playerStatus?.connected ? "true" : "false"}
      style={
        position && !expanded
          ? { left: position.x, top: position.y, right: "auto", bottom: "auto" }
          : undefined
      }
    >
      <header
        className="player-monitor-header"
        onPointerDown={startDragging}
        onPointerMove={drag}
        onPointerUp={stopDragging}
        onPointerCancel={stopDragging}
      >
        <div className="player-monitor-heading">
          <strong>Monitor dos jogadores</strong>
          <span
            className={`player-monitor-status${
              playerStatus?.connected ? " is-live" : ""
            }`}
          >
            {playerStatus?.connected ? "Ao vivo" : "Prévia local"}
          </span>
        </div>

        <div className="player-monitor-actions">
          {!minimized ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className={fullQuality ? "is-active" : ""}
              aria-label={
                fullQuality
                  ? "Usar modo leve no monitor"
                  : "Usar qualidade total no monitor"
              }
              title={fullQuality ? "Modo leve" : "Qualidade total"}
              onClick={() => setFullQuality((quality) => !quality)}
            >
              <Sparkles size={14} />
            </Button>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="Abrir tela dos jogadores"
            title="Abrir em outra tela"
            onClick={onOpenExternal}
          >
            <PresentIcon size={15} />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={minimized ? "Restaurar monitor" : "Minimizar monitor"}
            title={minimized ? "Restaurar" : "Minimizar"}
            onClick={() => {
              setMinimized((value) => !value);
              setExpanded(false);
            }}
          >
            {minimized ? <ExpandIcon size={14} /> : <MinusIcon size={14} />}
          </Button>
          {!minimized ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={expanded ? "Reduzir monitor" : "Ampliar monitor"}
              title={expanded ? "Reduzir" : "Ampliar"}
              onClick={() => setExpanded((value) => !value)}
            >
              <ExpandIcon size={14} />
            </Button>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="Fechar monitor dos jogadores"
            title="Fechar"
            onClick={onClose}
          >
            <CloseIcon size={14} />
          </Button>
        </div>
      </header>

      {!minimized ? (
        <div ref={previewRef} className="player-monitor-preview">
          <TabletopStage
            document={document}
            effects={fullQuality ? document.effects : []}
            animationFps={
              fullQuality ? (performanceMode ? 24 : 60) : performanceMode ? 8 : 12
            }
            autoFit={false}
            performanceMode={performanceMode || !fullQuality}
            measurementOverlay={measurementOverlay}
            fogPreviewOverlay={fogPreviewOverlay}
            tool="pan"
            brushSize={120}
            selectedTokenId={null}
            presentation
            viewport={viewport}
            fitRequest={0}
            fitMode="cover"
            onViewportChange={NOOP}
            onSelectToken={NOOP}
            onAddToken={NOOP}
            onUpdateToken={NOOP}
            onAddFogStroke={NOOP}
          />
          {!fullQuality && document.effects.length > 0 ? (
            <span className="player-monitor-quality">Prévia leve</span>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
