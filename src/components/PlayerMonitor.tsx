import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Button } from "@/components/ui/button";
import {
  CloseIcon,
  ExpandIcon,
  MinusIcon,
  PresentIcon,
  SparklesIcon,
} from "./Icons";
import { TabletopStage, type Viewport } from "./TabletopStage";
import type {
  LiveMeasurementOverlay,
  LivePlayerStatusMessage,
} from "../liveSync";
import type { DrawStroke, FogStroke, Point, TabletopDocument } from "../model";

interface PlayerMonitorProps {
  document: TabletopDocument;
  playerStatus: LivePlayerStatusMessage | null;
  measurementOverlay: LiveMeasurementOverlay | null;
  fogPreviewOverlay: FogStroke | null;
  drawPreviewOverlay: DrawStroke | null;
  performanceMode: boolean;
  subscribePlayerPointer: (
    listener: (point: Point | null) => void,
  ) => () => void;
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
const LIGHT_PREVIEW_FPS = 12;
const FULL_PREVIEW_FPS = 30;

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
  drawPreviewOverlay,
  performanceMode,
  subscribePlayerPointer,
  onClose,
  onOpenExternal,
}: PlayerMonitorProps) {
  const panelRef = useRef<HTMLElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const cursorRef = useRef<HTMLSpanElement | null>(null);
  const latestPointerRef = useRef<Point | null>(null);
  const viewportRef = useRef<Viewport>({ x: 0, y: 0, scale: 1 });
  const dragRef = useRef<{
    pointerId: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const latestDocumentRef = useRef(document);
  const latestMeasurementRef = useRef(measurementOverlay);
  const latestFogPreviewRef = useRef(fogPreviewOverlay);
  const latestDrawPreviewRef = useRef(drawPreviewOverlay);
  const latestPlayerStatusRef = useRef(playerStatus);
  const previewTimerRef = useRef<number | null>(null);
  const [position, setPosition] = useState<Position | null>(null);
  const [previewDocument, setPreviewDocument] = useState(document);
  const [previewMeasurement, setPreviewMeasurement] = useState(measurementOverlay);
  const [previewFog, setPreviewFog] = useState(fogPreviewOverlay);
  const [previewDraw, setPreviewDraw] = useState(drawPreviewOverlay);
  const [previewPlayerStatus, setPreviewPlayerStatus] = useState(playerStatus);
  const [previewSize, setPreviewSize] = useState<PreviewSize>({
    width: 400,
    height: 225,
  });
  const [minimized, setMinimized] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [fullQuality, setFullQuality] = useState(false);

  latestDocumentRef.current = document;
  latestMeasurementRef.current = measurementOverlay;
  latestFogPreviewRef.current = fogPreviewOverlay;
  latestDrawPreviewRef.current = drawPreviewOverlay;
  latestPlayerStatusRef.current = playerStatus;

  useEffect(() => {
    if (minimized) {
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
        previewTimerRef.current = null;
      }
      return;
    }
    if (previewTimerRef.current !== null) {
      return;
    }
    const fps = fullQuality ? FULL_PREVIEW_FPS : LIGHT_PREVIEW_FPS;
    previewTimerRef.current = window.setTimeout(() => {
      previewTimerRef.current = null;
      setPreviewDocument(latestDocumentRef.current);
      setPreviewMeasurement(latestMeasurementRef.current);
      setPreviewFog(latestFogPreviewRef.current);
      setPreviewDraw(latestDrawPreviewRef.current);
      setPreviewPlayerStatus(latestPlayerStatusRef.current);
    }, 1000 / fps);
  }, [
    document,
    drawPreviewOverlay,
    fogPreviewOverlay,
    fullQuality,
    measurementOverlay,
    minimized,
    playerStatus,
  ]);

  useEffect(
    () => () => {
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
        previewTimerRef.current = null;
      }
    },
    [],
  );

  useEffect(() => {
    if (!minimized) {
      setPreviewDocument(latestDocumentRef.current);
      setPreviewMeasurement(latestMeasurementRef.current);
      setPreviewFog(latestFogPreviewRef.current);
      setPreviewPlayerStatus(latestPlayerStatusRef.current);
    }
  }, [minimized]);

  useEffect(() => {
    const preview = previewRef.current;
    if (!preview || minimized) {
      return;
    }

    let frame: number | null = null;
    const updateSize = () => {
      const bounds = preview.getBoundingClientRect();
      const width = Math.max(1, Math.floor(bounds.width));
      const height = Math.max(1, Math.floor(bounds.height));
      setPreviewSize((current) =>
        current.width === width && current.height === height
          ? current
          : { width, height },
      );
    };
    const scheduleUpdate = () => {
      if (frame !== null) {
        return;
      }
      frame = window.requestAnimationFrame(() => {
        frame = null;
        updateSize();
      });
    };

    updateSize();
    const observer = new ResizeObserver(scheduleUpdate);
    observer.observe(preview);
    return () => {
      if (frame !== null) {
        window.cancelAnimationFrame(frame);
      }
      observer.disconnect();
    };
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
      previewPlayerStatus?.connected
        ? mirroredPlayerViewport(previewPlayerStatus, previewSize)
        : localCoverViewport(previewDocument, previewSize),
    [previewDocument, previewPlayerStatus, previewSize],
  );
  viewportRef.current = viewport;

  const positionCursor = useCallback((point: Point | null) => {
    latestPointerRef.current = point;
    const cursor = cursorRef.current;
    const preview = previewRef.current;
    if (!cursor || !preview || !point) {
      cursor?.classList.remove("is-visible");
      return;
    }

    const currentViewport = viewportRef.current;
    const x = currentViewport.x + point.x * currentViewport.scale;
    const y = currentViewport.y + point.y * currentViewport.scale;
    const visible =
      x >= 0 && y >= 0 && x <= preview.clientWidth && y <= preview.clientHeight;

    cursor.classList.toggle("is-visible", visible);
    cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }, []);

  useEffect(() => {
    if (minimized) {
      positionCursor(null);
      return;
    }
    return subscribePlayerPointer(positionCursor);
  }, [minimized, positionCursor, subscribePlayerPointer]);

  useEffect(() => {
    positionCursor(latestPointerRef.current);
  }, [minimized, positionCursor, viewport]);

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

  const stopDragging = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }, []);

  return (
    <section
      ref={panelRef}
      className={`player-monitor${minimized ? " is-minimized" : ""}${
        expanded ? " is-expanded" : ""
      }`}
      aria-label="Monitor dos jogadores"
      data-connected={playerStatus?.connected ? "true" : "false"}
      data-preview-mounted={minimized ? "false" : "true"}
      data-preview-fps={fullQuality ? FULL_PREVIEW_FPS : LIGHT_PREVIEW_FPS}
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
              <SparklesIcon size={16} />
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
            document={previewDocument}
            effects={fullQuality ? previewDocument.effects : []}
            animationFps={
              fullQuality
                ? performanceMode
                  ? 24
                  : 60
                : performanceMode
                  ? 8
                  : 12
            }
            autoFit={false}
            performanceMode={performanceMode || !fullQuality}
            measurementOverlay={previewMeasurement}
            fogPreviewOverlay={previewFog}
            drawPreviewOverlay={previewDraw}
            tool="pan"
            brushSize={120}
            drawColor="#ef4444"
            drawSize={6}
            selectedTokenId={null}
            selectedObjectId={null}
            presentation
            viewport={viewport}
            fitRequest={0}
            fitMode="cover"
            onViewportChange={NOOP}
            onSelectToken={NOOP}
            onSelectObject={NOOP}
            onAddToken={NOOP}
            onAddObject={NOOP}
            onUpdateToken={NOOP}
            onUpdateObject={NOOP}
            onAddFogStroke={NOOP}
            onAddDrawStroke={NOOP}
          />
          <span
            ref={cursorRef}
            className="player-monitor-cursor"
            aria-hidden="true"
          >
            <svg viewBox="0 0 18 24" focusable="false">
              <path d="M1.5 1.5v17.2l4.35-4.15 3.15 7.2 3.35-1.5-3.12-7.05h6.15L1.5 1.5Z" />
            </svg>
          </span>
          {!fullQuality && previewDocument.effects.length > 0 ? (
            <span className="player-monitor-quality">Prévia leve</span>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
