import {
  Arrow,
  Circle,
  Ellipse,
  Group,
  Image as KonvaImage,
  Layer,
  Line,
  Rect,
  Stage,
  Text,
  Transformer,
} from "react-konva";
import Konva from "konva";
import type { KonvaEventObject } from "konva/lib/Node";
import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  clamp,
  createId,
  snapValue,
  type FogStroke,
  type FogShape,
  type ObjectEntity,
  type Point,
  type SceneEffect,
  type TabletopDocument,
  type TokenEntity,
  type Tool,
} from "../model";
import { isGifImageSource } from "../files";
import { useLoadedImage } from "../useLoadedImage";
import { useRenderableImage } from "../useRenderableImage";
import type { LiveMeasurementOverlay } from "../liveSync";

const PixiEffectsOverlay = lazy(() =>
  import("./PixiEffectsOverlay").then((module) => ({
    default: module.PixiEffectsOverlay,
  })),
);

export interface Viewport {
  x: number;
  y: number;
  scale: number;
}

interface TabletopStageProps {
  document: TabletopDocument;
  effects?: SceneEffect[];
  animationFps?: number;
  autoFit?: boolean;
  performanceMode?: boolean;
  measurementOverlay?: LiveMeasurementOverlay | null;
  fogPreviewOverlay?: FogStroke | null;
  tool: Tool;
  brushSize: number;
  selectedTokenId: string | null;
  selectedObjectId: string | null;
  presentation: boolean;
  viewport: Viewport;
  fitRequest: number;
  fitMode?: "contain" | "cover";
  fogShape?: FogShape;
  effectPlacementId?: string | null;
  onViewportChange: (viewport: Viewport) => void;
  onSelectToken: (tokenId: string | null) => void;
  onSelectObject: (objectId: string | null) => void;
  onAddToken: (point: Point) => void;
  onAddObject: (point: Point) => void;
  onUpdateToken: (tokenId: string, patch: Partial<TokenEntity>) => void;
  onUpdateObject: (objectId: string, patch: Partial<ObjectEntity>) => void;
  onPreviewToken?: (
    tokenId: string,
    position: Pick<TokenEntity, "x" | "y">,
  ) => void;
  onPreviewObject?: (
    objectId: string,
    position: Pick<ObjectEntity, "x" | "y">,
  ) => void;
  onAddFogStroke: (stroke: FogStroke) => void;
  onMeasurementChange?: (measurement: LiveMeasurementOverlay | null) => void;
  onFogPreviewChange?: (stroke: FogStroke | null) => void;
  onPointerWorldChange?: (point: Point | null) => void;
  onPlaceEffect?: (point: Point) => void;
}

interface StageSize {
  width: number;
  height: number;
}

interface TokenNodeProps {
  token: TokenEntity;
  animationFps: number;
  selected: boolean;
  presentation: boolean;
  tool: Tool;
  worldWidth: number;
  worldHeight: number;
  gridSize: number;
  snapToGrid: boolean;
  onSelect: () => void;
  onUpdate: (patch: Partial<TokenEntity>) => void;
  onPreview: (position: Pick<TokenEntity, "x" | "y">) => void;
  onNodeReady: (node: Konva.Group | null) => void;
}

interface ObjectNodeProps {
  object: ObjectEntity;
  imageDataUrl: string | null;
  selected: boolean;
  presentation: boolean;
  tool: Tool;
  worldWidth: number;
  worldHeight: number;
  gridSize: number;
  snapToGrid: boolean;
  onSelect: () => void;
  onUpdate: (patch: Partial<ObjectEntity>) => void;
  onPreview: (position: Pick<ObjectEntity, "x" | "y">) => void;
  onNodeReady: (node: Konva.Group | null) => void;
}

const MIN_ZOOM = 0.15;
const MAX_ZOOM = 4;
const MIN_TOKEN_SIZE = 24;
const MAX_TOKEN_SIZE = 320;
const pendingAnimatedLayerDraws = new WeakMap<Konva.Layer, Array<() => void>>();

function scheduleAnimatedLayerDraw(
  layer: Konva.Layer,
  afterDraw?: () => void,
): void {
  const queuedCallbacks = pendingAnimatedLayerDraws.get(layer);
  if (queuedCallbacks) {
    if (afterDraw) {
      queuedCallbacks.push(afterDraw);
    }
    return;
  }

  pendingAnimatedLayerDraws.set(layer, afterDraw ? [afterDraw] : []);
  requestAnimationFrame(() => {
    const callbacks = pendingAnimatedLayerDraws.get(layer) ?? [];
    pendingAnimatedLayerDraws.delete(layer);
    if (layer.getStage()) {
      // Os quadros não alteram a área clicável; redesenhar somente a cena
      // evita reconstruir o hit-canvas inteiro a cada frame do GIF.
      layer.drawScene();
      callbacks.forEach((callback) => callback());
    }
  });
}

function pointsToFlat(points: Point[]): number[] {
  return points.flatMap((point) => [point.x, point.y]);
}

function boundsFromPoints(points: Point[]) {
  const start = points[0];
  const end = points[1] ?? start;

  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
    centerX: (start.x + end.x) / 2,
    centerY: (start.y + end.y) / 2,
  };
}

function formatMeasure(value: number): string {
  if (value < 10) {
    return value.toFixed(1).replace(".0", "").replace(".", ",");
  }
  return Math.round(value).toString();
}

