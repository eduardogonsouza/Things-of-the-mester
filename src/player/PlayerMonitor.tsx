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
} from "../components/Icons";
import {
  TabletopStage,
  type EntityMover,
  type Viewport,
} from "../components/TabletopStage";
import type { PlayerPresence } from "../live/useLiveBroadcaster";
import type { LiveOverlays } from "../live/protocol";
import {
  projectSceneForPlayers,
  type Point,
  type TabletopDocument,
} from "../model";
import "./player.css";

const NOOP = () => undefined;
const LIGHT_FPS = 10;
const FULL_FPS = 30;
const MONITOR_PIXEL_RATIO = 1;
const EDGE_GAP = 8;
const DEFAULT_WIDTH = 400;
const MIN_WIDTH = 240;
const MAX_WIDTH = 900;

interface PlayerMonitorProps {
  document: TabletopDocument;
  presence: PlayerPresence | null;
  overlays: LiveOverlays;
  performanceMode: boolean;
  subscribeMasterPointer: (
    listener: (point: Point | null) => void,
  ) => () => void;
  registerMover: (mover: EntityMover | null) => void;
  onClose: () => void;
  onOpenExternal: () => void;
}

interface Size {
  width: number;
  height: number;
}

function coverViewport(document: TabletopDocument, size: Size): Viewport {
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

function mirroredViewport(presence: PlayerPresence, size: Size): Viewport {
  const playerWidth = Math.max(1, presence.width);
  const playerHeight = Math.max(1, presence.height);
  const ratio = Math.min(size.width / playerWidth, size.height / playerHeight);
  return {
    scale: presence.camera.scale * ratio,
    x: (size.width - playerWidth * ratio) / 2 + presence.camera.x * ratio,
    y: (size.height - playerHeight * ratio) / 2 + presence.camera.y * ratio,
  };
}

export function PlayerMonitor({
  document,
  presence,
  overlays,
  performanceMode,
  subscribeMasterPointer,
  registerMover,
  onClose,
  onOpenExternal,
}: PlayerMonitorProps) {
  const panelRef = useRef<HTMLElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const cursorRef = useRef<HTMLSpanElement | null>(null);

  const [minimized, setMinimized] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [fullQuality, setFullQuality] = useState(false);
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [previewSize, setPreviewSize] = useState<Size>({
    width: 400,
    height: 225,
  });

  const projected = useMemo(
    () => projectSceneForPlayers(document),
    [document],
  );

  const latestRef = useRef({ projected, overlays, presence });
  latestRef.current = { projected, overlays, presence };

  const [frame, setFrame] = useState(() => latestRef.current);

  const active = !minimized;

  useEffect(() => {
    if (!active) return;
    const fps = fullQuality ? FULL_FPS : LIGHT_FPS;
    const timer = window.setInterval(() => {
      setFrame((current) =>
        current.projected === latestRef.current.projected &&
        current.overlays === latestRef.current.overlays &&
        current.presence === latestRef.current.presence
          ? current
          : { ...latestRef.current },
      );
    }, 1000 / fps);
    return () => window.clearInterval(timer);
  }, [active, fullQuality]);

  useEffect(() => {
    if (active) setFrame({ ...latestRef.current });
  }, [active]);

  useEffect(() => {
    const preview = previewRef.current;
    if (!preview || !active) return;

    const observer = new ResizeObserver(() => {
      const bounds = preview.getBoundingClientRect();
      const width = Math.max(1, Math.floor(bounds.width));
      const height = Math.max(1, Math.floor(bounds.height));
      setPreviewSize((current) =>
        current.width === width && current.height === height
          ? current
          : { width, height },
      );
    });
    observer.observe(preview);
    return () => observer.disconnect();
  }, [active, expanded]);

  const viewport = useMemo(
    () =>
      frame.presence
        ? mirroredViewport(frame.presence, previewSize)
        : coverViewport(frame.projected, previewSize),
    [frame.presence, frame.projected, previewSize],
  );
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;

  const pointerRef = useRef<Point | null>(null);
  const placeCursor = useCallback((point: Point | null) => {
    pointerRef.current = point;
    const cursor = cursorRef.current;
    const preview = previewRef.current;

    if (!cursor || !preview || !point) {
      cursor?.classList.remove("is-visible");
      return;
    }

    const camera = viewportRef.current;
    const x = camera.x + point.x * camera.scale;
    const y = camera.y + point.y * camera.scale;
    const inside =
      x >= 0 && y >= 0 && x <= preview.clientWidth && y <= preview.clientHeight;
    cursor.classList.toggle("is-visible", inside);
    cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }, []);

  useEffect(() => {
    if (!active) {
      placeCursor(null);
      return;
    }
    return subscribeMasterPointer(placeCursor);
  }, [active, placeCursor, subscribeMasterPointer]);

  useEffect(() => {
    placeCursor(pointerRef.current);
  }, [placeCursor, viewport]);

  const dragRef = useRef<{
    pointerId: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const resizeRef = useRef<{
    pointerId: number;
    startX: number;
    startWidth: number;
    leftEdge: number;
    topEdge: number;
  } | null>(null);

  const headerHeight = () =>
    panelRef.current?.firstElementChild?.getBoundingClientRect().height ?? 34;

  const clampWidth = useCallback((value: number) => {
    const roomForHeight =
      ((window.innerHeight - EDGE_GAP * 2 - headerHeight()) * 16) / 9;
    const widest = Math.min(
      MAX_WIDTH,
      window.innerWidth - EDGE_GAP * 2,
      roomForHeight,
    );
    return Math.round(Math.max(MIN_WIDTH, Math.min(value, widest)));
  }, []);

  const clampToViewport = useCallback((x: number, y: number) => {
    const panel = panelRef.current;
    const bounds = panel?.getBoundingClientRect();
    const width = bounds?.width ?? 0;
    const height = bounds?.height ?? 0;
    return {
      x: Math.min(
        Math.max(EDGE_GAP, x),
        Math.max(EDGE_GAP, window.innerWidth - width - EDGE_GAP),
      ),
      y: Math.min(
        Math.max(EDGE_GAP, y),
        Math.max(EDGE_GAP, window.innerHeight - height - EDGE_GAP),
      ),
    };
  }, []);

  const startDragging = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      const panel = panelRef.current;
      if (
        expanded ||
        event.button !== 0 ||
        !panel ||
        (event.target as HTMLElement).closest("button")
      ) {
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

  const drag = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      const state = dragRef.current;
      if (!state || state.pointerId !== event.pointerId) return;
      setPosition(
        clampToViewport(
          event.clientX - state.offsetX,
          event.clientY - state.offsetY,
        ),
      );
    },
    [clampToViewport],
  );

  const stopDragging = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }, []);

  const startResizing = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      const panel = panelRef.current;
      if (expanded || event.button !== 0 || !panel) return;
      const bounds = panel.getBoundingClientRect();
      setPosition({ x: bounds.left, y: bounds.top });
      resizeRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startWidth: bounds.width,
        leftEdge: bounds.left,
        topEdge: bounds.top,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    [expanded],
  );

  const resize = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      const state = resizeRef.current;
      if (!state || state.pointerId !== event.pointerId) return;
      const next = clampWidth(state.startWidth + event.clientX - state.startX);
      const height = headerHeight() + (next * 9) / 16;
      setWidth(next);
      setPosition({
        x: Math.min(
          state.leftEdge,
          Math.max(EDGE_GAP, window.innerWidth - next - EDGE_GAP),
        ),
        y: Math.min(
          state.topEdge,
          Math.max(EDGE_GAP, window.innerHeight - height - EDGE_GAP),
        ),
      });
    },
    [clampWidth],
  );

  const stopResizing = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (resizeRef.current?.pointerId === event.pointerId) {
      resizeRef.current = null;
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }, []);

  useEffect(() => {
    const refit = () => setWidth((value) => clampWidth(value));
    window.addEventListener("resize", refit);
    return () => window.removeEventListener("resize", refit);
  }, [clampWidth]);

  useEffect(() => {
    if (expanded || !position) return;
    const keepInside = () =>
      setPosition((current) =>
        current ? clampToViewport(current.x, current.y) : current,
      );
    window.addEventListener("resize", keepInside);
    return () => window.removeEventListener("resize", keepInside);
  }, [clampToViewport, expanded, position]);

  const connected = presence !== null;

  return (
    <section
      ref={panelRef}
      className={`player-monitor${minimized ? " is-minimized" : ""}${
        expanded ? " is-expanded" : ""
      }`}
      aria-label="Monitor dos jogadores"
      data-connected={connected ? "true" : "false"}
      data-preview-mounted={active ? "true" : "false"}
      data-preview-fps={fullQuality ? FULL_FPS : LIGHT_FPS}
      style={
        {
          "--monitor-width": `${width}px`,
          ...(position && !expanded
            ? {
                left: position.x,
                top: position.y,
                right: "auto",
                bottom: "auto",
              }
            : null),
        } as React.CSSProperties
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
            className={`player-monitor-status${connected ? " is-live" : ""}`}
            title={
              connected
                ? "Uma tela de jogador está conectada"
                : "Nenhuma tela de jogador conectada — isto é só uma prévia"
            }
          >
            <span className="player-monitor-dot" aria-hidden="true" />
            {connected ? "Ao vivo" : "Prévia"}
          </span>
        </div>

        <div className="player-monitor-actions">
          {active ? (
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
              onClick={() => setFullQuality((value) => !value)}
            >
              <SparklesIcon size={16} />
            </Button>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="Abrir tela dos jogadores"
            title="Abrir em outra janela"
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
          {active ? (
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

      {active ? (
        <div ref={previewRef} className="player-monitor-preview">
          <TabletopStage
            document={frame.projected}
            animationFps={fullQuality ? (performanceMode ? 24 : 30) : 8}
            autoFit={false}
            performanceMode={performanceMode || !fullQuality}
            pixelRatio={MONITOR_PIXEL_RATIO}
            measurementOverlay={frame.overlays.measurement}
            fogPreviewOverlay={frame.overlays.fogStroke}
            drawPreviewOverlay={frame.overlays.drawStroke}
            onRegisterEntityMover={registerMover}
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

          {expanded ? null : (
            <span
              className="player-monitor-resize"
              role="separator"
              aria-label="Redimensionar monitor"
              onPointerDown={startResizing}
              onPointerMove={resize}
              onPointerUp={stopResizing}
              onPointerCancel={stopResizing}
            />
          )}
        </div>
      ) : null}
    </section>
  );
}