function TokenNode({
  token,
  animationFps,
  selected,
  presentation,
  tool,
  worldWidth,
  worldHeight,
  gridSize,
  snapToGrid,
  onSelect,
  onUpdate,
  onPreview,
  onNodeReady,
}: TokenNodeProps) {
  const groupRef = useRef<Konva.Group | null>(null);
  const imageNodeRef = useRef<Konva.Image | null>(null);
  const animatedFrameVersionRef = useRef(0);
  const redrawImageFrame = useCallback(
    (frameCanvas: HTMLCanvasElement, frameIndex: number) => {
      const group = groupRef.current;
      if (!group) {
        return;
      }

      imageNodeRef.current?.image(frameCanvas);
      const layer = group.getLayer();
      if (!layer) {
        return;
      }

      const reportRenderedFrame = import.meta.env.DEV
        ? () => {
            animatedFrameVersionRef.current += 1;
            const stageHost = group
              .getStage()
              ?.container()
              .closest<HTMLElement>(".stage-host");
            stageHost?.setAttribute(
              "data-animated-frame-version",
              String(animatedFrameVersionRef.current),
            );
            stageHost?.setAttribute(
              "data-animated-frame-index",
              String(frameIndex),
            );
          }
        : undefined;

      scheduleAnimatedLayerDraw(layer, reportRenderedFrame);
    },
    [],
  );
  const image = useRenderableImage(
    token.imageDataUrl,
    redrawImageFrame,
    animationFps,
  );
  const canInteract = !presentation && tool === "select" && !token.locked;
  const labelWidth = clamp(token.name.length * 7.2 + 18, 58, 180);

  useEffect(() => {
    onNodeReady(groupRef.current);
    return () => onNodeReady(null);
  }, [onNodeReady]);

  const imageGeometry = useMemo(() => {
    if (!image) {
      return null;
    }

    const scale =
      token.frame === "none"
        ? Math.min(token.size / image.width, token.size / image.height)
        : Math.max(token.size / image.width, token.size / image.height);
    const width = image.width * scale;
    const height = image.height * scale;

    return {
      x: -width / 2,
      y: -height / 2,
      width,
      height,
    };
  }, [image, token.frame, token.size]);

  if (presentation && !token.visible) {
    return null;
  }

  return (
    <Group
      ref={(node) => {
        groupRef.current = node;
      }}
      x={token.x}
      y={token.y}
      rotation={token.rotation}
      draggable={canInteract}
      opacity={token.opacity * (!presentation && !token.visible ? 0.42 : 1)}
      onClick={(event) => {
        event.cancelBubble = true;
        if (!presentation && tool === "select") {
          onSelect();
        }
      }}
      onTap={(event) => {
        event.cancelBubble = true;
        if (!presentation && tool === "select") {
          onSelect();
        }
      }}
      onDragMove={(event) => {
        const half = token.size / 2;
        onPreview({
          x: clamp(event.target.x(), half, worldWidth - half),
          y: clamp(event.target.y(), half, worldHeight - half),
        });
      }}
      onDragEnd={(event) => {
        const half = token.size / 2;
        const x = clamp(
          snapValue(event.target.x(), gridSize, snapToGrid),
          half,
          worldWidth - half,
        );
        const y = clamp(
          snapValue(event.target.y(), gridSize, snapToGrid),
          half,
          worldHeight - half,
        );

        event.target.position({ x, y });
        onUpdate({ x, y });
        if (!selected) {
          onSelect();
        }
      }}
      onTransformEnd={() => {
        const node = groupRef.current;
        if (!node) {
          return;
        }

        const scale = Math.max(
          Math.abs(node.scaleX()),
          Math.abs(node.scaleY()),
        );
        const size = clamp(token.size * scale, MIN_TOKEN_SIZE, MAX_TOKEN_SIZE);
        const half = size / 2;
        const x = clamp(node.x(), half, worldWidth - half);
        const y = clamp(node.y(), half, worldHeight - half);
        const rotation = ((node.rotation() % 360) + 360) % 360;

        node.scale({ x: 1, y: 1 });
        node.position({ x, y });
        onUpdate({ size, x, y, rotation });
      }}
    >
      {selected && !presentation ? (
        token.frame === "circle" || (!image && token.frame === "none") ? (
          <Circle
            radius={token.size / 2 + 5}
            fill="rgba(255,255,255,0.001)"
            stroke="#eef2ff"
            strokeWidth={3}
            shadowColor="#000000"
            shadowBlur={18}
            shadowOpacity={0.5}
          />
        ) : (
          <Rect
            x={-token.size / 2 - 5}
            y={-token.size / 2 - 5}
            width={token.size + 10}
            height={token.size + 10}
            cornerRadius={token.frame === "square" ? 10 : 3}
            fill="rgba(255,255,255,0.001)"
            stroke="#eef2ff"
            strokeWidth={3}
            dash={token.frame === "none" ? [7, 5] : undefined}
            shadowColor="#000000"
            shadowBlur={18}
            shadowOpacity={0.5}
          />
        )
      ) : null}

      {token.frame === "square" ? (
        <>
          <Rect
            x={-token.size / 2}
            y={-token.size / 2}
            width={token.size}
            height={token.size}
            cornerRadius={Math.max(5, token.size * 0.1)}
            fill={token.color}
            shadowColor="#000000"
            shadowBlur={10}
            shadowOpacity={0.45}
            shadowOffsetY={4}
          />
          {image && imageGeometry ? (
            <Group
              clipX={-token.size / 2 + 3}
              clipY={-token.size / 2 + 3}
              clipWidth={token.size - 6}
              clipHeight={token.size - 6}
            >
              <Group
                scaleX={token.mirrorX ? -1 : 1}
                scaleY={token.mirrorY ? -1 : 1}
              >
                <KonvaImage
                  ref={imageNodeRef}
                  image={image}
                  {...imageGeometry}
                  listening={false}
                />
              </Group>
            </Group>
          ) : null}
          <Rect
            x={-token.size / 2 + 2}
            y={-token.size / 2 + 2}
            width={token.size - 4}
            height={token.size - 4}
            cornerRadius={Math.max(4, token.size * 0.09)}
            stroke="rgba(255, 255, 255, 0.72)"
            strokeWidth={2}
            listening={false}
          />
        </>
      ) : token.frame === "none" && image && imageGeometry ? (
        <>
          <Rect
            x={-token.size / 2}
            y={-token.size / 2}
            width={token.size}
            height={token.size}
            fill="rgba(255,255,255,0.001)"
          />
          <Group
            scaleX={token.mirrorX ? -1 : 1}
            scaleY={token.mirrorY ? -1 : 1}
          >
            <KonvaImage
              ref={imageNodeRef}
              image={image}
              {...imageGeometry}
              listening={false}
              shadowColor="#000000"
              shadowBlur={9}
              shadowOpacity={0.32}
              shadowOffsetY={3}
            />
          </Group>
        </>
      ) : (
        <>
          <Circle
            radius={token.size / 2 + 2}
            fill="rgba(4, 5, 8, 0.78)"
            shadowColor="#000000"
            shadowBlur={10}
            shadowOpacity={0.45}
            shadowOffsetY={4}
          />
          <Circle radius={token.size / 2} fill={token.color} />
          {image && imageGeometry ? (
            <Group
              clipFunc={(context) => {
                context.arc(0, 0, token.size / 2 - 4, 0, Math.PI * 2, false);
              }}
            >
              <Group
                scaleX={token.mirrorX ? -1 : 1}
                scaleY={token.mirrorY ? -1 : 1}
              >
                <KonvaImage
                  ref={imageNodeRef}
                  image={image}
                  {...imageGeometry}
                  listening={false}
                />
              </Group>
            </Group>
          ) : null}
          <Circle
            radius={token.size / 2 - 2}
            stroke="rgba(255, 255, 255, 0.72)"
            strokeWidth={2}
            listening={false}
          />
        </>
      )}

      {!image ? (
        <Text
          x={-token.size / 2}
          y={-token.size * 0.19}
          width={token.size}
          align="center"
          text={
            token.name
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part[0] ?? "")
              .join("")
              .toUpperCase() || "T"
          }
          fill="#ffffff"
          fontFamily="Inter, Arial, sans-serif"
          fontSize={Math.max(14, token.size * 0.34)}
          fontStyle="bold"
          listening={false}
        />
      ) : null}

      {token.showLabel ? (
        <Group
          x={-labelWidth / 2}
          y={token.size / 2 + 10}
          rotation={-token.rotation}
          listening={false}
        >
          <Rect
            width={labelWidth}
            height={25}
            cornerRadius={8}
            fill="rgba(9, 10, 14, 0.88)"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth={1}
          />
          <Text
            x={7}
            y={6}
            width={labelWidth - 14}
            text={token.name}
            align="center"
            fill="#f4f4f5"
            fontFamily="Inter, Arial, sans-serif"
            fontSize={11}
            ellipsis
            wrap="none"
          />
        </Group>
      ) : null}
      {!token.visible && !presentation ? (
        <Group
          x={token.size / 2 - 8}
          y={-token.size / 2 + 8}
          rotation={-token.rotation}
          listening={false}
        >
          <Circle
            radius={11}
            fill="#111318"
            stroke="#ffffff"
            strokeWidth={1.5}
          />
          <Line
            points={[-5, -5, 5, 5]}
            stroke="#ffffff"
            strokeWidth={1.8}
            lineCap="round"
          />
        </Group>
      ) : null}
    </Group>
  );
}

function tokenNodePropsEqual(
  previous: TokenNodeProps,
  next: TokenNodeProps,
): boolean {
  return (
    previous.token === next.token &&
    previous.animationFps === next.animationFps &&
    previous.selected === next.selected &&
    previous.presentation === next.presentation &&
    previous.tool === next.tool &&
    previous.worldWidth === next.worldWidth &&
    previous.worldHeight === next.worldHeight &&
    previous.gridSize === next.gridSize &&
    previous.snapToGrid === next.snapToGrid
  );
}

const MemoTokenNode = memo(TokenNode, tokenNodePropsEqual);

function ObjectNode({
  object,
  imageDataUrl,
  selected,
  presentation,
  tool,
  worldWidth,
  worldHeight,
  gridSize,
  snapToGrid,
  onSelect,
  onUpdate,
  onPreview,
  onNodeReady,
}: ObjectNodeProps) {
  const groupRef = useRef<Konva.Group | null>(null);
  const image = useLoadedImage(imageDataUrl);
  const canInteract = !presentation && tool === "select" && !object.locked;

  useEffect(() => {
    onNodeReady(groupRef.current);
    return () => onNodeReady(null);
  }, [onNodeReady]);

  if (presentation && !object.visible) {
    return null;
  }

  return (
    <Group
      ref={(node) => {
        groupRef.current = node;
      }}
      x={object.x}
      y={object.y}
      rotation={object.rotation}
      draggable={canInteract}
      opacity={object.opacity * (!presentation && !object.visible ? 0.42 : 1)}
      onClick={(event) => {
        event.cancelBubble = true;
        if (!presentation && tool === "select") {
          onSelect();
        }
      }}
      onTap={(event) => {
        event.cancelBubble = true;
        if (!presentation && tool === "select") {
          onSelect();
        }
      }}
      onDragMove={(event) => {
        onPreview({
          x: clamp(event.target.x(), 0, worldWidth),
          y: clamp(event.target.y(), 0, worldHeight),
        });
      }}
      onDragEnd={(event) => {
        const x = clamp(
          snapValue(event.target.x(), gridSize, snapToGrid),
          0,
          worldWidth,
        );
        const y = clamp(
          snapValue(event.target.y(), gridSize, snapToGrid),
          0,
          worldHeight,
        );
        event.target.position({ x, y });
        onUpdate({ x, y });
        if (!selected) {
          onSelect();
        }
      }}
      onTransformEnd={() => {
        const node = groupRef.current;
        if (!node) {
          return;
        }

        const width = clamp(
          object.width * Math.abs(node.scaleX()),
          12,
          worldWidth,
        );
        const height = clamp(
          object.height * Math.abs(node.scaleY()),
          12,
          worldHeight,
        );
        const x = clamp(node.x(), 0, worldWidth);
        const y = clamp(node.y(), 0, worldHeight);
        const rotation = ((node.rotation() % 360) + 360) % 360;

        node.scale({ x: 1, y: 1 });
        node.position({ x, y });
        onUpdate({ width, height, x, y, rotation });
      }}
    >
      <Rect
        x={-object.width / 2}
        y={-object.height / 2}
        width={object.width}
        height={object.height}
        fill={image ? "rgba(255,255,255,0.001)" : "rgba(99, 102, 241, 0.2)"}
        stroke={!image ? "rgba(199, 210, 254, 0.8)" : undefined}
        strokeWidth={!image ? 2 : undefined}
        dash={!image ? [8, 6] : undefined}
      />
      {image ? (
        <Group
          scaleX={object.mirrorX ? -1 : 1}
          scaleY={object.mirrorY ? -1 : 1}
          listening={false}
        >
          <KonvaImage
            image={image}
            x={-object.width / 2}
            y={-object.height / 2}
            width={object.width}
            height={object.height}
            shadowColor="#000000"
            shadowBlur={8}
            shadowOpacity={0.24}
            shadowOffsetY={3}
            listening={false}
          />
        </Group>
      ) : (
        <Text
          x={-object.width / 2 + 8}
          y={-7}
          width={Math.max(1, object.width - 16)}
          text={presentation ? "Objeto" : object.name}
          align="center"
          fill="#e0e7ff"
          fontFamily="Inter, Arial, sans-serif"
          fontSize={12}
          ellipsis
          wrap="none"
          listening={false}
        />
      )}
      {selected && !presentation ? (
        <Rect
          x={-object.width / 2 - 5}
          y={-object.height / 2 - 5}
          width={object.width + 10}
          height={object.height + 10}
          fill="rgba(255,255,255,0.001)"
          stroke="#a5b4fc"
          strokeWidth={3}
          dash={[7, 5]}
          shadowColor="#000000"
          shadowBlur={14}
          shadowOpacity={0.45}
          listening={false}
        />
      ) : null}
      {!object.visible && !presentation ? (
        <Group
          x={object.width / 2 - 8}
          y={-object.height / 2 + 8}
          rotation={-object.rotation}
          listening={false}
        >
          <Circle
            radius={11}
            fill="#111318"
            stroke="#ffffff"
            strokeWidth={1.5}
          />
          <Line
            points={[-5, -5, 5, 5]}
            stroke="#ffffff"
            strokeWidth={1.8}
            lineCap="round"
          />
        </Group>
      ) : null}
    </Group>
  );
}

function objectNodePropsEqual(
  previous: ObjectNodeProps,
  next: ObjectNodeProps,
): boolean {
  return (
    previous.object === next.object &&
    previous.imageDataUrl === next.imageDataUrl &&
    previous.selected === next.selected &&
    previous.presentation === next.presentation &&
    previous.tool === next.tool &&
    previous.worldWidth === next.worldWidth &&
    previous.worldHeight === next.worldHeight &&
    previous.gridSize === next.gridSize &&
    previous.snapToGrid === next.snapToGrid
  );
}

const MemoObjectNode = memo(ObjectNode, objectNodePropsEqual);

export function TabletopStage({
  document,
  effects,
  animationFps = 60,
  autoFit = true,
  performanceMode = false,
  measurementOverlay = null,
  fogPreviewOverlay = null,
  tool,
  brushSize,
  selectedTokenId,
  selectedObjectId,
  presentation,
  viewport,
  fitRequest,
  fitMode = "contain",
  fogShape = "brush",
  effectPlacementId = null,
  onViewportChange,
  onSelectToken,
  onSelectObject,
  onAddToken,
  onAddObject,
  onUpdateToken,
  onUpdateObject,
  onPreviewToken,
  onPreviewObject,
  onAddFogStroke,
  onMeasurementChange,
  onFogPreviewChange,
  onPointerWorldChange,
  onPlaceEffect,
}: TabletopStageProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<Konva.Stage | null>(null);
  const transformerRef = useRef<Konva.Transformer | null>(null);
  const belowObjectTransformerRef = useRef<Konva.Transformer | null>(null);
  const aboveObjectTransformerRef = useRef<Konva.Transformer | null>(null);
  const tokenNodesRef = useRef(new Map<string, Konva.Group>());
  const objectNodesRef = useRef(new Map<string, Konva.Group>());
  const drawingRef = useRef(false);
  const measuringRef = useRef(false);
  const measurementRef = useRef<LiveMeasurementOverlay | null>(null);
  const rightPanRef = useRef<{
    pointer: Point;
    stage: Point;
  } | null>(null);
  const pinchRef = useRef<{
    distance: number;
    center: Point;
  } | null>(null);
  const draftStrokeRef = useRef<FogStroke | null>(null);
  const lastFitRequestRef = useRef<number | null>(null);
  const [size, setSize] = useState<StageSize>({ width: 0, height: 0 });
  const [draftStroke, setDraftStroke] = useState<FogStroke | null>(null);
  const [measurement, setMeasurement] = useState<LiveMeasurementOverlay | null>(
    null,
  );
  const [rightPanning, setRightPanning] = useState(false);
  const backgroundImage = useLoadedImage(document.background.imageDataUrl);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return;
    }

    const updateSize = () => {
      const bounds = host.getBoundingClientRect();
      setSize({
        width: Math.max(1, Math.floor(bounds.width)),
        height: Math.max(1, Math.floor(bounds.height)),
      });
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (
      !autoFit ||
      size.width <= 1 ||
      size.height <= 1 ||
      lastFitRequestRef.current === fitRequest
    ) {
      return;
    }

    lastFitRequestRef.current = fitRequest;
    const padding = presentation ? 0 : 48;
    const fitScale =
      fitMode === "cover"
        ? Math.max(
            (size.width - padding * 2) / document.world.width,
            (size.height - padding * 2) / document.world.height,
          )
        : Math.min(
            (size.width - padding * 2) / document.world.width,
            (size.height - padding * 2) / document.world.height,
          );
    const scale = clamp(fitScale, MIN_ZOOM, 1.5);

    onViewportChange({
      scale,
      x: (size.width - document.world.width * scale) / 2,
      y: (size.height - document.world.height * scale) / 2,
    });
  }, [
    document.world.height,
    document.world.width,
    autoFit,
    fitRequest,
    fitMode,
    onViewportChange,
    presentation,
    size.height,
    size.width,
  ]);

  useEffect(() => {
    if (tool !== "measure" && tool !== "measure-area") {
      measuringRef.current = false;
      measurementRef.current = null;
      setMeasurement(null);
      onMeasurementChange?.(null);
    }
  }, [onMeasurementChange, tool]);

  useEffect(() => {
    if (tool !== "fog-hide" && tool !== "fog-reveal") {
      drawingRef.current = false;
      draftStrokeRef.current = null;
      setDraftStroke(null);
      onFogPreviewChange?.(null);
    }
  }, [onFogPreviewChange, tool]);

  useEffect(() => {
    const transformer = transformerRef.current;
    if (!transformer) {
      return;
    }

    const selectedToken = selectedTokenId
      ? document.tokens.find((token) => token.id === selectedTokenId)
      : null;
    const selectedNode = selectedTokenId
      ? tokenNodesRef.current.get(selectedTokenId)
      : null;
    transformer.nodes(
      selectedNode && selectedToken && !selectedToken.locked
        ? [selectedNode]
        : [],
    );
    transformer.getLayer()?.batchDraw();
  }, [document.tokens, selectedTokenId]);

  useEffect(() => {
    const belowTransformer = belowObjectTransformerRef.current;
    const aboveTransformer = aboveObjectTransformerRef.current;
    const selectedObject = selectedObjectId
      ? document.objects.find((object) => object.id === selectedObjectId)
      : null;
    const selectedNode = selectedObjectId
      ? objectNodesRef.current.get(selectedObjectId)
      : null;

    belowTransformer?.nodes(
      selectedNode &&
        selectedObject &&
        !selectedObject.locked &&
        selectedObject.layer === "below-tokens"
        ? [selectedNode]
        : [],
    );
    aboveTransformer?.nodes(
      selectedNode &&
        selectedObject &&
        !selectedObject.locked &&
        selectedObject.layer === "above-tokens"
        ? [selectedNode]
        : [],
    );
    belowTransformer?.getLayer()?.batchDraw();
    aboveTransformer?.getLayer()?.batchDraw();
  }, [document.objects, selectedObjectId]);

  const selectedObject = selectedObjectId
    ? (document.objects.find((object) => object.id === selectedObjectId) ??
      null)
    : null;
  const objectImages = useMemo(
    () =>
      new Map(
        document.objectLibrary.map((item) => [item.id, item.imageDataUrl]),
      ),
    [document.objectLibrary],
  );

  const gridLines = useMemo(() => {
    if (!document.grid.visible) {
      return [];
    }

    const lines: Array<{ key: string; points: number[] }> = [];
    const step = document.grid.size;

    for (let x = step; x < document.world.width; x += step) {
      lines.push({ key: `x-${x}`, points: [x, 0, x, document.world.height] });
    }
    for (let y = step; y < document.world.height; y += step) {
      lines.push({ key: `y-${y}`, points: [0, y, document.world.width, y] });
    }

    return lines;
  }, [
    document.grid.size,
    document.grid.visible,
    document.world.height,
    document.world.width,
  ]);

  const imageGeometry = useMemo(() => {
    if (!backgroundImage) {
      return null;
    }

    if (document.background.fit === "stretch") {
      return {
        x: 0,
        y: 0,
        width: document.world.width,
        height: document.world.height,
      };
    }

    const scale =
      document.background.fit === "cover"
        ? Math.max(
            document.world.width / backgroundImage.width,
            document.world.height / backgroundImage.height,
          )
        : Math.min(
            document.world.width / backgroundImage.width,
            document.world.height / backgroundImage.height,
          );
    const width = backgroundImage.width * scale;
    const height = backgroundImage.height * scale;

    return {
      x: (document.world.width - width) / 2,
      y: (document.world.height - height) / 2,
      width,
      height,
    };
  }, [
    backgroundImage,
    document.background.fit,
    document.world.height,
    document.world.width,
  ]);

  const pointerInWorld = useCallback((): Point | null => {
    const stage = stageRef.current;
    const pointer = stage?.getPointerPosition();
    if (!stage || !pointer) {
      return null;
    }

    const point = {
      x: (pointer.x - stage.x()) / stage.scaleX(),
      y: (pointer.y - stage.y()) / stage.scaleY(),
    };

    if (
      point.x < 0 ||
      point.y < 0 ||
      point.x > document.world.width ||
      point.y > document.world.height
    ) {
      return null;
    }

    return point;
  }, [document.world.height, document.world.width]);

  const beginInteraction = useCallback(
    (event: KonvaEventObject<MouseEvent | TouchEvent>) => {
      if ("touches" in event.evt && event.evt.touches.length > 1) {
        return;
      }

      onPointerWorldChange?.(pointerInWorld());

      if ("button" in event.evt && event.evt.button === 2) {
        const stage = stageRef.current;
        const pointer = stage?.getPointerPosition();
        if (!stage || !pointer) {
          return;
        }

        event.evt.preventDefault();
        stage.stopDrag();
        rightPanRef.current = {
          pointer,
          stage: { x: stage.x(), y: stage.y() },
        };
        setRightPanning(true);
        return;
      }

      const point = pointerInWorld();
      if (!point) {
        if (tool === "select") {
          onSelectToken(null);
          onSelectObject(null);
        }
        return;
      }

      if (effectPlacementId && !presentation && onPlaceEffect) {
        event.evt.preventDefault();
        onPlaceEffect(point);
        return;
      }

      if (tool === "token" && !presentation) {
        onAddToken(point);
        return;
      }

      if (tool === "object" && !presentation) {
        onAddObject(point);
        return;
      }

      if ((tool === "measure" || tool === "measure-area") && !presentation) {
        event.evt.preventDefault();
        const nextMeasurement: LiveMeasurementOverlay = {
          mode: tool === "measure" ? "distance" : "area",
          start: point,
          end: point,
        };
        measuringRef.current = true;
        measurementRef.current = nextMeasurement;
        setMeasurement(nextMeasurement);
        onMeasurementChange?.(nextMeasurement);
        return;
      }

      if ((tool === "fog-hide" || tool === "fog-reveal") && !presentation) {
        event.evt.preventDefault();
        drawingRef.current = true;
        const nextStroke: FogStroke = {
          id: createId("fog"),
          mode: tool === "fog-hide" ? "hide" : "reveal",
          points: [point],
          size: brushSize,
          shape: fogShape,
        };
        draftStrokeRef.current = nextStroke;
        setDraftStroke(nextStroke);
        onFogPreviewChange?.(nextStroke);
        return;
      }

      const selectedBackground =
        event.target === event.currentTarget ||
        event.target.name() === "stage-background";
      if (tool === "select" && !presentation && selectedBackground) {
        onSelectToken(null);
        onSelectObject(null);
      }
    },
    [
      brushSize,
      effectPlacementId,
      fogShape,
      onAddToken,
      onAddObject,
      onPlaceEffect,
      onFogPreviewChange,
      onMeasurementChange,
      onPointerWorldChange,
      onSelectToken,
      onSelectObject,
      pointerInWorld,
      presentation,
      tool,
    ],
  );

  const continueDrawing = useCallback(
    (event: KonvaEventObject<MouseEvent | TouchEvent>) => {
      onPointerWorldChange?.(pointerInWorld());
      const stage = stageRef.current;
      const rightPan = rightPanRef.current;
      if (stage && rightPan) {
        const pointer = stage.getPointerPosition();
        if (!pointer) {
          return;
        }

        event.evt.preventDefault();
        stage.position({
          x: rightPan.stage.x + pointer.x - rightPan.pointer.x,
          y: rightPan.stage.y + pointer.y - rightPan.pointer.y,
        });
        onPointerWorldChange?.(pointerInWorld());
        stage.batchDraw();
        return;
      }

      if (measuringRef.current) {
        const point = pointerInWorld();
        const current = measurementRef.current;
        if (!point || !current) {
          return;
        }

        event.evt.preventDefault();
        const nextMeasurement = { ...current, end: point };
        measurementRef.current = nextMeasurement;
        setMeasurement(nextMeasurement);
        onMeasurementChange?.(nextMeasurement);
        return;
      }

      if (!drawingRef.current) {
        return;
      }

      if ("touches" in event.evt && event.evt.touches.length > 1) {
        drawingRef.current = false;
        draftStrokeRef.current = null;
        setDraftStroke(null);
        onFogPreviewChange?.(null);
        return;
      }

      const point = pointerInWorld();
      if (!point) {
        return;
      }

      event.evt.preventDefault();
      const current = draftStrokeRef.current;
      if (!current) {
        return;
      }

      if (current.shape !== "brush") {
        const start = current.points[0];
        let end = point;
        if ("shiftKey" in event.evt && event.evt.shiftKey) {
          const deltaX = point.x - start.x;
          const deltaY = point.y - start.y;
          const side = Math.max(Math.abs(deltaX), Math.abs(deltaY));
          end = {
            x: clamp(
              start.x + Math.sign(deltaX || 1) * side,
              0,
              document.world.width,
            ),
            y: clamp(
              start.y + Math.sign(deltaY || 1) * side,
              0,
              document.world.height,
            ),
          };
        }

        const nextStroke = { ...current, points: [start, end] };
        draftStrokeRef.current = nextStroke;
        setDraftStroke(nextStroke);
        onFogPreviewChange?.(nextStroke);
        return;
      }

      const previous = current.points[current.points.length - 1];
      const distance = Math.hypot(point.x - previous.x, point.y - previous.y);
      if (distance < Math.max(2, current.size * 0.04)) {
        return;
      }

      const nextStroke = { ...current, points: [...current.points, point] };
      draftStrokeRef.current = nextStroke;
      setDraftStroke(nextStroke);
      onFogPreviewChange?.(nextStroke);
    },
    [
      document.world.height,
      document.world.width,
      onFogPreviewChange,
      onMeasurementChange,
      onPointerWorldChange,
      pointerInWorld,
    ],
  );

  const endDrawing = useCallback(() => {
    const stage = stageRef.current;
    if (rightPanRef.current) {
      rightPanRef.current = null;
      setRightPanning(false);
      if (stage) {
        onViewportChange({
          x: stage.x(),
          y: stage.y(),
          scale: stage.scaleX(),
        });
      }
      return;
    }

    if (measuringRef.current) {
      measuringRef.current = false;
      return;
    }

    if (!drawingRef.current) {
      return;
    }

    drawingRef.current = false;
    const current = draftStrokeRef.current;
    draftStrokeRef.current = null;
    setDraftStroke(null);
    onFogPreviewChange?.(null);

    if (current) {
      const points =
        current.points.length === 1
          ? [
              current.points[0],
              {
                x: clamp(
                  current.points[0].x +
                    (current.shape === "brush" ? 0.01 : current.size),
                  0,
                  document.world.width,
                ),
                y: clamp(
                  current.points[0].y +
                    (current.shape === "brush" ? 0.01 : current.size),
                  0,
                  document.world.height,
                ),
              },
            ]
          : current.points;
      onAddFogStroke({ ...current, points });
    }
  }, [
    document.world.height,
    document.world.width,
    onAddFogStroke,
    onFogPreviewChange,
    onViewportChange,
  ]);

  const handleWheel = useCallback(
    (event: KonvaEventObject<WheelEvent>) => {
      event.evt.preventDefault();
      const stage = stageRef.current;
      const pointer = stage?.getPointerPosition();
      if (!stage || !pointer) {
        return;
      }

      const oldScale = stage.scaleX();
      const direction = event.evt.deltaY > 0 ? -1 : 1;
      const factor = event.evt.ctrlKey ? 1.04 : 1.12;
      const scale = clamp(
        direction > 0 ? oldScale * factor : oldScale / factor,
        MIN_ZOOM,
        MAX_ZOOM,
      );
      const worldPoint = {
        x: (pointer.x - stage.x()) / oldScale,
        y: (pointer.y - stage.y()) / oldScale,
      };

      onViewportChange({
        scale,
        x: pointer.x - worldPoint.x * scale,
        y: pointer.y - worldPoint.y * scale,
      });
    },
    [onViewportChange],
  );

  const handleTouchMove = useCallback(
    (event: KonvaEventObject<TouchEvent>) => {
      const touches = event.evt.touches;
      const stage = stageRef.current;
      if (!stage || touches.length !== 2) {
        continueDrawing(event);
        return;
      }

      event.evt.preventDefault();
      drawingRef.current = false;
      draftStrokeRef.current = null;
      setDraftStroke(null);
      measuringRef.current = false;
      measurementRef.current = null;
      setMeasurement(null);
      onMeasurementChange?.(null);
      onFogPreviewChange?.(null);
      stage.stopDrag();

      const bounds = stage.container().getBoundingClientRect();
      const first = {
        x: touches[0].clientX - bounds.left,
        y: touches[0].clientY - bounds.top,
      };
      const second = {
        x: touches[1].clientX - bounds.left,
        y: touches[1].clientY - bounds.top,
      };
      const center = {
        x: (first.x + second.x) / 2,
        y: (first.y + second.y) / 2,
      };
      const distance = Math.hypot(second.x - first.x, second.y - first.y);
      const previous = pinchRef.current;

      if (!previous) {
        pinchRef.current = { center, distance };
        return;
      }

      const oldScale = stage.scaleX();
      const scale = clamp(
        oldScale * (distance / Math.max(previous.distance, 1)),
        MIN_ZOOM,
        MAX_ZOOM,
      );
      const worldPoint = {
        x: (previous.center.x - stage.x()) / oldScale,
        y: (previous.center.y - stage.y()) / oldScale,
      };

      onViewportChange({
        scale,
        x: center.x - worldPoint.x * scale,
        y: center.y - worldPoint.y * scale,
      });
      pinchRef.current = { center, distance };
    },
    [
      continueDrawing,
      onFogPreviewChange,
      onMeasurementChange,
      onViewportChange,
    ],
  );

  const cursor = rightPanning
    ? "grabbing"
    : effectPlacementId && !presentation
      ? "crosshair"
      : tool === "pan" || presentation
        ? "grab"
        : tool === "token" || tool === "object"
          ? "copy"
          : tool === "fog-hide" ||
              tool === "fog-reveal" ||
              tool === "measure" ||
              tool === "measure-area"
            ? "crosshair"
            : "default";
  const displayedFogPreview = draftStroke ?? fogPreviewOverlay;
  const displayedStrokes = displayedFogPreview
    ? [...document.fog.strokes, displayedFogPreview]
    : document.fog.strokes;
  const displayedMeasurement = measurement ?? measurementOverlay;
  const measurementDetails = useMemo(() => {
    if (!displayedMeasurement) {
      return null;
    }

    const bounds = boundsFromPoints([
      displayedMeasurement.start,
      displayedMeasurement.end,
    ]);
    if (displayedMeasurement.mode === "distance") {
      const distance = Math.hypot(
        displayedMeasurement.end.x - displayedMeasurement.start.x,
        displayedMeasurement.end.y - displayedMeasurement.start.y,
      );
      return {
        ...bounds,
        text: `${formatMeasure(
          (distance / document.grid.size) * document.grid.metersPerCell,
        )} m`,
      };
    }

    const width =
      (bounds.width / document.grid.size) * document.grid.metersPerCell;
    const height =
      (bounds.height / document.grid.size) * document.grid.metersPerCell;
    return {
      ...bounds,
      text: `${formatMeasure(width)} × ${formatMeasure(
        height,
      )} m · ${formatMeasure(width * height)} m²`,
    };
  }, [displayedMeasurement, document.grid.metersPerCell, document.grid.size]);

  return (
    <div
      ref={hostRef}
      className="stage-host"
      style={{ cursor }}
      data-fit-mode={fitMode}
      data-tool={tool}
      data-fog-shape={fogShape}
      data-world-width={document.world.width}
      data-world-height={document.world.height}
      data-token-count={document.tokens.length}
      data-object-count={document.objects.length}
      data-animated-token-count={
        document.tokens.filter((token) => isGifImageSource(token.imageDataUrl))
          .length
      }
      data-fog-stroke-count={document.fog.strokes.length}
      data-fog-preview={displayedFogPreview?.shape ?? ""}
      data-effect-count={(effects ?? document.effects).length}
      data-performance-mode={performanceMode ? "low" : "full"}
      data-effect-placement={effectPlacementId ?? ""}
      data-viewport-x={viewport.x.toFixed(2)}
      data-viewport-y={viewport.y.toFixed(2)}
      data-viewport-scale={viewport.scale.toFixed(4)}
      data-measurement={measurementDetails?.text ?? ""}
      onContextMenu={(event) => event.preventDefault()}
    >
      {size.width > 0 && size.height > 0 ? (
        <Stage
          ref={stageRef}
          width={size.width}
          height={size.height}
          x={viewport.x}
          y={viewport.y}
          scaleX={viewport.scale}
          scaleY={viewport.scale}
          draggable={tool === "pan" && !presentation}
          onDragEnd={(event) => {
            if (event.target !== event.currentTarget) {
              return;
            }
            onViewportChange({
              x: event.target.x(),
              y: event.target.y(),
              scale: event.target.scaleX(),
            });
          }}
          onWheel={handleWheel}
          onMouseDown={beginInteraction}
          onMouseMove={continueDrawing}
          onMouseUp={endDrawing}
          onMouseLeave={() => {
            onPointerWorldChange?.(null);
            endDrawing();
          }}
          onTouchStart={beginInteraction}
          onTouchMove={handleTouchMove}
          onTouchEnd={() => {
            pinchRef.current = null;
            onPointerWorldChange?.(null);
            endDrawing();
          }}
        >
          <Layer>
            <Rect
              name="stage-background"
              x={0}
              y={0}
              width={document.world.width}
              height={document.world.height}
              fill={document.background.color}
              shadowColor="#000000"
              shadowBlur={36}
              shadowOpacity={0.6}
              shadowOffsetY={12}
            />
            <Rect
              x={0}
              y={0}
              width={document.world.width}
              height={document.world.height}
              fillLinearGradientStartPoint={{ x: 0, y: 0 }}
              fillLinearGradientEndPoint={{
                x: document.world.width,
                y: document.world.height,
              }}
              fillLinearGradientColorStops={[
                0,
                "rgba(255,255,255,0.055)",
                0.45,
                "rgba(255,255,255,0)",
                1,
                "rgba(0,0,0,0.22)",
              ]}
              listening={false}
            />
            {backgroundImage && imageGeometry ? (
              <Group
                clipX={0}
                clipY={0}
                clipWidth={document.world.width}
                clipHeight={document.world.height}
                listening={false}
              >
                <KonvaImage
                  image={backgroundImage}
                  {...imageGeometry}
                  listening={false}
                />
              </Group>
            ) : null}
          </Layer>

          <Layer listening={false}>
            {gridLines.map((line) => (
              <Line
                key={line.key}
                points={line.points}
                stroke={document.grid.color}
                strokeWidth={1 / viewport.scale}
                opacity={document.grid.opacity}
                perfectDrawEnabled={false}
              />
            ))}
            <Rect
              x={0}
              y={0}
              width={document.world.width}
              height={document.world.height}
              stroke="rgba(255,255,255,0.36)"
              strokeWidth={2 / viewport.scale}
              listening={false}
            />
          </Layer>

          <Layer>
            {document.objects
              .filter((object) => object.layer === "below-tokens")
              .map((object) => (
                <MemoObjectNode
                  key={object.id}
                  object={object}
                  imageDataUrl={objectImages.get(object.libraryId) ?? null}
                  selected={object.id === selectedObjectId}
                  presentation={presentation}
                  tool={tool}
                  worldWidth={document.world.width}
                  worldHeight={document.world.height}
                  gridSize={document.grid.size}
                  snapToGrid={document.grid.snap}
                  onSelect={() => onSelectObject(object.id)}
                  onUpdate={(patch) => onUpdateObject(object.id, patch)}
                  onPreview={(position) =>
                    onPreviewObject?.(object.id, position)
                  }
                  onNodeReady={(node) => {
                    if (node) {
                      objectNodesRef.current.set(object.id, node);
                    } else {
                      objectNodesRef.current.delete(object.id);
                    }
                  }}
                />
              ))}
            {!presentation ? (
              <Transformer
                ref={belowObjectTransformerRef}
                rotateEnabled
                keepRatio={selectedObject?.lockAspectRatio ?? false}
                flipEnabled={false}
                enabledAnchors={[
                  "top-left",
                  "top-center",
                  "top-right",
                  "middle-left",
                  "middle-right",
                  "bottom-left",
                  "bottom-center",
                  "bottom-right",
                ]}
                anchorFill="#e0e7ff"
                anchorStroke="#312e81"
                anchorStrokeWidth={2}
                anchorSize={11}
                borderStroke="#a5b4fc"
                borderStrokeWidth={1.5}
                borderDash={[5, 4]}
              />
            ) : null}
          </Layer>

          <Layer>
            {document.tokens.map((token) => (
              <MemoTokenNode
                key={token.id}
                token={token}
                animationFps={animationFps}
                selected={token.id === selectedTokenId}
                presentation={presentation}
                tool={tool}
                worldWidth={document.world.width}
                worldHeight={document.world.height}
                gridSize={document.grid.size}
                snapToGrid={document.grid.snap}
                onSelect={() => onSelectToken(token.id)}
                onUpdate={(patch) => onUpdateToken(token.id, patch)}
                onPreview={(position) => onPreviewToken?.(token.id, position)}
                onNodeReady={(node) => {
                  if (node) {
                    tokenNodesRef.current.set(token.id, node);
                  } else {
                    tokenNodesRef.current.delete(token.id);
                  }
                }}
              />
            ))}
            {!presentation ? (
              <Transformer
                ref={transformerRef}
                rotateEnabled
                keepRatio
                flipEnabled={false}
                enabledAnchors={[
                  "top-left",
                  "top-right",
                  "bottom-left",
                  "bottom-right",
                ]}
                anchorFill="#f7f7f8"
                anchorStroke="#111318"
                anchorStrokeWidth={2}
                anchorSize={11}
                borderStroke="#f7f7f8"
                borderStrokeWidth={1.5}
                borderDash={[5, 4]}
                boundBoxFunc={(oldBox, newBox) =>
                  Math.abs(newBox.width) < MIN_TOKEN_SIZE ||
                  Math.abs(newBox.height) < MIN_TOKEN_SIZE
                    ? oldBox
                    : newBox
                }
              />
            ) : null}
          </Layer>

          <Layer>
            {document.objects
              .filter((object) => object.layer === "above-tokens")
              .map((object) => (
                <MemoObjectNode
                  key={object.id}
                  object={object}
                  imageDataUrl={objectImages.get(object.libraryId) ?? null}
                  selected={object.id === selectedObjectId}
                  presentation={presentation}
                  tool={tool}
                  worldWidth={document.world.width}
                  worldHeight={document.world.height}
                  gridSize={document.grid.size}
                  snapToGrid={document.grid.snap}
                  onSelect={() => onSelectObject(object.id)}
                  onUpdate={(patch) => onUpdateObject(object.id, patch)}
                  onPreview={(position) =>
                    onPreviewObject?.(object.id, position)
                  }
                  onNodeReady={(node) => {
                    if (node) {
                      objectNodesRef.current.set(object.id, node);
                    } else {
                      objectNodesRef.current.delete(object.id);
                    }
                  }}
                />
              ))}
            {!presentation ? (
              <Transformer
                ref={aboveObjectTransformerRef}
                rotateEnabled
                keepRatio={selectedObject?.lockAspectRatio ?? false}
                flipEnabled={false}
                enabledAnchors={[
                  "top-left",
                  "top-center",
                  "top-right",
                  "middle-left",
                  "middle-right",
                  "bottom-left",
                  "bottom-center",
                  "bottom-right",
                ]}
                anchorFill="#e0e7ff"
                anchorStroke="#312e81"
                anchorStrokeWidth={2}
                anchorSize={11}
                borderStroke="#a5b4fc"
                borderStrokeWidth={1.5}
                borderDash={[5, 4]}
              />
            ) : null}
          </Layer>

          <Layer listening={false} opacity={presentation ? 1 : 0.72}>
            {document.fog.baseHidden ? (
              <Rect
                x={0}
                y={0}
                width={document.world.width}
                height={document.world.height}
                fill="#050507"
                perfectDrawEnabled={false}
              />
            ) : null}
            {displayedStrokes.map((stroke) => {
              const composite =
                stroke.mode === "reveal" ? "destination-out" : "source-over";

              if (stroke.shape === "rectangle") {
                const bounds = boundsFromPoints(stroke.points);
                return (
                  <Rect
                    key={stroke.id}
                    x={bounds.x}
                    y={bounds.y}
                    width={bounds.width}
                    height={bounds.height}
                    fill="#050507"
                    globalCompositeOperation={composite}
                    perfectDrawEnabled={false}
                  />
                );
              }

              if (stroke.shape === "ellipse") {
                const bounds = boundsFromPoints(stroke.points);
                return (
                  <Ellipse
                    key={stroke.id}
                    x={bounds.centerX}
                    y={bounds.centerY}
                    radiusX={bounds.width / 2}
                    radiusY={bounds.height / 2}
                    fill="#050507"
                    globalCompositeOperation={composite}
                    perfectDrawEnabled={false}
                  />
                );
              }

              return (
                <Line
                  key={stroke.id}
                  points={pointsToFlat(stroke.points)}
                  stroke="#050507"
                  strokeWidth={stroke.size}
                  lineCap="round"
                  lineJoin="round"
                  tension={0.25}
                  globalCompositeOperation={composite}
                  perfectDrawEnabled={false}
                />
              );
            })}
          </Layer>

          {displayedMeasurement && measurementDetails ? (
            <Layer listening={false}>
              {displayedMeasurement.mode === "distance" ? (
                <>
                  <Arrow
                    points={[
                      displayedMeasurement.start.x,
                      displayedMeasurement.start.y,
                      displayedMeasurement.end.x,
                      displayedMeasurement.end.y,
                    ]}
                    stroke="#67d8ff"
                    fill="#67d8ff"
                    strokeWidth={3 / viewport.scale}
                    pointerLength={10 / viewport.scale}
                    pointerWidth={9 / viewport.scale}
                    dash={[9 / viewport.scale, 6 / viewport.scale]}
                    shadowColor="#06141d"
                    shadowBlur={9 / viewport.scale}
                    shadowOpacity={0.8}
                  />
                  <Circle
                    x={displayedMeasurement.start.x}
                    y={displayedMeasurement.start.y}
                    radius={5 / viewport.scale}
                    fill="#06141d"
                    stroke="#67d8ff"
                    strokeWidth={2 / viewport.scale}
                  />
                </>
              ) : (
                <Rect
                  x={measurementDetails.x}
                  y={measurementDetails.y}
                  width={measurementDetails.width}
                  height={measurementDetails.height}
                  fill="rgba(103, 216, 255, 0.12)"
                  stroke="#67d8ff"
                  strokeWidth={3 / viewport.scale}
                  dash={[9 / viewport.scale, 6 / viewport.scale]}
                />
              )}
              <Group
                x={measurementDetails.centerX}
                y={measurementDetails.centerY}
              >
                <Rect
                  x={
                    -(measurementDetails.text.length * 7 + 24) /
                    viewport.scale /
                    2
                  }
                  y={-17 / viewport.scale}
                  width={
                    (measurementDetails.text.length * 7 + 24) / viewport.scale
                  }
                  height={34 / viewport.scale}
                  cornerRadius={9 / viewport.scale}
                  fill="rgba(7, 13, 18, 0.94)"
                  stroke="#67d8ff"
                  strokeWidth={1.5 / viewport.scale}
                />
                <Text
                  x={
                    -(measurementDetails.text.length * 7 + 24) /
                    viewport.scale /
                    2
                  }
                  y={-6.5 / viewport.scale}
                  width={
                    (measurementDetails.text.length * 7 + 24) / viewport.scale
                  }
                  text={measurementDetails.text}
                  align="center"
                  fill="#e7f8ff"
                  fontFamily="Inter, Arial, sans-serif"
                  fontSize={12 / viewport.scale}
                  fontStyle="bold"
                />
              </Group>
            </Layer>
          ) : null}
        </Stage>
      ) : null}
      {size.width > 0 &&
      size.height > 0 &&
      (effects ?? document.effects).length > 0 ? (
        <Suspense fallback={null}>
          <PixiEffectsOverlay
            width={size.width}
            height={size.height}
            viewport={viewport}
            effects={effects ?? document.effects}
            worldWidth={document.world.width}
            worldHeight={document.world.height}
            performanceMode={performanceMode}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
