import {
  Arrow,
  Circle,
  Ellipse,
  Group,
  Image as KonvaImage,
  Layer,
  Line,
  Rect,
  Shape,
  Stage,
  Text,
  Transformer,
} from "react-konva";
import Konva from "konva";
import type { KonvaEventObject } from "konva/lib/Node";
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from "react";
import {
  clamp,
  createId,
  getTabletopStackEntries,
  snapValue,
  type AreaTemplate,
  type AreaTemplateShape,
  type DoorMarker,
  type DrawStroke,
  type FogStroke,
  type FogShape,
  type ObjectEntity,
  type Point,
  type TabletopDocument,
  type TokenEntity,
  type Tool,
} from "../model";
import { RPG_CONDITIONS, type ConditionDef } from "./ConditionBadges";
import { isGifImageSource } from "../assets/files";
import { useLoadedImage } from "../hooks/useLoadedImage";
import { useRenderableImage } from "../hooks/useRenderableImage";
import type { LiveMeasurement } from "../live/protocol";
function queryFlag(name: string, fallback: boolean): boolean {
  if (typeof window === "undefined") {
    return fallback;
  }
  try {
    const value = new URLSearchParams(window.location.search).get(name);
    if (value === null) {
      return fallback;
    }
    return value !== "0" && value !== "false";
  } catch {
    return fallback;
  }
}
const MAX_RENDER_PIXEL_RATIO = 2;

function devicePixelRatio(): number {
  return typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
}

function renderPixelRatio(lowDetail: boolean): number {
  return lowDetail ? 1 : Math.min(devicePixelRatio(), MAX_RENDER_PIXEL_RATIO);
}

Konva.pixelRatio = renderPixelRatio(false);

const viewportCacheEnabled = queryFlag("viewportCache", true);
const cullingEnabled = queryFlag("culling", true);
const incrementalFogEnabled = queryFlag("incrementalFog", true);
const interactionCssEnabled = queryFlag("interactionCss", true);
const VIEWPORT_SETTLE_MS = 320;
const ENTITY_CULLING_THRESHOLD = 300;
const FOG_MASK_MAX_PIXELS = 8000000;
const EXPLORED_MEMORY_ALPHA = 0.58;
const EDITOR_DARKNESS_RELIEF = 0.6;
const MAX_TOKEN_CONDITION_ICONS = 5;
const TEMPLATE_FILL_ALPHA = 0.22;
const TEMPLATE_CLICK_TOLERANCE = 6;
const DOOR_HIT_TOLERANCE = 16;
const DOOR_LINE_WIDTH = 7;
const DOOR_HANDLE_RADIUS = 12;
const DOOR_CLOSED_COLOR = "#a8724a";
const DOOR_OPEN_COLOR = "#6dd39d";
export interface Viewport {
  x: number;
  y: number;
  scale: number;
}
export interface EntityMover {
  moveToken: (tokenId: string, x: number, y: number) => boolean;
  moveObject: (objectId: string, x: number, y: number) => boolean;
}
interface TabletopStageProps {
  document: TabletopDocument;
  animationFps?: number;
  autoFit?: boolean;
  performanceMode?: boolean;
  pixelRatio?: number;
  measurementOverlay?: LiveMeasurement | null;
  fogPreviewOverlay?: FogStroke | null;
  drawPreviewOverlay?: DrawStroke | null;
  tool: Tool;
  tapSelectsWhilePanning?: boolean;
  brushSize: number;
  drawColor: string;
  drawSize: number;
  selectedTokenId: string | null;
  selectedObjectId: string | null;
  presentation: boolean;
  viewport: Viewport;
  fitRequest: number;
  fitMode?: "contain" | "cover";
  fogShape?: FogShape;
  templateShape?: AreaTemplateShape;
  onViewportChange: (viewport: Viewport) => void;
  onPreviewViewport?: (viewport: Viewport) => void;
  onSelectToken: (tokenId: string | null) => void;
  onSelectObject: (objectId: string | null) => void;
  onAddToken: (point: Point) => void;
  onAddObject: (point: Point) => void;
  onUpdateToken: (tokenId: string, patch: Partial<TokenEntity>) => void;
  onUpdateObject: (objectId: string, patch: Partial<ObjectEntity>) => void;
  onPreviewToken?: (
    tokenId: string,
    position: Pick<TokenEntity, "x" | "y">,
    final?: boolean,
  ) => void;
  onPreviewObject?: (
    objectId: string,
    position: Pick<ObjectEntity, "x" | "y">,
    final?: boolean,
  ) => void;
  onAddFogStroke: (stroke: FogStroke) => void;
  onAddDrawStroke: (stroke: DrawStroke) => void;
  onAddAreaTemplate?: (template: AreaTemplate) => void;
  onRemoveAreaTemplate?: (templateId: string) => void;
  onMoveAreaTemplate?: (templateId: string, points: Point[]) => void;
  onAddDoor?: (door: DoorMarker) => void;
  onMoveDoor?: (doorId: string, points: Point[]) => void;
  onToggleDoor?: (doorId: string) => void;
  onMeasurementChange?: (measurement: LiveMeasurement | null) => void;
  onFogPreviewChange?: (stroke: FogStroke | null) => void;
  onDrawPreviewChange?: (stroke: DrawStroke | null) => void;
  onPointerWorldChange?: (point: Point | null) => void;
  onInteractionStart?: () => void;
  onInteractionEnd?: () => void;
  onRegisterEntityMover?: (mover: EntityMover | null) => void;
  multiTokenIds?: string[];
  multiObjectIds?: string[];
  onMarqueeSelect?: (tokenIds: string[], objectIds: string[]) => void;
  onMoveSelection?: (
    moves: Array<{
      kind: "token" | "object";
      id: string;
      x: number;
      y: number;
    }>,
  ) => void;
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
  tapSelectsWhilePanning: boolean;
  worldWidth: number;
  worldHeight: number;
  lowDetail: boolean;
  stackFanX: number;
  stackFanY: number;
  animationsPausedRef: RefObject<boolean>;
  animationDrawDeferredRef: RefObject<boolean>;
  interactionLayerRef: RefObject<Konva.Layer | null>;
  onSelect: (tokenId: string) => void;
  onUpdate: (tokenId: string, patch: Partial<TokenEntity>) => void;
  onPreview: (
    tokenId: string,
    position: Pick<TokenEntity, "x" | "y">,
    final?: boolean,
  ) => void;
  onNodeReady: (tokenId: string, node: Konva.Group | null) => void;
  onDragSelect: (tokenId: string) => void;
  onInteractionStart: () => void;
  onInteractionEnd: () => void;
}
interface ObjectNodeProps {
  object: ObjectEntity;
  imageDataUrl: string | null;
  selected: boolean;
  presentation: boolean;
  tool: Tool;
  tapSelectsWhilePanning: boolean;
  worldWidth: number;
  worldHeight: number;
  lowDetail: boolean;
  interactionLayerRef: RefObject<Konva.Layer | null>;
  onSelect: (objectId: string) => void;
  onUpdate: (objectId: string, patch: Partial<ObjectEntity>) => void;
  onPreview: (
    objectId: string,
    position: Pick<ObjectEntity, "x" | "y">,
    final?: boolean,
  ) => void;
  onNodeReady: (objectId: string, node: Konva.Group | null) => void;
  onDragSelect: (objectId: string) => void;
  onInteractionStart: () => void;
  onInteractionEnd: () => void;
}
const EMPTY_IDS: string[] = [];
const MIN_ZOOM = 0.15;
const MAX_ZOOM = 4;
const MIN_TOKEN_SIZE = 24;
const MAX_TOKEN_SIZE = 320;
const BACKGROUND_GRADIENT_START = { x: 0, y: 0 };
const BACKGROUND_GRADIENT_STOPS = [
  0,
  "rgba(255,255,255,0.055)",
  0.45,
  "rgba(255,255,255,0)",
  1,
  "rgba(0,0,0,0.22)",
];
const TOKEN_TRANSFORMER_ANCHORS = [
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
];
const OBJECT_TRANSFORMER_ANCHORS = [
  "top-left",
  "top-center",
  "top-right",
  "middle-left",
  "middle-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
];
const TRANSFORMER_BORDER_DASH = [5, 4];
const TEMPLATE_PREVIEW_DASH = [10, 6];
const EMPTY_POINTS: number[] = [];
const constrainTokenTransformerBox: NonNullable<
  Konva.TransformerConfig["boundBoxFunc"]
> = (oldBox, newBox) =>
  Math.abs(newBox.width) < MIN_TOKEN_SIZE ||
  Math.abs(newBox.height) < MIN_TOKEN_SIZE
    ? oldBox
    : newBox;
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
      layer.drawScene();
      callbacks.forEach((callback) => callback());
    }
  });
}
function restoreEntityHome(
  node: Konva.Group | null,
  homeLayer: Konva.Layer | null,
  homeZIndex: number,
): void {
  if (!node || !homeLayer || node.getLayer() === homeLayer) {
    return;
  }
  const interactionLayer = node.getLayer();
  node.moveTo(homeLayer);
  node.zIndex(homeZIndex);
  homeLayer.batchDraw();
  interactionLayer?.batchDraw();
}
function useAbandonedDragRecovery(
  draggingRef: RefObject<boolean>,
  groupRef: RefObject<Konva.Group | null>,
  homeLayerRef: RefObject<Konva.Layer | null>,
  homeZIndexRef: RefObject<number>,
  onInteractionEnd: () => void,
  onAbandon?: () => void,
): void {
  const onInteractionEndRef = useRef(onInteractionEnd);
  const onAbandonRef = useRef(onAbandon);
  useEffect(() => {
    onInteractionEndRef.current = onInteractionEnd;
    onAbandonRef.current = onAbandon;
  }, [onAbandon, onInteractionEnd]);
  useEffect(() => {
    const abandonDrag = () => {
      if (!draggingRef.current) {
        return;
      }
      draggingRef.current = false;
      onAbandonRef.current?.();
      groupRef.current?.stopDrag();
      restoreEntityHome(
        groupRef.current,
        homeLayerRef.current,
        homeZIndexRef.current,
      );
      onInteractionEndRef.current();
    };
    window.addEventListener("pointercancel", abandonDrag);
    window.addEventListener("blur", abandonDrag);
    return () => {
      window.removeEventListener("pointercancel", abandonDrag);
      window.removeEventListener("blur", abandonDrag);
      abandonDrag();
    };
  }, [draggingRef, groupRef, homeLayerRef, homeZIndexRef]);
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
function fogControlPoints(
  previous: Point,
  current: Point,
  next: Point,
  tension: number,
): [number, number, number, number] {
  const previousDistance = Math.hypot(
    current.x - previous.x,
    current.y - previous.y,
  );
  const nextDistance = Math.hypot(next.x - current.x, next.y - current.y);
  const total = previousDistance + nextDistance;
  if (total === 0) {
    return [current.x, current.y, current.x, current.y];
  }
  const before = (tension * previousDistance) / total;
  const after = (tension * nextDistance) / total;
  return [
    current.x - before * (next.x - previous.x),
    current.y - before * (next.y - previous.y),
    current.x + after * (next.x - previous.x),
    current.y + after * (next.y - previous.y),
  ];
}
function drawFogStroke(
  context: CanvasRenderingContext2D,
  stroke: FogStroke,
): void {
  const first = stroke.points[0];
  if (!first) {
    return;
  }
  context.save();
  context.globalCompositeOperation =
    stroke.mode === "reveal" ? "destination-out" : "source-over";
  context.fillStyle = "#050507";
  context.strokeStyle = "#050507";
  if (stroke.shape === "rectangle") {
    const bounds = boundsFromPoints(stroke.points);
    context.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);
    context.restore();
    return;
  }
  if (stroke.shape === "ellipse") {
    const bounds = boundsFromPoints(stroke.points);
    context.beginPath();
    context.ellipse(
      bounds.centerX,
      bounds.centerY,
      bounds.width / 2,
      bounds.height / 2,
      0,
      0,
      Math.PI * 2,
    );
    context.fill();
    context.restore();
    return;
  }
  context.beginPath();
  context.moveTo(first.x, first.y);
  if (stroke.points.length > 2) {
    const controls = [] as Array<[number, number, number, number]>;
    for (let index = 1; index < stroke.points.length - 1; index += 1) {
      controls.push(
        fogControlPoints(
          stroke.points[index - 1],
          stroke.points[index],
          stroke.points[index + 1],
          0.25,
        ),
      );
    }
    const firstControl = controls[0];
    context.quadraticCurveTo(
      firstControl[0],
      firstControl[1],
      stroke.points[1].x,
      stroke.points[1].y,
    );
    for (let index = 1; index < controls.length; index += 1) {
      const previousControl = controls[index - 1];
      const control = controls[index];
      context.bezierCurveTo(
        previousControl[2],
        previousControl[3],
        control[0],
        control[1],
        stroke.points[index + 1].x,
        stroke.points[index + 1].y,
      );
    }
    const lastControl = controls[controls.length - 1];
    const last = stroke.points[stroke.points.length - 1];
    context.quadraticCurveTo(lastControl[2], lastControl[3], last.x, last.y);
  } else {
    for (const point of stroke.points.slice(1)) {
      context.lineTo(point.x, point.y);
    }
  }
  context.lineWidth = stroke.size;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.stroke();
  context.restore();
}
const CONDITION_BY_ID = new Map(
  RPG_CONDITIONS.map((condition) => [condition.id, condition]),
);
function withAlpha(color: string, alpha: number): string {
  const match = /^#([\da-f]{6})$/i.exec(color.trim());
  if (!match) {
    return color;
  }
  const value = Number.parseInt(match[1], 16);
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
}
function healthBarColor(ratio: number): string {
  if (ratio > 0.5) return "#4ade80";
  if (ratio > 0.25) return "#facc15";
  return "#f87171";
}
function counterRotatedOffset(
  worldOffsetX: number,
  worldOffsetY: number,
  rotationDegrees: number,
): Point {
  const radians = (-rotationDegrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return {
    x: worldOffsetX * cos - worldOffsetY * sin,
    y: worldOffsetX * sin + worldOffsetY * cos,
  };
}
const STACK_BUCKET_UNITS = 6;
const STACK_FAN_RATIO = 0.3;
const STACK_FAN_MIN = 9;
const STACK_FAN_MAX = 26;

function stackedTokenFans(tokens: TokenEntity[]): Map<string, Point> {
  const buckets = new Map<string, TokenEntity[]>();
  for (const token of tokens) {
    const key = `${Math.round(token.x / STACK_BUCKET_UNITS)}:${Math.round(
      token.y / STACK_BUCKET_UNITS,
    )}`;
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.push(token);
    } else {
      buckets.set(key, [token]);
    }
  }

  const fans = new Map<string, Point>();
  for (const bucket of buckets.values()) {
    if (bucket.length < 2) continue;
    const radius = clamp(
      Math.min(...bucket.map((token) => token.size)) * STACK_FAN_RATIO,
      STACK_FAN_MIN,
      STACK_FAN_MAX,
    );
    const startAngle = bucket.length === 2 ? 0 : -Math.PI / 2;
    bucket.forEach((token, index) => {
      const angle = (index / bucket.length) * Math.PI * 2 + startAngle;
      fans.set(token.id, {
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
      });
    });
  }
  return fans;
}

type TemplateFigure =
  | { kind: "circle"; x: number; y: number; radius: number }
  | { kind: "polygon"; points: number[] }
  | {
      kind: "rect";
      x: number;
      y: number;
      width: number;
      height: number;
      offsetY: number;
      rotation: number;
    };
function templateFigure(template: AreaTemplate): TemplateFigure {
  const [start, end] = template.points;
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  const length = Math.hypot(deltaX, deltaY);

  if (template.shape === "circle") {
    return { kind: "circle", x: start.x, y: start.y, radius: Math.max(1, length) };
  }
  if (template.shape === "square") {
    const side = Math.max(1, Math.max(Math.abs(deltaX), Math.abs(deltaY)));
    return {
      kind: "rect",
      x: start.x + (deltaX < 0 ? -side : 0),
      y: start.y + (deltaY < 0 ? -side : 0),
      width: side,
      height: side,
      offsetY: 0,
      rotation: 0,
    };
  }
  if (template.shape === "line") {
    return {
      kind: "rect",
      x: start.x,
      y: start.y,
      width: Math.max(1, length),
      height: Math.max(1, template.size),
      offsetY: Math.max(1, template.size) / 2,
      rotation: (Math.atan2(deltaY, deltaX) * 180) / Math.PI,
    };
  }

  const safeLength = Math.max(1, length);
  const directionX = deltaX / safeLength;
  const directionY = deltaY / safeLength;
  const halfWidth = safeLength / 2;
  const normalX = -directionY * halfWidth;
  const normalY = directionX * halfWidth;
  const tipX = start.x + directionX * safeLength;
  const tipY = start.y + directionY * safeLength;
  return {
    kind: "polygon",
    points: [
      start.x,
      start.y,
      tipX + normalX,
      tipY + normalY,
      tipX - normalX,
      tipY - normalY,
    ],
  };
}
function pointInPolygon(points: number[], point: Point): boolean {
  let inside = false;
  for (
    let index = 0, previous = points.length / 2 - 1;
    index < points.length / 2;
    previous = index, index += 1
  ) {
    const currentX = points[index * 2];
    const currentY = points[index * 2 + 1];
    const previousX = points[previous * 2];
    const previousY = points[previous * 2 + 1];
    if (
      currentY > point.y !== previousY > point.y &&
      point.x <
        ((previousX - currentX) * (point.y - currentY)) /
          (previousY - currentY) +
          currentX
    ) {
      inside = !inside;
    }
  }
  return inside;
}
function pointInTemplate(template: AreaTemplate, point: Point): boolean {
  const figure = templateFigure(template);
  if (figure.kind === "circle") {
    return Math.hypot(point.x - figure.x, point.y - figure.y) <= figure.radius;
  }
  if (figure.kind === "polygon") {
    return pointInPolygon(figure.points, point);
  }
  const radians = (figure.rotation * Math.PI) / 180;
  const cos = Math.cos(-radians);
  const sin = Math.sin(-radians);
  const deltaX = point.x - figure.x;
  const deltaY = point.y - figure.y;
  const localX = deltaX * cos - deltaY * sin;
  const localY = deltaX * sin + deltaY * cos + figure.offsetY;
  return (
    localX >= 0 &&
    localX <= figure.width &&
    localY >= 0 &&
    localY <= figure.height
  );
}
function templateAtPoint(
  templates: readonly AreaTemplate[],
  point: Point,
): AreaTemplate | null {
  for (let index = templates.length - 1; index >= 0; index -= 1) {
    if (pointInTemplate(templates[index], point)) {
      return templates[index];
    }
  }
  return null;
}
function TemplateShape({
  template,
  shapeRef,
}: {
  template: AreaTemplate;
  shapeRef?: (node: Konva.Shape | null) => void;
}) {
  const figure = templateFigure(template);
  const fill = withAlpha(template.color, TEMPLATE_FILL_ALPHA);
  if (figure.kind === "circle") {
    return (
      <Circle
        ref={shapeRef}
        x={figure.x}
        y={figure.y}
        radius={figure.radius}
        fill={fill}
        stroke={template.color}
        strokeWidth={2}
        dash={TEMPLATE_PREVIEW_DASH}
        perfectDrawEnabled={false}
        listening={false}
      />
    );
  }
  if (figure.kind === "polygon") {
    return (
      <Line
        ref={shapeRef}
        points={figure.points}
        closed
        fill={fill}
        stroke={template.color}
        strokeWidth={2}
        dash={TEMPLATE_PREVIEW_DASH}
        perfectDrawEnabled={false}
        listening={false}
      />
    );
  }
  return (
    <Rect
      ref={shapeRef}
      x={figure.x}
      y={figure.y}
      width={figure.width}
      height={figure.height}
      offsetY={figure.offsetY}
      rotation={figure.rotation}
      fill={fill}
      stroke={template.color}
      strokeWidth={2}
      dash={TEMPLATE_PREVIEW_DASH}
      perfectDrawEnabled={false}
      listening={false}
    />
  );
}
function distanceToSegment(point: Point, start: Point, end: Point): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) {
    return Math.hypot(point.x - start.x, point.y - start.y);
  }
  const t = clamp(
    ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared,
    0,
    1,
  );
  const projX = start.x + t * dx;
  const projY = start.y + t * dy;
  return Math.hypot(point.x - projX, point.y - projY);
}
function doorAtPoint(
  doors: readonly DoorMarker[],
  point: Point,
): DoorMarker | null {
  for (let index = doors.length - 1; index >= 0; index -= 1) {
    const door = doors[index];
    if (
      distanceToSegment(point, door.points[0], door.points[1]) <=
      DOOR_HIT_TOLERANCE
    ) {
      return door;
    }
  }
  return null;
}
function DoorShape({
  door,
  shapeRef,
}: {
  door: DoorMarker;
  shapeRef?: (node: Konva.Group | null) => void;
}) {
  const [start, end] = door.points;
  const color = door.open ? DOOR_OPEN_COLOR : DOOR_CLOSED_COLOR;
  const midX = (start.x + end.x) / 2;
  const midY = (start.y + end.y) / 2;
  return (
    <Group ref={shapeRef} listening={false}>
      <Line
        points={[start.x, start.y, end.x, end.y]}
        stroke={color}
        strokeWidth={DOOR_LINE_WIDTH}
        dash={door.open ? [10, 6] : undefined}
        opacity={door.open ? 0.65 : 1}
        lineCap="round"
        perfectDrawEnabled={false}
        listening={false}
      />
      <Circle
        x={midX}
        y={midY}
        radius={DOOR_HANDLE_RADIUS}
        fill="rgba(9, 10, 14, 0.88)"
        stroke={color}
        strokeWidth={2}
        perfectDrawEnabled={false}
        listening={false}
      />
      <Text
        x={midX - DOOR_HANDLE_RADIUS}
        y={midY - DOOR_HANDLE_RADIUS * 0.72}
        width={DOOR_HANDLE_RADIUS * 2}
        align="center"
        text={door.open ? "🚶" : "🚪"}
        fontSize={DOOR_HANDLE_RADIUS * 1.2}
        listening={false}
      />
    </Group>
  );
}
function entityIntersectsViewport(
  entry: ReturnType<typeof getTabletopStackEntries>[number],
  bounds: {
    left: number;
    top: number;
    right: number;
    bottom: number;
  },
): boolean {
  const radius =
    entry.kind === "token"
      ? entry.entity.size / 2 + (entry.entity.showLabel ? 36 : 8)
      : Math.hypot(entry.entity.width, entry.entity.height) / 2 + 12;
  const { x, y } = entry.entity;
  return (
    x + radius >= bounds.left &&
    x - radius <= bounds.right &&
    y + radius >= bounds.top &&
    y - radius <= bounds.bottom
  );
}
function formatMeasure(value: number): string {
  if (value < 10) {
    return value.toFixed(1).replace(".0", "").replace(".", ",");
  }
  return Math.round(value).toString();
}
let animatedFrameVersion = 0;
function TokenNode({
  token,
  animationFps,
  selected,
  presentation,
  tool,
  tapSelectsWhilePanning,
  worldWidth,
  worldHeight,
  lowDetail,
  animationsPausedRef,
  animationDrawDeferredRef,
  interactionLayerRef,
  stackFanX,
  stackFanY,
  onSelect,
  onUpdate,
  onPreview,
  onNodeReady,
  onDragSelect,
  onInteractionStart,
  onInteractionEnd,
}: TokenNodeProps) {
  const groupRef = useRef<Konva.Group | null>(null);
  const imageNodeRef = useRef<Konva.Image | null>(null);
  const homeLayerRef = useRef<Konva.Layer | null>(null);
  const homeZIndexRef = useRef(0);
  const draggingRef = useRef(false);
  useAbandonedDragRecovery(
    draggingRef,
    groupRef,
    homeLayerRef,
    homeZIndexRef,
    onInteractionEnd,
  );
  const redrawImageFrame = useCallback(
    (frameImage: CanvasImageSource, frameIndex: number) => {
      if (animationsPausedRef.current) {
        animationDrawDeferredRef.current = true;
        return;
      }
      const group = groupRef.current;
      if (!group) {
        return;
      }
      const imageNode = imageNodeRef.current;
      if (imageNode && imageNode.image() !== frameImage) {
        imageNode.image(frameImage);
      }
      const layer = group.getLayer();
      if (!layer) {
        return;
      }
      const reportRenderedFrame = import.meta.env.DEV
        ? () => {
            animatedFrameVersion += 1;
            const stageHost = group
              .getStage()
              ?.container()
              .closest<HTMLElement>(".stage-host");
            stageHost?.setAttribute(
              "data-animated-frame-version",
              String(animatedFrameVersion),
            );
            stageHost?.setAttribute(
              "data-animated-frame-index",
              String(frameIndex),
            );
          }
        : undefined;
      scheduleAnimatedLayerDraw(layer, reportRenderedFrame);
    },
    [animationDrawDeferredRef, animationsPausedRef],
  );
  const image = useRenderableImage(
    token.imageDataUrl,
    redrawImageFrame,
    animationFps,
    {
      active: !presentation || token.visible,
      desiredMaxEdge: Math.max(64, Math.ceil(token.size * 3)),
    },
  );
  const selectableTool =
    tool === "select" || (tapSelectsWhilePanning && tool === "pan");
  const canInteract = !presentation && selectableTool && !token.locked;
  const simplified = lowDetail && !selected;
  const healthBar =
    token.hp && token.hp.max > 0 && !(presentation && token.hpHiddenFromPlayers)
      ? {
          ratio: clamp(token.hp.current / token.hp.max, 0, 1),
          height: clamp(token.size * 0.13, 8, 13),
          text: `${token.hp.current}/${token.hp.max}`,
        }
      : null;
  const conditionIcons =
    token.conditions && token.conditions.length > 0 && !simplified
      ? token.conditions
          .map((id) => CONDITION_BY_ID.get(id))
          .filter((condition): condition is ConditionDef => Boolean(condition))
          .slice(0, MAX_TOKEN_CONDITION_ICONS)
      : [];
  const conditionRadius = clamp(token.size * 0.13, 7, 14);
  const labelWidth = clamp(token.name.length * 7.2 + 18, 58, 180);
  const labelOffset = token.size / 2 + (healthBar ? healthBar.height + 13 : 10);
  const labelAnchor = counterRotatedOffset(0, labelOffset, token.rotation);
  const healthBarAnchor = counterRotatedOffset(
    -token.size / 2,
    token.size / 2 + 5,
    token.rotation,
  );
  const conditionAnchor = counterRotatedOffset(
    0,
    -token.size / 2 - conditionRadius - 5,
    token.rotation,
  );
  const hiddenBadgeAnchor = counterRotatedOffset(
    token.size / 2 - 8,
    -token.size / 2 + 8,
    token.rotation,
  );
  const stackFanAnchor = counterRotatedOffset(
    stackFanX,
    stackFanY,
    token.rotation,
  );
  const facing =
    typeof token.facing === "number" && !simplified
      ? {
          anchor: counterRotatedOffset(
            Math.sin((token.facing * Math.PI) / 180) * (token.size / 2 + 7),
            -Math.cos((token.facing * Math.PI) / 180) * (token.size / 2 + 7),
            token.rotation,
          ),
          rotation: token.facing - token.rotation,
          length: clamp(token.size * 0.19, 8, 17),
        }
      : null;
  const tokenId = token.id;
  useEffect(() => {
    onNodeReady(tokenId, groupRef.current);
    return () => onNodeReady(tokenId, null);
  }, [onNodeReady, tokenId]);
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
      offsetX={-stackFanAnchor.x}
      offsetY={-stackFanAnchor.y}
      rotation={token.rotation}
      draggable={canInteract}
      opacity={token.opacity * (!presentation && !token.visible ? 0.42 : 1)}
      onMouseEnter={(event) => {
        if (canInteract) setEntityHoverCursor(event, "move");
      }}
      onMouseLeave={(event) => setEntityHoverCursor(event, "")}
      onClick={(event) => {
        event.cancelBubble = true;
        if (!presentation && selectableTool) {
          onSelect(tokenId);
        }
      }}
      onTap={(event) => {
        event.cancelBubble = true;
        if (!presentation && selectableTool) {
          onSelect(tokenId);
        }
      }}
      onDragStart={() => {
        onInteractionStart();
        const node = groupRef.current;
        const interactionLayer = interactionLayerRef.current;
        if (!node || !interactionLayer) {
          return;
        }
        draggingRef.current = true;
        homeLayerRef.current = node.getLayer();
        homeZIndexRef.current = node.zIndex();
        node.moveTo(interactionLayer);
        interactionLayer.batchDraw();
      }}
      onDragMove={(event) => {
        const half = token.size / 2;
        const x = clamp(event.target.x(), half, worldWidth - half);
        const y = clamp(event.target.y(), half, worldHeight - half);
        onPreview(tokenId, { x, y });
      }}
      onDragEnd={(event) => {
        const half = token.size / 2;
        const x = clamp(event.target.x(), half, worldWidth - half);
        const y = clamp(event.target.y(), half, worldHeight - half);
        event.target.position({ x, y });
        onPreview(tokenId, { x, y }, true);
        draggingRef.current = false;
        restoreEntityHome(
          groupRef.current,
          homeLayerRef.current,
          homeZIndexRef.current,
        );
        if (!presentation && selectableTool && !selected) {
          onDragSelect(tokenId);
        }
        onUpdate(tokenId, { x, y });
        onInteractionEnd();
      }}
      onTransformStart={() => {
        onInteractionStart();
        const node = groupRef.current;
        const interactionLayer = interactionLayerRef.current;
        if (!node || !interactionLayer) {
          return;
        }
        draggingRef.current = true;
        homeLayerRef.current = node.getLayer();
        homeZIndexRef.current = node.zIndex();
        node.moveTo(interactionLayer);
        interactionLayer.batchDraw();
      }}
      onTransformEnd={() => {
        const node = groupRef.current;
        draggingRef.current = false;
        restoreEntityHome(node, homeLayerRef.current, homeZIndexRef.current);
        if (!node) {
          onInteractionEnd();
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
        onUpdate(tokenId, { size, x, y, rotation });
        onInteractionEnd();
      }}
    >
      {token.frame === "circle" || (!image && token.frame === "none") ? (
        <Circle radius={token.size / 2 + 2} fill="rgba(255,255,255,0.001)" />
      ) : (
        <Rect
          x={-token.size / 2}
          y={-token.size / 2}
          width={token.size}
          height={token.size}
          fill="rgba(255,255,255,0.001)"
        />
      )}
      <Group listening={false}>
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
              shadowBlur={simplified ? 0 : 10}
              shadowOpacity={simplified ? 0 : 0.45}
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
                shadowBlur={simplified ? 0 : 9}
                shadowOpacity={simplified ? 0 : 0.32}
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
              shadowBlur={simplified ? 0 : 10}
              shadowOpacity={simplified ? 0 : 0.45}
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

        {token.showLabel && !simplified ? (
          <Group
            x={labelAnchor.x}
            y={labelAnchor.y}
            rotation={-token.rotation}
            listening={false}
          >
            <Group x={-labelWidth / 2}>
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
          </Group>
        ) : null}
        {healthBar ? (
          <Group
            x={healthBarAnchor.x}
            y={healthBarAnchor.y}
            rotation={-token.rotation}
            listening={false}
          >
            <Rect
              width={token.size}
              height={healthBar.height}
              cornerRadius={healthBar.height / 2}
              fill="rgba(6, 7, 10, 0.86)"
              stroke="rgba(255, 255, 255, 0.24)"
              strokeWidth={1}
              perfectDrawEnabled={false}
            />
            <Rect
              x={1.5}
              y={1.5}
              width={Math.max(0, (token.size - 3) * healthBar.ratio)}
              height={healthBar.height - 3}
              cornerRadius={(healthBar.height - 3) / 2}
              fill={healthBarColor(healthBar.ratio)}
              perfectDrawEnabled={false}
            />
            {!simplified ? (
              <Text
                width={token.size}
                y={healthBar.height / 2 - (healthBar.height - 2.5) * 0.6}
                align="center"
                text={healthBar.text}
                fill="#f8fafc"
                fontFamily="Inter, Arial, sans-serif"
                fontSize={healthBar.height - 2.5}
                fontStyle="bold"
                wrap="none"
                listening={false}
              />
            ) : null}
          </Group>
        ) : null}

        {conditionIcons.length > 0 ? (
          <Group
            x={conditionAnchor.x}
            y={conditionAnchor.y}
            rotation={-token.rotation}
            listening={false}
          >
            {conditionIcons.map((condition, index) => (
              <Group
                key={condition.id}
                x={
                  (index - (conditionIcons.length - 1) / 2) *
                  (conditionRadius * 2 + 3)
                }
              >
                <Circle
                  radius={conditionRadius}
                  fill={condition.color}
                  stroke="rgba(4, 5, 8, 0.75)"
                  strokeWidth={1.5}
                  perfectDrawEnabled={false}
                />
                <Text
                  x={-conditionRadius}
                  y={-conditionRadius * 0.62}
                  width={conditionRadius * 2}
                  align="center"
                  text={condition.emoji}
                  fontSize={conditionRadius * 1.2}
                  listening={false}
                />
              </Group>
            ))}
          </Group>
        ) : null}

        {facing ? (
          <Group x={facing.anchor.x} y={facing.anchor.y} rotation={facing.rotation}>
            <Line
              points={[
                -facing.length * 0.62,
                facing.length * 0.42,
                0,
                -facing.length * 0.58,
                facing.length * 0.62,
                facing.length * 0.42,
              ]}
              closed
              fill="#f8fafc"
              stroke="rgba(4, 5, 8, 0.8)"
              strokeWidth={1.4}
              perfectDrawEnabled={false}
            />
          </Group>
        ) : null}

        {!token.visible && !presentation ? (
          <Group
            x={hiddenBadgeAnchor.x}
            y={hiddenBadgeAnchor.y}
            rotation={-token.rotation}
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
    </Group>
  );
}
function setEntityHoverCursor(
  event: KonvaEventObject<MouseEvent>,
  cursor: string,
): void {
  const container = event.target.getStage()?.container();
  if (container) {
    container.style.cursor = cursor;
  }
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
    previous.tapSelectsWhilePanning === next.tapSelectsWhilePanning &&
    previous.worldWidth === next.worldWidth &&
    previous.worldHeight === next.worldHeight &&
    previous.lowDetail === next.lowDetail
  );
}
const MemoTokenNode = memo(TokenNode, tokenNodePropsEqual);
function ObjectNode({
  object,
  imageDataUrl,
  selected,
  presentation,
  tool,
  tapSelectsWhilePanning,
  worldWidth,
  worldHeight,
  lowDetail,
  interactionLayerRef,
  onSelect,
  onUpdate,
  onPreview,
  onNodeReady,
  onDragSelect,
  onInteractionStart,
  onInteractionEnd,
}: ObjectNodeProps) {
  const groupRef = useRef<Konva.Group | null>(null);
  const image = useLoadedImage(imageDataUrl, {
    active: !presentation || object.visible,
    desiredMaxEdge: Math.max(
      64,
      Math.ceil(Math.max(object.width, object.height) * 2),
    ),
  });
  const selectableTool =
    tool === "select" || (tapSelectsWhilePanning && tool === "pan");
  const canInteract = !presentation && selectableTool && !object.locked;
  const simplified = lowDetail && !selected;
  const homeLayerRef = useRef<Konva.Layer | null>(null);
  const homeZIndexRef = useRef(0);
  const draggingRef = useRef(false);
  useAbandonedDragRecovery(
    draggingRef,
    groupRef,
    homeLayerRef,
    homeZIndexRef,
    onInteractionEnd,
  );
  const objectId = object.id;
  useEffect(() => {
    onNodeReady(objectId, groupRef.current);
    return () => onNodeReady(objectId, null);
  }, [onNodeReady, objectId]);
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
      onMouseEnter={(event) => {
        if (canInteract) setEntityHoverCursor(event, "move");
      }}
      onMouseLeave={(event) => setEntityHoverCursor(event, "")}
      onClick={(event) => {
        event.cancelBubble = true;
        if (!presentation && selectableTool) {
          onSelect(objectId);
        }
      }}
      onTap={(event) => {
        event.cancelBubble = true;
        if (!presentation && selectableTool) {
          onSelect(objectId);
        }
      }}
      onDragStart={() => {
        onInteractionStart();
        const node = groupRef.current;
        const interactionLayer = interactionLayerRef.current;
        if (!node || !interactionLayer) {
          return;
        }
        draggingRef.current = true;
        homeLayerRef.current = node.getLayer();
        homeZIndexRef.current = node.zIndex();
        node.moveTo(interactionLayer);
        interactionLayer.batchDraw();
      }}
      onDragMove={(event) => {
        onPreview(objectId, {
          x: clamp(event.target.x(), 0, worldWidth),
          y: clamp(event.target.y(), 0, worldHeight),
        });
      }}
      onDragEnd={(event) => {
        const x = clamp(event.target.x(), 0, worldWidth);
        const y = clamp(event.target.y(), 0, worldHeight);
        event.target.position({ x, y });
        onPreview(objectId, { x, y }, true);
        draggingRef.current = false;
        restoreEntityHome(
          groupRef.current,
          homeLayerRef.current,
          homeZIndexRef.current,
        );
        if (!presentation && selectableTool && !selected) {
          onDragSelect(objectId);
        }
        onUpdate(objectId, { x, y });
        onInteractionEnd();
      }}
      onTransformStart={() => {
        onInteractionStart();
        const node = groupRef.current;
        const interactionLayer = interactionLayerRef.current;
        if (!node || !interactionLayer) {
          return;
        }
        draggingRef.current = true;
        homeLayerRef.current = node.getLayer();
        homeZIndexRef.current = node.zIndex();
        node.moveTo(interactionLayer);
        interactionLayer.batchDraw();
      }}
      onTransformEnd={() => {
        const node = groupRef.current;
        draggingRef.current = false;
        restoreEntityHome(node, homeLayerRef.current, homeZIndexRef.current);
        if (!node) {
          onInteractionEnd();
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
        onUpdate(objectId, { width, height, x, y, rotation });
        onInteractionEnd();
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
            shadowBlur={simplified ? 0 : 8}
            shadowOpacity={simplified ? 0 : 0.24}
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
    previous.tapSelectsWhilePanning === next.tapSelectsWhilePanning &&
    previous.worldWidth === next.worldWidth &&
    previous.worldHeight === next.worldHeight &&
    previous.lowDetail === next.lowDetail
  );
}
const MemoObjectNode = memo(ObjectNode, objectNodePropsEqual);
export function TabletopStage({
  document,
  animationFps = 60,
  autoFit = true,
  performanceMode = false,
  pixelRatio,
  measurementOverlay = null,
  fogPreviewOverlay = null,
  drawPreviewOverlay = null,
  tool,
  tapSelectsWhilePanning = false,
  brushSize,
  drawColor,
  drawSize,
  selectedTokenId,
  selectedObjectId,
  presentation,
  viewport,
  fitRequest,
  fitMode = "contain",
  fogShape = "brush",
  templateShape = "circle",
  onViewportChange,
  onPreviewViewport,
  onSelectToken,
  onSelectObject,
  onAddToken,
  onAddObject,
  onUpdateToken,
  onUpdateObject,
  onPreviewToken,
  onPreviewObject,
  onAddFogStroke,
  onAddDrawStroke,
  onAddAreaTemplate,
  onRemoveAreaTemplate,
  onMoveAreaTemplate,
  onAddDoor,
  onMoveDoor,
  onToggleDoor,
  onMeasurementChange,
  onFogPreviewChange,
  onDrawPreviewChange,
  onPointerWorldChange,
  onInteractionStart,
  onInteractionEnd,
  onRegisterEntityMover,
  multiTokenIds = EMPTY_IDS,
  multiObjectIds = EMPTY_IDS,
  onMarqueeSelect,
  onMoveSelection,
}: TabletopStageProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const interactionClassTargetsRef = useRef<HTMLElement[]>([]);
  const gestureOpenRef = useRef(false);
  const animationDrawDeferredRef = useRef(false);
  const beginGesture = useCallback(() => {
    if (gestureOpenRef.current) {
      return;
    }
    gestureOpenRef.current = true;
    if (interactionCssEnabled) {
      const host = hostRef.current;
      const targets = [
        host,
        host?.closest<HTMLElement>(".canvas-area") ?? null,
        host?.closest<HTMLElement>(".app-shell") ?? null,
      ].filter((target): target is HTMLElement => target !== null);
      interactionClassTargetsRef.current = targets;
      targets.forEach((target) => target.classList.add("is-interacting"));
    }
    onInteractionStart?.();
  }, [onInteractionStart]);
  const endGesture = useCallback(() => {
    if (!gestureOpenRef.current) {
      return;
    }
    gestureOpenRef.current = false;
    window.requestAnimationFrame(() => {
      if (gestureOpenRef.current) {
        return;
      }
      if (animationDrawDeferredRef.current) {
        animationDrawDeferredRef.current = false;
        for (const layer of [
          entitiesLayerRef.current,
          interactionLayerRef.current,
        ]) {
          if (layer) {
            scheduleAnimatedLayerDraw(layer);
          }
        }
      }
      interactionClassTargetsRef.current.forEach((target) =>
        target.classList.remove("is-interacting"),
      );
      interactionClassTargetsRef.current = [];
    });
    onInteractionEnd?.();
  }, [onInteractionEnd]);
  useEffect(
    () => () => {
      endGesture();
      interactionClassTargetsRef.current.forEach((target) =>
        target.classList.remove("is-interacting"),
      );
    },
    [endGesture],
  );
  const stageRef = useRef<Konva.Stage | null>(null);
  const transformerRef = useRef<Konva.Transformer | null>(null);
  const objectTransformerRef = useRef<Konva.Transformer | null>(null);
  const tokenNodesRef = useRef(new Map<string, Konva.Group>());
  const objectNodesRef = useRef(new Map<string, Konva.Group>());
  const onPreviewTokenRef = useRef(onPreviewToken);
  const onPreviewObjectRef = useRef(onPreviewObject);
  onPreviewTokenRef.current = onPreviewToken;
  onPreviewObjectRef.current = onPreviewObject;
  const documentRef = useRef(document);
  const multiTokenIdsRef = useRef(multiTokenIds);
  const multiObjectIdsRef = useRef(multiObjectIds);
  const onMoveSelectionRef = useRef(onMoveSelection);
  const groupIdByTokenId = useMemo(() => {
    const grouped = new Map<string, string>();
    for (const token of document.tokens) {
      if (token.groupId) grouped.set(token.id, token.groupId);
    }
    return grouped;
  }, [document.tokens]);
  const groupIdByTokenIdRef = useRef(groupIdByTokenId);
  groupIdByTokenIdRef.current = groupIdByTokenId;
  documentRef.current = document;
  multiTokenIdsRef.current = multiTokenIds;
  multiObjectIdsRef.current = multiObjectIds;
  onMoveSelectionRef.current = onMoveSelection;
  const backgroundLayerRef = useRef<Konva.Layer | null>(null);
  const gridLayerRef = useRef<Konva.Layer | null>(null);
  const entitiesLayerRef = useRef<Konva.Layer | null>(null);
  const selectionLayerRef = useRef<Konva.Layer | null>(null);
  const interactionLayerRef = useRef<Konva.Layer | null>(null);
  const fogLayerRef = useRef<Konva.Layer | null>(null);
  const fogPreviewLineRef = useRef<Konva.Line | null>(null);
  const fogPreviewRectRef = useRef<Konva.Rect | null>(null);
  const fogPreviewEllipseRef = useRef<Konva.Ellipse | null>(null);
  const marqueeRectRef = useRef<Konva.Rect | null>(null);
  const marqueeRef = useRef<{ start: Point; end: Point } | null>(null);
  const groupBoxRef = useRef<Konva.Rect | null>(null);
  const drawingsLayerRef = useRef<Konva.Layer | null>(null);
  const drawPreviewLineRef = useRef<Konva.Line | null>(null);
  const templatePreviewCircleRef = useRef<Konva.Circle | null>(null);
  const templatePreviewPolygonRef = useRef<Konva.Line | null>(null);
  const templatePreviewRectRef = useRef<Konva.Rect | null>(null);
  const doorPreviewLineRef = useRef<Konva.Line | null>(null);
  const doorPreviewHandleRef = useRef<Konva.Circle | null>(null);
  const measurementLayerRef = useRef<Konva.Layer | null>(null);
  const measurementArrowRef = useRef<Konva.Arrow | null>(null);
  const measurementStartRef = useRef<Konva.Circle | null>(null);
  const measurementAreaRef = useRef<Konva.Rect | null>(null);
  const measurementLabelRef = useRef<Konva.Group | null>(null);
  const measurementLabelBoxRef = useRef<Konva.Rect | null>(null);
  const measurementTextRef = useRef<Konva.Text | null>(null);
  const viewportRef = useRef<Viewport>(viewport);
  const viewportFrameRef = useRef<number | null>(null);
  const pendingViewportRef = useRef<Viewport | null>(null);
  const interactingRef = useRef(false);
  const cachedLayersRef = useRef<Konva.Layer[]>([]);
  const interactionEndTimeoutRef = useRef<number | null>(null);
  const cacheContentLayers = useCallback(() => {
    if (!viewportCacheEnabled) {
      return;
    }
    if (cachedLayersRef.current.length > 0) {
      return;
    }
    const cached: Konva.Layer[] = [];
    for (const ref of [
      backgroundLayerRef,
      gridLayerRef,
      entitiesLayerRef,
      interactionLayerRef,
      fogLayerRef,
    ]) {
      const layer = ref.current;
      if (!layer || layer.isCached()) {
        continue;
      }
      const rect = layer.getClientRect({ skipShadow: true });
      if (rect.width <= 0 || rect.height <= 0) {
        continue;
      }
      layer.cache({ pixelRatio: 1 });
      cached.push(layer);
    }
    if (cached.length > 0) {
      cachedLayersRef.current = cached;
    }
  }, []);
  const clearContentLayersCache = useCallback(() => {
    if (cachedLayersRef.current.length === 0) {
      return;
    }
    for (const layer of cachedLayersRef.current) {
      layer.clearCache();
    }
    cachedLayersRef.current = [];
    stageRef.current?.batchDraw();
  }, []);
  const applyViewportPreview = useCallback(
    (next: Viewport) => {
      viewportRef.current = next;
      pendingViewportRef.current = next;
      if (viewportFrameRef.current !== null) {
        return;
      }
      viewportFrameRef.current = window.requestAnimationFrame(() => {
        viewportFrameRef.current = null;
        const pending = pendingViewportRef.current;
        pendingViewportRef.current = null;
        if (!pending) {
          return;
        }
        const stage = stageRef.current;
        if (stage) {
          stage.position({ x: pending.x, y: pending.y });
          stage.scale({ x: pending.scale, y: pending.scale });
          stage.batchDraw();
        }
        onPreviewViewport?.(pending);
      });
    },
    [onPreviewViewport],
  );
  const beginViewportInteraction = useCallback(() => {
    if (interactionEndTimeoutRef.current !== null) {
      window.clearTimeout(interactionEndTimeoutRef.current);
      interactionEndTimeoutRef.current = null;
    }
    if (interactingRef.current) {
      return;
    }
    interactingRef.current = true;
    beginGesture();
    cacheContentLayers();
  }, [beginGesture, cacheContentLayers]);
  const commitViewport = useCallback(() => {
    if (viewportFrameRef.current !== null) {
      window.cancelAnimationFrame(viewportFrameRef.current);
      viewportFrameRef.current = null;
      const pending = pendingViewportRef.current;
      pendingViewportRef.current = null;
      if (pending) {
        const stage = stageRef.current;
        stage?.position({ x: pending.x, y: pending.y });
        stage?.scale({ x: pending.scale, y: pending.scale });
        onPreviewViewport?.(pending);
      }
    }
    interactingRef.current = false;
    clearContentLayersCache();
    onViewportChange({ ...viewportRef.current });
    endGesture();
  }, [
    clearContentLayersCache,
    endGesture,
    onPreviewViewport,
    onViewportChange,
  ]);
  const scheduleViewportCommit = useCallback(
    (delay: number) => {
      if (interactionEndTimeoutRef.current !== null) {
        window.clearTimeout(interactionEndTimeoutRef.current);
      }
      interactionEndTimeoutRef.current = window.setTimeout(() => {
        interactionEndTimeoutRef.current = null;
        commitViewport();
      }, delay);
    },
    [commitViewport],
  );
  useEffect(() => {
    if (interactingRef.current) {
      return;
    }
    viewportRef.current = viewport;
  }, [viewport]);
  useEffect(() => {
    if (!interactingRef.current) {
      return;
    }
    const stage = stageRef.current;
    const live = viewportRef.current;
    if (!stage) {
      return;
    }
    if (
      stage.x() !== live.x ||
      stage.y() !== live.y ||
      stage.scaleX() !== live.scale
    ) {
      stage.position({ x: live.x, y: live.y });
      stage.scale({ x: live.scale, y: live.scale });
      stage.batchDraw();
    }
  });
  useEffect(
    () => () => {
      if (interactionEndTimeoutRef.current !== null) {
        window.clearTimeout(interactionEndTimeoutRef.current);
      }
      if (viewportFrameRef.current !== null) {
        window.cancelAnimationFrame(viewportFrameRef.current);
      }
    },
    [],
  );
  const drawingRef = useRef(false);
  const penDrawingRef = useRef(false);
  const measuringRef = useRef(false);
  const measurementRef = useRef<LiveMeasurement | null>(null);
  const rightPanRef = useRef<{
    pointer: Point;
    stage: Point;
  } | null>(null);
  const pinchRef = useRef<{
    distance: number;
    center: Point;
  } | null>(null);
  const draftStrokeRef = useRef<FogStroke | null>(null);
  const draftFlatPointsRef = useRef<number[]>([]);
  const draftPenStrokeRef = useRef<DrawStroke | null>(null);
  const draftPenFlatPointsRef = useRef<number[]>([]);
  const templatingRef = useRef(false);
  const draftTemplateRef = useRef<AreaTemplate | null>(null);
  const templateNodesRef = useRef(new Map<string, Konva.Shape>());
  const templateMoveRef = useRef<{
    id: string;
    origin: Point;
    points: [Point, Point];
  } | null>(null);
  const doorDraftingRef = useRef(false);
  const doorDraftPointsRef = useRef<[Point, Point] | null>(null);
  const doorNodesRef = useRef(new Map<string, Konva.Group>());
  const doorMoveRef = useRef<{
    id: string;
    origin: Point;
    points: [Point, Point];
  } | null>(null);
  const lastFitRequestRef = useRef<number | null>(null);
  const [size, setSize] = useState<StageSize>({ width: 0, height: 0 });
  const [rightPanning, setRightPanning] = useState(false);
  const [keyboardAnnouncement, setKeyboardAnnouncement] = useState(
    "Canvas pronto. Pressione Tab para percorrer tokens e objetos.",
  );
  const backgroundImage = useLoadedImage(document.background.imageDataUrl);
  const fogMask = useMemo(() => {
    if (!incrementalFogEnabled || typeof globalThis.document === "undefined") {
      return null;
    }
    const worldPixels = Math.max(
      1,
      document.world.width * document.world.height,
    );
    const pixelBudget = performanceMode
      ? Math.min(2000000, FOG_MASK_MAX_PIXELS)
      : FOG_MASK_MAX_PIXELS;
    const scale = Math.min(
      1,
      Math.sqrt(pixelBudget / worldPixels),
      16384 / document.world.width,
      16384 / document.world.height,
    );
    const canvas = globalThis.document.createElement("canvas");
    canvas.width = Math.max(1, Math.ceil(document.world.width * scale));
    canvas.height = Math.max(1, Math.ceil(document.world.height * scale));
    return { canvas, scale };
  }, [document.world.height, document.world.width, performanceMode]);
  const fogMaskStateRef = useRef<{
    canvas: HTMLCanvasElement;
    baseHidden: boolean;
    strokes: FogStroke[];
  } | null>(null);
  useLayoutEffect(() => {
    if (!fogMask) {
      fogMaskStateRef.current = null;
      return;
    }
    const context = fogMask.canvas.getContext("2d");
    if (!context) {
      return;
    }
    const previous = fogMaskStateRef.current;
    const canAppend =
      previous?.canvas === fogMask.canvas &&
      previous.baseHidden === document.fog.baseHidden &&
      document.fog.strokes.length >= previous.strokes.length &&
      previous.strokes.every(
        (stroke, index) => document.fog.strokes[index] === stroke,
      );
    const startIndex = canAppend ? previous.strokes.length : 0;
    if (!canAppend) {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.globalCompositeOperation = "source-over";
      context.clearRect(0, 0, fogMask.canvas.width, fogMask.canvas.height);
      if (document.fog.baseHidden) {
        context.fillStyle = "#050507";
        context.fillRect(0, 0, fogMask.canvas.width, fogMask.canvas.height);
      }
    }
    context.setTransform(fogMask.scale, 0, 0, fogMask.scale, 0, 0);
    for (
      let index = startIndex;
      index < document.fog.strokes.length;
      index += 1
    ) {
      drawFogStroke(context, document.fog.strokes[index]);
    }
    context.setTransform(1, 0, 0, 1, 0, 0);
    fogMaskStateRef.current = {
      canvas: fogMask.canvas,
      baseHidden: document.fog.baseHidden,
      strokes: document.fog.strokes,
    };
    fogLayerRef.current?.batchDraw();
  }, [document.fog.baseHidden, document.fog.strokes, fogMask]);
  const explorationActive =
    document.fog.exploration && document.fog.explored.length > 0;
  const exploredMask = useMemo(() => {
    if (!explorationActive || typeof globalThis.document === "undefined") {
      return null;
    }
    const worldPixels = Math.max(
      1,
      document.world.width * document.world.height,
    );
    const pixelBudget = performanceMode
      ? Math.min(2000000, FOG_MASK_MAX_PIXELS)
      : FOG_MASK_MAX_PIXELS;
    const scale = Math.min(
      1,
      Math.sqrt(pixelBudget / worldPixels),
      16384 / document.world.width,
      16384 / document.world.height,
    );
    const canvas = globalThis.document.createElement("canvas");
    canvas.width = Math.max(1, Math.ceil(document.world.width * scale));
    canvas.height = Math.max(1, Math.ceil(document.world.height * scale));
    return { canvas, scale };
  }, [
    explorationActive,
    document.world.height,
    document.world.width,
    performanceMode,
  ]);
  const exploredMaskStateRef = useRef<{
    canvas: HTMLCanvasElement;
    strokes: FogStroke[];
  } | null>(null);
  useLayoutEffect(() => {
    if (!exploredMask) {
      exploredMaskStateRef.current = null;
      return;
    }
    const context = exploredMask.canvas.getContext("2d");
    if (!context) {
      return;
    }
    const previous = exploredMaskStateRef.current;
    const explored = document.fog.explored;
    const canAppend =
      previous?.canvas === exploredMask.canvas &&
      explored.length >= previous.strokes.length &&
      previous.strokes.every((stroke, index) => explored[index] === stroke);
    const startIndex = canAppend ? previous.strokes.length : 0;
    if (!canAppend) {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.globalCompositeOperation = "source-over";
      context.clearRect(
        0,
        0,
        exploredMask.canvas.width,
        exploredMask.canvas.height,
      );
    }
    context.setTransform(
      exploredMask.scale,
      0,
      0,
      exploredMask.scale,
      0,
      0,
    );
    for (let index = startIndex; index < explored.length; index += 1) {
      drawFogStroke(context, { ...explored[index], mode: "hide" });
    }
    context.setTransform(1, 0, 0, 1, 0, 0);
    exploredMaskStateRef.current = {
      canvas: exploredMask.canvas,
      strokes: explored,
    };
    fogLayerRef.current?.batchDraw();
  }, [document.fog.explored, exploredMask]);
  const applyFogPreview = useCallback(
    (stroke: FogStroke | null, flatPoints?: number[]) => {
      const line = fogPreviewLineRef.current;
      const rectangle = fogPreviewRectRef.current;
      const ellipse = fogPreviewEllipseRef.current;
      line?.visible(false);
      rectangle?.visible(false);
      ellipse?.visible(false);
      if (stroke) {
        const composite =
          stroke.mode === "reveal" ? "destination-out" : "source-over";
        if (stroke.shape === "rectangle") {
          const bounds = boundsFromPoints(stroke.points);
          rectangle?.setAttrs({
            ...bounds,
            visible: true,
            globalCompositeOperation: composite,
          });
        } else if (stroke.shape === "ellipse") {
          const bounds = boundsFromPoints(stroke.points);
          ellipse?.setAttrs({
            x: bounds.centerX,
            y: bounds.centerY,
            radiusX: bounds.width / 2,
            radiusY: bounds.height / 2,
            visible: true,
            globalCompositeOperation: composite,
          });
        } else {
          line?.setAttrs({
            points: flatPoints ?? pointsToFlat(stroke.points),
            strokeWidth: stroke.size,
            visible: true,
            globalCompositeOperation: composite,
          });
        }
      }
      if (hostRef.current) {
        hostRef.current.dataset.fogPreview = stroke?.shape ?? "";
      }
      fogLayerRef.current?.batchDraw();
    },
    [],
  );
  const applyMarqueePreview = useCallback(
    (box: { start: Point; end: Point } | null) => {
      const rect = marqueeRectRef.current;
      if (!rect) return;
      if (!box) {
        rect.visible(false);
      } else {
        const bounds = boundsFromPoints([box.start, box.end]);
        rect.setAttrs({ ...bounds, visible: true });
      }
      selectionLayerRef.current?.batchDraw();
    },
    [],
  );

  const selectionBounds = useMemo(() => {
    const tokenSet = new Set(multiTokenIds);
    const objectSet = new Set(multiObjectIds);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const token of document.tokens) {
      if (!tokenSet.has(token.id)) continue;
      const half = token.size / 2;
      minX = Math.min(minX, token.x - half);
      minY = Math.min(minY, token.y - half);
      maxX = Math.max(maxX, token.x + half);
      maxY = Math.max(maxY, token.y + half);
    }
    for (const object of document.objects) {
      if (!objectSet.has(object.id)) continue;
      minX = Math.min(minX, object.x - object.width / 2);
      minY = Math.min(minY, object.y - object.height / 2);
      maxX = Math.max(maxX, object.x + object.width / 2);
      maxY = Math.max(maxY, object.y + object.height / 2);
    }
    if (minX === Infinity) return null;
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }, [document.objects, document.tokens, multiObjectIds, multiTokenIds]);

  const applyDrawPreview = useCallback(
    (stroke: DrawStroke | null, flatPoints?: number[]) => {
      const line = drawPreviewLineRef.current;
      if (!line) {
        return;
      }
      if (stroke) {
        line.setAttrs({
          points: flatPoints ?? pointsToFlat(stroke.points),
          stroke: stroke.color,
          strokeWidth: stroke.size,
          visible: true,
        });
      } else {
        line.visible(false);
      }
      drawingsLayerRef.current?.batchDraw();
    },
    [],
  );
  const applyTemplatePreview = useCallback((template: AreaTemplate | null) => {
    const circle = templatePreviewCircleRef.current;
    const polygon = templatePreviewPolygonRef.current;
    const rectangle = templatePreviewRectRef.current;
    circle?.visible(false);
    polygon?.visible(false);
    rectangle?.visible(false);
    if (template) {
      const figure = templateFigure(template);
      const fill = withAlpha(template.color, TEMPLATE_FILL_ALPHA);
      if (figure.kind === "circle") {
        circle?.setAttrs({
          x: figure.x,
          y: figure.y,
          radius: figure.radius,
          fill,
          stroke: template.color,
          visible: true,
        });
      } else if (figure.kind === "polygon") {
        polygon?.setAttrs({
          points: figure.points,
          fill,
          stroke: template.color,
          visible: true,
        });
      } else {
        rectangle?.setAttrs({
          x: figure.x,
          y: figure.y,
          width: figure.width,
          height: figure.height,
          offsetY: figure.offsetY,
          rotation: figure.rotation,
          fill,
          stroke: template.color,
          visible: true,
        });
      }
    }
    drawingsLayerRef.current?.batchDraw();
  }, []);
  const setTemplateNodeVisible = useCallback((id: string, visible: boolean) => {
    const node = templateNodesRef.current.get(id);
    if (!node) {
      return;
    }
    node.visible(visible);
    node.getLayer()?.batchDraw();
  }, []);
  const cancelTemplateMove = useCallback(() => {
    const move = templateMoveRef.current;
    if (!move) {
      return;
    }
    templateMoveRef.current = null;
    applyTemplatePreview(null);
    setTemplateNodeVisible(move.id, true);
  }, [applyTemplatePreview, setTemplateNodeVisible]);
  useEffect(() => {
    window.addEventListener("pointercancel", cancelTemplateMove);
    window.addEventListener("blur", cancelTemplateMove);
    return () => {
      window.removeEventListener("pointercancel", cancelTemplateMove);
      window.removeEventListener("blur", cancelTemplateMove);
      cancelTemplateMove();
    };
  }, [cancelTemplateMove]);
  const applyDoorPreview = useCallback(
    (points: [Point, Point] | null, open?: boolean) => {
      const line = doorPreviewLineRef.current;
      const handle = doorPreviewHandleRef.current;
      if (!points) {
        line?.visible(false);
        handle?.visible(false);
        drawingsLayerRef.current?.batchDraw();
        return;
      }
      const [start, end] = points;
      const color = open ? DOOR_OPEN_COLOR : DOOR_CLOSED_COLOR;
      line?.setAttrs({
        points: [start.x, start.y, end.x, end.y],
        stroke: color,
        visible: true,
      });
      handle?.setAttrs({
        x: (start.x + end.x) / 2,
        y: (start.y + end.y) / 2,
        stroke: color,
        visible: true,
      });
      drawingsLayerRef.current?.batchDraw();
    },
    [],
  );
  const setDoorNodeVisible = useCallback((id: string, visible: boolean) => {
    const node = doorNodesRef.current.get(id);
    if (!node) {
      return;
    }
    node.visible(visible);
    node.getLayer()?.batchDraw();
  }, []);
  const cancelDoorMove = useCallback(() => {
    const move = doorMoveRef.current;
    if (!move) {
      return;
    }
    doorMoveRef.current = null;
    applyDoorPreview(null);
    setDoorNodeVisible(move.id, true);
  }, [applyDoorPreview, setDoorNodeVisible]);
  useEffect(() => {
    window.addEventListener("pointercancel", cancelDoorMove);
    window.addEventListener("blur", cancelDoorMove);
    return () => {
      window.removeEventListener("pointercancel", cancelDoorMove);
      window.removeEventListener("blur", cancelDoorMove);
      cancelDoorMove();
    };
  }, [cancelDoorMove]);
  const applyMeasurementPreview = useCallback(
    (next: LiveMeasurement | null) => {
      const layer = measurementLayerRef.current;
      if (!layer) {
        return;
      }
      if (!next) {
        layer.visible(false);
        layer.batchDraw();
        if (hostRef.current) {
          hostRef.current.dataset.measurement = "";
        }
        return;
      }
      const scale = Math.max(viewportRef.current.scale, MIN_ZOOM);
      const deltaX = next.end.x - next.start.x;
      const deltaY = next.end.y - next.start.y;
      const distance = Math.hypot(deltaX, deltaY);
      const bounds = {
        x: Math.min(next.start.x, next.end.x),
        y: Math.min(next.start.y, next.end.y),
        width: Math.abs(deltaX),
        height: Math.abs(deltaY),
        centerX: (next.start.x + next.end.x) / 2,
        centerY: (next.start.y + next.end.y) / 2,
      };
      const text =
        next.mode === "distance"
          ? `${formatMeasure((distance / document.grid.size) * document.grid.metersPerCell)} m`
          : `${formatMeasure((bounds.width / document.grid.size) * document.grid.metersPerCell)} × ${formatMeasure(
              (bounds.height / document.grid.size) *
                document.grid.metersPerCell,
            )} m · ${formatMeasure(
              (((bounds.width / document.grid.size) *
                document.grid.metersPerCell *
                bounds.height) /
                document.grid.size) *
                document.grid.metersPerCell,
            )} m²`;
      const labelWidth = (text.length * 7 + 24) / scale;
      measurementArrowRef.current?.setAttrs({
        points: [next.start.x, next.start.y, next.end.x, next.end.y],
        visible: next.mode === "distance",
        strokeWidth: 3 / scale,
        pointerLength: 10 / scale,
        pointerWidth: 9 / scale,
        dash: [9 / scale, 6 / scale],
        shadowBlur: 9 / scale,
      });
      measurementStartRef.current?.setAttrs({
        x: next.start.x,
        y: next.start.y,
        visible: next.mode === "distance",
        radius: 5 / scale,
        strokeWidth: 2 / scale,
      });
      measurementAreaRef.current?.setAttrs({
        ...bounds,
        visible: next.mode === "area",
        strokeWidth: 3 / scale,
        dash: [9 / scale, 6 / scale],
      });
      measurementLabelRef.current?.position({
        x: bounds.centerX,
        y: bounds.centerY,
      });
      measurementLabelBoxRef.current?.setAttrs({
        x: -labelWidth / 2,
        y: -17 / scale,
        width: labelWidth,
        height: 34 / scale,
        cornerRadius: 9 / scale,
        strokeWidth: 1.5 / scale,
      });
      measurementTextRef.current?.setAttrs({
        x: -labelWidth / 2,
        y: -6.5 / scale,
        width: labelWidth,
        text,
        fontSize: 12 / scale,
      });
      layer.visible(true);
      layer.batchDraw();
      if (hostRef.current) {
        hostRef.current.dataset.measurement = text;
      }
    },
    [document.grid.metersPerCell, document.grid.size],
  );
  useLayoutEffect(() => {
    if (!drawingRef.current) {
      applyFogPreview(fogPreviewOverlay);
    }
  }, [applyFogPreview, fogPreviewOverlay, size.height, size.width]);
  useLayoutEffect(() => {
    if (!measuringRef.current) {
      applyMeasurementPreview(measurementOverlay);
    }
  }, [applyMeasurementPreview, measurementOverlay, size.height, size.width]);
  useEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return;
    }
    let frame: number | null = null;
    const updateSize = () => {
      const bounds = host.getBoundingClientRect();
      const width = Math.max(1, Math.floor(bounds.width));
      const height = Math.max(1, Math.floor(bounds.height));
      setSize((current) =>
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
    observer.observe(host);
    return () => {
      if (frame !== null) {
        window.cancelAnimationFrame(frame);
      }
      observer.disconnect();
    };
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
      applyMeasurementPreview(null);
      onMeasurementChange?.(null);
      endGesture();
    }
  }, [applyMeasurementPreview, endGesture, onMeasurementChange, tool]);
  useEffect(() => {
    if (tool !== "fog-hide" && tool !== "fog-reveal") {
      drawingRef.current = false;
      draftStrokeRef.current = null;
      draftFlatPointsRef.current = [];
      applyFogPreview(null);
      onFogPreviewChange?.(null);
      endGesture();
    }
  }, [applyFogPreview, endGesture, onFogPreviewChange, tool]);
  useEffect(() => {
    if (tool !== "draw") {
      penDrawingRef.current = false;
      draftPenStrokeRef.current = null;
      draftPenFlatPointsRef.current = [];
      applyDrawPreview(null);
      onDrawPreviewChange?.(null);
      endGesture();
    }
  }, [applyDrawPreview, endGesture, onDrawPreviewChange, tool]);
  useEffect(() => {
    if (!penDrawingRef.current) {
      applyDrawPreview(drawPreviewOverlay);
    }
  }, [applyDrawPreview, drawPreviewOverlay, size.height, size.width]);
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
    const objectTransformer = objectTransformerRef.current;
    const selectedObject = selectedObjectId
      ? document.objects.find((object) => object.id === selectedObjectId)
      : null;
    const selectedNode = selectedObjectId
      ? objectNodesRef.current.get(selectedObjectId)
      : null;
    objectTransformer?.nodes(
      selectedNode && selectedObject && !selectedObject.locked
        ? [selectedNode]
        : [],
    );
    objectTransformer?.getLayer()?.batchDraw();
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
  const stackEntries = useMemo(
    () => getTabletopStackEntries(document),
    [document.objects, document.tokens],
  );
  const visibleWorldBounds = useMemo(() => {
    const scale = Math.max(viewport.scale, MIN_ZOOM);
    const margin = 160 / scale;
    return {
      left: -viewport.x / scale - margin,
      top: -viewport.y / scale - margin,
      right: (size.width - viewport.x) / scale + margin,
      bottom: (size.height - viewport.y) / scale + margin,
    };
  }, [size.height, size.width, viewport.scale, viewport.x, viewport.y]);
  const renderedStackEntries = useMemo(() => {
    if (
      !cullingEnabled ||
      !presentation ||
      stackEntries.length < ENTITY_CULLING_THRESHOLD ||
      size.width <= 1 ||
      size.height <= 1
    ) {
      return stackEntries;
    }
    const visible = stackEntries.filter(
      (entry) =>
        (entry.kind === "token" && entry.entity.id === selectedTokenId) ||
        (entry.kind === "object" && entry.entity.id === selectedObjectId) ||
        entityIntersectsViewport(entry, visibleWorldBounds),
    );
    return visible;
  }, [
    selectedObjectId,
    selectedTokenId,
    presentation,
    size.height,
    size.width,
    stackEntries,
    visibleWorldBounds,
  ]);
  const lowDetailEntities = performanceMode || viewport.scale < 0.42;
  const stackFans = useMemo(
    () => stackedTokenFans(document.tokens),
    [document.tokens],
  );
  const effectivePixelRatio = pixelRatio ?? renderPixelRatio(performanceMode);
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }
    for (const layer of stage.getLayers()) {
      if (layer.getCanvas().getPixelRatio() !== effectivePixelRatio) {
        layer.getCanvas().setPixelRatio(effectivePixelRatio);
      }
    }
    stage.batchDraw();
  }, [effectivePixelRatio, size.height, size.width]);
  const renderedDarkness = presentation
    ? document.lighting.darkness
    : document.lighting.darkness * EDITOR_DARKNESS_RELIEF;
  const selectedKeyboardEntry = stackEntries.find((entry) =>
    entry.kind === "token"
      ? entry.entity.id === selectedTokenId
      : entry.entity.id === selectedObjectId,
  );
  const announceEntry = useCallback((entry: (typeof stackEntries)[number]) => {
    const kindLabel = entry.kind === "token" ? "Token" : "Objeto";
    setKeyboardAnnouncement(
      `${kindLabel} ${entry.entity.name || "sem nome"} selecionado, posição ${Math.round(entry.entity.x)}, ${Math.round(entry.entity.y)}.`,
    );
  }, []);
  const handleKeyboard = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (presentation || event.ctrlKey || event.metaKey || event.altKey)
        return;
      const currentKey = selectedTokenId
        ? `token:${selectedTokenId}`
        : selectedObjectId
          ? `object:${selectedObjectId}`
          : null;
      const currentIndex = currentKey
        ? stackEntries.findIndex(
            (entry) => `${entry.kind}:${entry.entity.id}` === currentKey,
          )
        : -1;
      if (event.key === "Tab" && stackEntries.length > 0) {
        event.preventDefault();
        event.stopPropagation();
        const nextIndex = event.shiftKey
          ? currentIndex <= 0
            ? stackEntries.length - 1
            : currentIndex - 1
          : (currentIndex + 1) % stackEntries.length;
        const entry = stackEntries[nextIndex];
        if (entry.kind === "token") {
          onSelectObject(null);
          onSelectToken(entry.entity.id);
        } else {
          onSelectToken(null);
          onSelectObject(entry.entity.id);
        }
        announceEntry(entry);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onSelectToken(null);
        onSelectObject(null);
        hostRef.current?.blur();
        setKeyboardAnnouncement("Seleção encerrada. O foco saiu do canvas.");
        return;
      }
      const entry = currentIndex >= 0 ? stackEntries[currentIndex] : null;
      if (!entry) return;
      if (event.key === "Enter") {
        event.preventDefault();
        event.stopPropagation();
        announceEntry(entry);
        return;
      }
      const directions: Record<string, Point> = {
        ArrowLeft: { x: -1, y: 0 },
        ArrowRight: { x: 1, y: 0 },
        ArrowUp: { x: 0, y: -1 },
        ArrowDown: { x: 0, y: 1 },
      };
      const direction = directions[event.key];
      if (!direction) return;
      event.preventDefault();
      event.stopPropagation();
      if (entry.entity.locked) {
        setKeyboardAnnouncement(
          `${entry.entity.name || "Item"} está bloqueado.`,
        );
        return;
      }
      const distance = event.shiftKey ? document.grid.size : 1;
      const rawX = entry.entity.x + direction.x * distance;
      const rawY = entry.entity.y + direction.y * distance;
      if (entry.kind === "token") {
        const radius = entry.entity.size / 2;
        const x = clamp(
          event.shiftKey ? snapValue(rawX, document.grid.size, true) : rawX,
          radius,
          document.world.width - radius,
        );
        const y = clamp(
          event.shiftKey ? snapValue(rawY, document.grid.size, true) : rawY,
          radius,
          document.world.height - radius,
        );
        onUpdateToken(entry.entity.id, { x, y });
        setKeyboardAnnouncement(
          `Token ${entry.entity.name || "sem nome"}, posição ${Math.round(x)}, ${Math.round(y)}.`,
        );
      } else {
        const x = clamp(
          event.shiftKey ? snapValue(rawX, document.grid.size, true) : rawX,
          0,
          Math.max(0, document.world.width - entry.entity.width),
        );
        const y = clamp(
          event.shiftKey ? snapValue(rawY, document.grid.size, true) : rawY,
          0,
          Math.max(0, document.world.height - entry.entity.height),
        );
        onUpdateObject(entry.entity.id, { x, y });
        setKeyboardAnnouncement(
          `Objeto ${entry.entity.name || "sem nome"}, posição ${Math.round(x)}, ${Math.round(y)}.`,
        );
      }
    },
    [
      announceEntry,
      document.grid.size,
      document.world.height,
      document.world.width,
      onSelectObject,
      onSelectToken,
      onUpdateObject,
      onUpdateToken,
      presentation,
      selectedObjectId,
      selectedTokenId,
      stackEntries,
    ],
  );
  const drawGrid = useCallback(
    (context: Konva.Context, shape: Konva.Shape) => {
      if (!document.grid.visible) {
        return;
      }
      const step = Math.max(1, document.grid.size);
      context.beginPath();
      for (let x = step; x < document.world.width; x += step) {
        context.moveTo(x, 0);
        context.lineTo(x, document.world.height);
      }
      for (let y = step; y < document.world.height; y += step) {
        context.moveTo(0, y);
        context.lineTo(document.world.width, y);
      }
      context.strokeShape(shape);
    },
    [
      document.grid.size,
      document.grid.visible,
      document.world.height,
      document.world.width,
    ],
  );
  const backgroundGradientEnd = useMemo(
    () => ({ x: document.world.width, y: document.world.height }),
    [document.world.height, document.world.width],
  );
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
        beginViewportInteraction();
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
        const nextMeasurement: LiveMeasurement = {
          mode: tool === "measure" ? "distance" : "area",
          start: point,
          end: point,
        };
        beginGesture();
        measuringRef.current = true;
        measurementRef.current = nextMeasurement;
        applyMeasurementPreview(nextMeasurement);
        onMeasurementChange?.(nextMeasurement);
        return;
      }
      if ((tool === "fog-hide" || tool === "fog-reveal") && !presentation) {
        event.evt.preventDefault();
        beginGesture();
        drawingRef.current = true;
        const nextStroke: FogStroke = {
          id: createId("fog"),
          mode: tool === "fog-hide" ? "hide" : "reveal",
          points: [point],
          size: brushSize,
          shape: fogShape,
        };
        draftStrokeRef.current = nextStroke;
        draftFlatPointsRef.current = [point.x, point.y];
        applyFogPreview(nextStroke, draftFlatPointsRef.current);
        onFogPreviewChange?.(nextStroke);
        return;
      }
      if (tool === "door" && !presentation) {
        event.evt.preventDefault();
        const doorHit = doorAtPoint(document.doors, point);
        if (doorHit) {
          beginGesture();
          doorMoveRef.current = {
            id: doorHit.id,
            origin: point,
            points: [doorHit.points[0], doorHit.points[1]],
          };
          setDoorNodeVisible(doorHit.id, false);
          applyDoorPreview(
            [doorHit.points[0], doorHit.points[1]],
            doorHit.open,
          );
          return;
        }
        beginGesture();
        doorDraftingRef.current = true;
        doorDraftPointsRef.current = [point, point];
        applyDoorPreview([point, point], false);
        return;
      }
      if (tool === "template" && !presentation) {
        event.evt.preventDefault();
        const hit = templateAtPoint(document.templates, point);
        if (hit) {
          beginGesture();
          templateMoveRef.current = {
            id: hit.id,
            origin: point,
            points: [hit.points[0], hit.points[1]],
          };
          setTemplateNodeVisible(hit.id, false);
          applyTemplatePreview(hit);
          return;
        }
        beginGesture();
        templatingRef.current = true;
        const nextTemplate: AreaTemplate = {
          id: createId("template"),
          shape: templateShape,
          points: [point, point],
          color: drawColor,
          size: Math.max(8, document.grid.size),
        };
        draftTemplateRef.current = nextTemplate;
        applyTemplatePreview(nextTemplate);
        return;
      }
      if (tool === "draw" && !presentation) {
        event.evt.preventDefault();
        beginGesture();
        penDrawingRef.current = true;
        const nextStroke: DrawStroke = {
          id: createId("draw"),
          color: drawColor,
          size: drawSize,
          points: [point],
        };
        draftPenStrokeRef.current = nextStroke;
        draftPenFlatPointsRef.current = [point.x, point.y];
        applyDrawPreview(nextStroke, draftPenFlatPointsRef.current);
        onDrawPreviewChange?.(nextStroke);
        return;
      }
      const selectedBackground =
        event.target === event.currentTarget ||
        event.target.name() === "stage-background";
      if (tool === "select" && !presentation && selectedBackground) {
        onSelectToken(null);
        onSelectObject(null);
        if (!event.evt.shiftKey) {
          onMarqueeSelect?.([], []);
        }
        marqueeRef.current = { start: point, end: point };
        applyMarqueePreview(marqueeRef.current);
      }
    },
    [
      brushSize,
      fogShape,
      onAddToken,
      onAddObject,
      applyDoorPreview,
      applyFogPreview,
      applyDrawPreview,
      applyMarqueePreview,
      applyMeasurementPreview,
      applyTemplatePreview,
      beginGesture,
      document.doors,
      document.grid.size,
      document.templates,
      drawColor,
      drawSize,
      setDoorNodeVisible,
      setTemplateNodeVisible,
      templateShape,
      onMarqueeSelect,
      onDrawPreviewChange,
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
        applyViewportPreview({
          x: rightPan.stage.x + pointer.x - rightPan.pointer.x,
          y: rightPan.stage.y + pointer.y - rightPan.pointer.y,
          scale: stage.scaleX(),
        });
        onPointerWorldChange?.(pointerInWorld());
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
        applyMeasurementPreview(nextMeasurement);
        onMeasurementChange?.(nextMeasurement);
        return;
      }
      if (marqueeRef.current) {
        const marqueePoint = pointerInWorld();
        if (!marqueePoint) {
          return;
        }
        event.evt.preventDefault();
        marqueeRef.current = { ...marqueeRef.current, end: marqueePoint };
        applyMarqueePreview(marqueeRef.current);
        return;
      }
      if (doorMoveRef.current) {
        const movePoint = pointerInWorld();
        const move = doorMoveRef.current;
        if (!movePoint) {
          return;
        }
        event.evt.preventDefault();
        const deltaX = movePoint.x - move.origin.x;
        const deltaY = movePoint.y - move.origin.y;
        const originalDoor = document.doors.find(
          (candidate) => candidate.id === move.id,
        );
        if (!originalDoor) {
          return;
        }
        const translated: [Point, Point] = [
          {
            x: clamp(move.points[0].x + deltaX, 0, document.world.width),
            y: clamp(move.points[0].y + deltaY, 0, document.world.height),
          },
          {
            x: clamp(move.points[1].x + deltaX, 0, document.world.width),
            y: clamp(move.points[1].y + deltaY, 0, document.world.height),
          },
        ];
        applyDoorPreview(translated, originalDoor.open);
        return;
      }
      if (doorDraftingRef.current) {
        const draftPoint = pointerInWorld();
        const draft = doorDraftPointsRef.current;
        if (!draftPoint || !draft) {
          return;
        }
        event.evt.preventDefault();
        const nextDraft: [Point, Point] = [draft[0], draftPoint];
        doorDraftPointsRef.current = nextDraft;
        applyDoorPreview(nextDraft, false);
        return;
      }
      if (templateMoveRef.current) {
        const movePoint = pointerInWorld();
        const move = templateMoveRef.current;
        if (!movePoint) {
          return;
        }
        event.evt.preventDefault();
        const deltaX = movePoint.x - move.origin.x;
        const deltaY = movePoint.y - move.origin.y;
        const original = document.templates.find(
          (candidate) => candidate.id === move.id,
        );
        if (!original) {
          return;
        }
        const translated: [Point, Point] = [
          {
            x: clamp(move.points[0].x + deltaX, 0, document.world.width),
            y: clamp(move.points[0].y + deltaY, 0, document.world.height),
          },
          {
            x: clamp(move.points[1].x + deltaX, 0, document.world.width),
            y: clamp(move.points[1].y + deltaY, 0, document.world.height),
          },
        ];
        applyTemplatePreview({ ...original, points: translated });
        return;
      }
      if (templatingRef.current) {
        const templatePoint = pointerInWorld();
        const currentTemplate = draftTemplateRef.current;
        if (!templatePoint || !currentTemplate) {
          return;
        }
        event.evt.preventDefault();
        const nextTemplate = {
          ...currentTemplate,
          points: [currentTemplate.points[0], templatePoint],
        };
        draftTemplateRef.current = nextTemplate;
        applyTemplatePreview(nextTemplate);
        return;
      }
      if (penDrawingRef.current) {
        if ("touches" in event.evt && event.evt.touches.length > 1) {
          penDrawingRef.current = false;
          draftPenStrokeRef.current = null;
          draftPenFlatPointsRef.current = [];
          applyDrawPreview(null);
          onDrawPreviewChange?.(null);
          return;
        }
        const penPoint = pointerInWorld();
        const currentPen = draftPenStrokeRef.current;
        if (!penPoint || !currentPen) {
          return;
        }
        event.evt.preventDefault();
        const flat = draftPenFlatPointsRef.current;
        const previousX = flat[flat.length - 2];
        const previousY = flat[flat.length - 1];
        if (Math.hypot(penPoint.x - previousX, penPoint.y - previousY) < 2) {
          return;
        }
        flat.push(penPoint.x, penPoint.y);
        const nextPen = {
          ...currentPen,
          points: [...currentPen.points, penPoint],
        };
        draftPenStrokeRef.current = nextPen;
        applyDrawPreview(nextPen, flat);
        onDrawPreviewChange?.(nextPen);
        return;
      }
      if (!drawingRef.current) {
        return;
      }
      if ("touches" in event.evt && event.evt.touches.length > 1) {
        drawingRef.current = false;
        draftStrokeRef.current = null;
        draftFlatPointsRef.current = [];
        applyFogPreview(null);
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
        applyFogPreview(nextStroke);
        onFogPreviewChange?.(nextStroke);
        return;
      }
      const previous = current.points[current.points.length - 1];
      const distance = Math.hypot(point.x - previous.x, point.y - previous.y);
      if (distance < Math.max(2, current.size * 0.04)) {
        return;
      }
      current.points.push(point);
      draftFlatPointsRef.current.push(point.x, point.y);
      applyFogPreview(current, draftFlatPointsRef.current);
      onFogPreviewChange?.({ ...current, points: [...current.points] });
    },
    [
      document.doors,
      document.templates,
      document.world.height,
      document.world.width,
      applyDoorPreview,
      applyFogPreview,
      applyDrawPreview,
      applyMarqueePreview,
      applyMeasurementPreview,
      applyTemplatePreview,
      onDrawPreviewChange,
      onFogPreviewChange,
      onMeasurementChange,
      onPointerWorldChange,
      pointerInWorld,
    ],
  );
  const endDrawing = useCallback(() => {
    if (rightPanRef.current) {
      rightPanRef.current = null;
      setRightPanning(false);
      commitViewport();
      return;
    }
    if (marqueeRef.current) {
      const box = marqueeRef.current;
      marqueeRef.current = null;
      applyMarqueePreview(null);
      const bounds = boundsFromPoints([box.start, box.end]);
      if (bounds.width >= 4 && bounds.height >= 4) {
        const right = bounds.x + bounds.width;
        const bottom = bounds.y + bounds.height;
        const overlaps = (
          cx: number,
          cy: number,
          halfW: number,
          halfH: number,
        ) =>
          cx + halfW >= bounds.x &&
          cx - halfW <= right &&
          cy + halfH >= bounds.y &&
          cy - halfH <= bottom;

        const tokenIds = document.tokens
          .filter(
            (token) =>
              !token.locked &&
              overlaps(token.x, token.y, token.size / 2, token.size / 2),
          )
          .map((token) => token.id);
        const objectIds = document.objects
          .filter(
            (object) =>
              !object.locked &&
              overlaps(object.x, object.y, object.width / 2, object.height / 2),
          )
          .map((object) => object.id);
        onMarqueeSelect?.(tokenIds, objectIds);
      }
      endGesture();
      return;
    }
    if (measuringRef.current) {
      measuringRef.current = false;
      endGesture();
      return;
    }
    if (doorMoveRef.current) {
      const move = doorMoveRef.current;
      doorMoveRef.current = null;
      endGesture();
      applyDoorPreview(null);
      setDoorNodeVisible(move.id, true);
      const point = pointerInWorld();
      if (point) {
        const deltaX = point.x - move.origin.x;
        const deltaY = point.y - move.origin.y;
        if (Math.hypot(deltaX, deltaY) < DOOR_HIT_TOLERANCE) {
          onToggleDoor?.(move.id);
        } else {
          const translated = [
            {
              x: clamp(move.points[0].x + deltaX, 0, document.world.width),
              y: clamp(move.points[0].y + deltaY, 0, document.world.height),
            },
            {
              x: clamp(move.points[1].x + deltaX, 0, document.world.width),
              y: clamp(move.points[1].y + deltaY, 0, document.world.height),
            },
          ];
          onMoveDoor?.(move.id, translated);
        }
      }
      return;
    }
    if (doorDraftingRef.current) {
      doorDraftingRef.current = false;
      endGesture();
      const draft = doorDraftPointsRef.current;
      doorDraftPointsRef.current = null;
      applyDoorPreview(null);
      if (
        draft &&
        Math.hypot(draft[1].x - draft[0].x, draft[1].y - draft[0].y) >=
          DOOR_HIT_TOLERANCE
      ) {
        onAddDoor?.({
          id: createId("door"),
          points: [draft[0], draft[1]],
          open: false,
        });
      }
      return;
    }
    if (templateMoveRef.current) {
      const move = templateMoveRef.current;
      templateMoveRef.current = null;
      endGesture();
      applyTemplatePreview(null);
      setTemplateNodeVisible(move.id, true);
      const point = pointerInWorld();
      if (point) {
        const deltaX = point.x - move.origin.x;
        const deltaY = point.y - move.origin.y;
        if (Math.hypot(deltaX, deltaY) < TEMPLATE_CLICK_TOLERANCE) {
          onRemoveAreaTemplate?.(move.id);
        } else {
          const translated = [
            {
              x: clamp(move.points[0].x + deltaX, 0, document.world.width),
              y: clamp(move.points[0].y + deltaY, 0, document.world.height),
            },
            {
              x: clamp(move.points[1].x + deltaX, 0, document.world.width),
              y: clamp(move.points[1].y + deltaY, 0, document.world.height),
            },
          ];
          onMoveAreaTemplate?.(move.id, translated);
        }
      }
      return;
    }
    if (templatingRef.current) {
      templatingRef.current = false;
      endGesture();
      const currentTemplate = draftTemplateRef.current;
      draftTemplateRef.current = null;
      applyTemplatePreview(null);
      if (
        currentTemplate &&
        Math.hypot(
          currentTemplate.points[1].x - currentTemplate.points[0].x,
          currentTemplate.points[1].y - currentTemplate.points[0].y,
        ) >= TEMPLATE_CLICK_TOLERANCE
      ) {
        onAddAreaTemplate?.(currentTemplate);
      }
      return;
    }
    if (penDrawingRef.current) {
      penDrawingRef.current = false;
      endGesture();
      const currentPen = draftPenStrokeRef.current;
      draftPenStrokeRef.current = null;
      draftPenFlatPointsRef.current = [];
      applyDrawPreview(null);
      onDrawPreviewChange?.(null);
      if (currentPen) {
        const points =
          currentPen.points.length === 1
            ? [
                currentPen.points[0],
                {
                  x: clamp(
                    currentPen.points[0].x + 0.01,
                    0,
                    document.world.width,
                  ),
                  y: clamp(
                    currentPen.points[0].y + 0.01,
                    0,
                    document.world.height,
                  ),
                },
              ]
            : currentPen.points;
        onAddDrawStroke({ ...currentPen, points: [...points] });
      }
      return;
    }
    if (!drawingRef.current) {
      endGesture();
      return;
    }
    drawingRef.current = false;
    endGesture();
    const current = draftStrokeRef.current;
    draftStrokeRef.current = null;
    draftFlatPointsRef.current = [];
    applyFogPreview(null);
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
      onAddFogStroke({ ...current, points: [...points] });
    }
  }, [
    commitViewport,
    document.world.height,
    document.world.width,
    applyDoorPreview,
    applyFogPreview,
    applyDrawPreview,
    applyMarqueePreview,
    applyTemplatePreview,
    document.objects,
    document.templates,
    document.tokens,
    endGesture,
    onMarqueeSelect,
    onAddAreaTemplate,
    onAddDoor,
    onAddDrawStroke,
    onAddFogStroke,
    onMoveAreaTemplate,
    onMoveDoor,
    onRemoveAreaTemplate,
    onToggleDoor,
    onDrawPreviewChange,
    onFogPreviewChange,
    pointerInWorld,
    setDoorNodeVisible,
    setTemplateNodeVisible,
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
      beginViewportInteraction();
      applyViewportPreview({
        scale,
        x: pointer.x - worldPoint.x * scale,
        y: pointer.y - worldPoint.y * scale,
      });
      scheduleViewportCommit(VIEWPORT_SETTLE_MS);
    },
    [applyViewportPreview, beginViewportInteraction, scheduleViewportCommit],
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
      draftFlatPointsRef.current = [];
      applyFogPreview(null);
      penDrawingRef.current = false;
      draftPenStrokeRef.current = null;
      draftPenFlatPointsRef.current = [];
      applyDrawPreview(null);
      templatingRef.current = false;
      draftTemplateRef.current = null;
      cancelTemplateMove();
      applyTemplatePreview(null);
      doorDraftingRef.current = false;
      doorDraftPointsRef.current = null;
      cancelDoorMove();
      applyDoorPreview(null);
      measuringRef.current = false;
      measurementRef.current = null;
      applyMeasurementPreview(null);
      onMeasurementChange?.(null);
      onFogPreviewChange?.(null);
      onDrawPreviewChange?.(null);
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
      beginViewportInteraction();
      applyViewportPreview({
        scale,
        x: center.x - worldPoint.x * scale,
        y: center.y - worldPoint.y * scale,
      });
      scheduleViewportCommit(VIEWPORT_SETTLE_MS);
      pinchRef.current = { center, distance };
    },
    [
      applyViewportPreview,
      applyDoorPreview,
      applyFogPreview,
      applyDrawPreview,
      applyMeasurementPreview,
      applyTemplatePreview,
      beginViewportInteraction,
      cancelDoorMove,
      cancelTemplateMove,
      continueDrawing,
      onDrawPreviewChange,
      onFogPreviewChange,
      onMeasurementChange,
      scheduleViewportCommit,
    ],
  );
  const cursor = rightPanning
    ? "grabbing"
    : tool === "pan" || presentation
      ? "grab"
      : tool === "token" || tool === "object"
        ? "copy"
        : tool === "fog-hide" ||
            tool === "fog-reveal" ||
            tool === "draw" ||
            tool === "template" ||
            tool === "door" ||
            tool === "measure" ||
            tool === "measure-area"
          ? "crosshair"
          : "default";
  const diagnostics = useMemo(() => {
    if (!import.meta.env.DEV) {
      return null;
    }
    return {
      stackOrder: stackEntries
        .map((entry) => `${entry.kind}:${entry.entity.id}`)
        .join(","),
      animatedTokenCount: document.tokens.filter((token) =>
        isGifImageSource(token.imageDataUrl),
      ).length,
    };
  }, [document.tokens, stackEntries]);
  const moverFrameRef = useRef<number | null>(null);
  const moverDirtyLayersRef = useRef(new Set<Konva.Layer>());
  useEffect(() => {
    if (!onRegisterEntityMover) {
      return;
    }
    const scheduleDraw = (layer: Konva.Layer | null) => {
      if (!layer) {
        return;
      }
      moverDirtyLayersRef.current.add(layer);
      if (moverFrameRef.current !== null) {
        return;
      }
      moverFrameRef.current = window.requestAnimationFrame(() => {
        moverFrameRef.current = null;
        const layers = moverDirtyLayersRef.current;
        for (const dirty of layers) {
          if (dirty.getStage()) {
            dirty.drawScene();
          }
        }
        layers.clear();
      });
    };
    const moveNode = (
      node: Konva.Group | undefined,
      x: number,
      y: number,
    ): boolean => {
      if (!node) {
        return false;
      }
      node.position({ x, y });
      scheduleDraw(node.getLayer());
      return true;
    };
    onRegisterEntityMover({
      moveToken: (tokenId, x, y) =>
        moveNode(tokenNodesRef.current.get(tokenId), x, y),
      moveObject: (objectId, x, y) =>
        moveNode(objectNodesRef.current.get(objectId), x, y),
    });
    return () => {
      if (moverFrameRef.current !== null) {
        window.cancelAnimationFrame(moverFrameRef.current);
        moverFrameRef.current = null;
      }
      moverDirtyLayersRef.current.clear();
      onRegisterEntityMover(null);
    };
  }, [onRegisterEntityMover]);
  const handleTokenNodeReady = useCallback(
    (tokenId: string, node: Konva.Group | null) => {
      if (node) {
        tokenNodesRef.current.set(tokenId, node);
      } else {
        tokenNodesRef.current.delete(tokenId);
      }
    },
    [],
  );
  const handleObjectNodeReady = useCallback(
    (objectId: string, node: Konva.Group | null) => {
      if (node) {
        objectNodesRef.current.set(objectId, node);
      } else {
        objectNodesRef.current.delete(objectId);
      }
    },
    [],
  );
  const dragSelectionWith = useCallback(
    (
      anchorKind: "token" | "object",
      anchorId: string,
      position: Pick<TokenEntity, "x" | "y">,
      final: boolean,
    ): boolean => {
      const tokenSet = new Set(multiTokenIdsRef.current);
      const objectSet = new Set(multiObjectIdsRef.current);
      const anchorGroupId =
        anchorKind === "token"
          ? groupIdByTokenIdRef.current.get(anchorId)
          : undefined;
      const inSelection =
        anchorKind === "token"
          ? tokenSet.has(anchorId) || anchorGroupId !== undefined
          : objectSet.has(anchorId);
      if (!inSelection) {
        return false;
      }

      const current = documentRef.current;
      if (anchorGroupId) {
        for (const token of current.tokens) {
          if (token.groupId === anchorGroupId) tokenSet.add(token.id);
        }
      }

      const anchor =
        anchorKind === "token"
          ? current.tokens.find((token) => token.id === anchorId)
          : current.objects.find((object) => object.id === anchorId);
      if (!anchor) return false;

      const deltaX = position.x - anchor.x;
      const deltaY = position.y - anchor.y;
      const moves: Array<{
        kind: "token" | "object";
        id: string;
        x: number;
        y: number;
      }> = [];
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      const grow = (cx: number, cy: number, halfW: number, halfH: number) => {
        minX = Math.min(minX, cx - halfW);
        minY = Math.min(minY, cy - halfH);
        maxX = Math.max(maxX, cx + halfW);
        maxY = Math.max(maxY, cy + halfH);
      };

      for (const token of current.tokens) {
        if (!tokenSet.has(token.id) || token.locked) continue;
        const half = token.size / 2;
        const x =
          token.id === anchorId
            ? position.x
            : clamp(token.x + deltaX, half, current.world.width - half);
        const y =
          token.id === anchorId
            ? position.y
            : clamp(token.y + deltaY, half, current.world.height - half);
        if (token.id !== anchorId) {
          tokenNodesRef.current.get(token.id)?.position({ x, y });
        }
        grow(x, y, half, half);
        moves.push({ kind: "token", id: token.id, x, y });
        onPreviewTokenRef.current?.(token.id, { x, y }, final);
      }
      for (const object of current.objects) {
        if (!objectSet.has(object.id) || object.locked) continue;
        const x =
          object.id === anchorId
            ? position.x
            : clamp(object.x + deltaX, 0, current.world.width);
        const y =
          object.id === anchorId
            ? position.y
            : clamp(object.y + deltaY, 0, current.world.height);
        if (object.id !== anchorId) {
          objectNodesRef.current.get(object.id)?.position({ x, y });
        }
        grow(x, y, object.width / 2, object.height / 2);
        moves.push({ kind: "object", id: object.id, x, y });
        onPreviewObjectRef.current?.(object.id, { x, y }, final);
      }

      const box = groupBoxRef.current;
      if (box && minX !== Infinity) {
        box.setAttrs({
          x: minX - 6,
          y: minY - 6,
          width: maxX - minX + 12,
          height: maxY - minY + 12,
        });
        if (hostRef.current) {
          hostRef.current.dataset.groupBox = `${minX},${minY},${maxX},${maxY}`;
        }
      }

      entitiesLayerRef.current?.batchDraw();
      interactionLayerRef.current?.batchDraw();
      selectionLayerRef.current?.batchDraw();
      if (final) {
        onMoveSelectionRef.current?.(moves);
      }
      return true;
    },
    [],
  );
  const handleTokenPreview = useCallback(
    (
      tokenId: string,
      position: Pick<TokenEntity, "x" | "y">,
      final?: boolean,
    ) => {
      if (dragSelectionWith("token", tokenId, position, final === true)) {
        return;
      }
      onPreviewTokenRef.current?.(tokenId, position, final);
    },
    [dragSelectionWith],
  );
  const handleObjectPreview = useCallback(
    (
      objectId: string,
      position: Pick<ObjectEntity, "x" | "y">,
      final?: boolean,
    ) => {
      if (dragSelectionWith("object", objectId, position, final === true)) {
        return;
      }
      onPreviewObjectRef.current?.(objectId, position, final);
    },
    [dragSelectionWith],
  );
  const handleTokenDragSelect = useCallback(
    (tokenId: string) => {
      if (multiTokenIdsRef.current.includes(tokenId)) {
        return;
      }
      onSelectToken(tokenId);
    },
    [onSelectToken],
  );
  const handleObjectDragSelect = useCallback(
    (objectId: string) => {
      if (multiObjectIdsRef.current.includes(objectId)) {
        return;
      }
      onSelectObject(objectId);
    },
    [onSelectObject],
  );
  const renderStackEntry = (entry: (typeof renderedStackEntries)[number]) => {
    if (entry.kind === "token") {
      const token = entry.entity;
      return (
        <MemoTokenNode
          key={`token-${token.id}`}
          token={token}
          animationFps={animationFps}
          selected={token.id === selectedTokenId}
          presentation={presentation}
          tool={tool}
          tapSelectsWhilePanning={tapSelectsWhilePanning}
          worldWidth={document.world.width}
          worldHeight={document.world.height}
          lowDetail={lowDetailEntities}
          stackFanX={stackFans.get(token.id)?.x ?? 0}
          stackFanY={stackFans.get(token.id)?.y ?? 0}
          animationsPausedRef={gestureOpenRef}
          animationDrawDeferredRef={animationDrawDeferredRef}
          interactionLayerRef={interactionLayerRef}
          onInteractionStart={beginGesture}
          onInteractionEnd={endGesture}
          onSelect={onSelectToken}
          onUpdate={onUpdateToken}
          onPreview={handleTokenPreview}
          onNodeReady={handleTokenNodeReady}
          onDragSelect={handleTokenDragSelect}
        />
      );
    }
    const object = entry.entity;
    return (
      <MemoObjectNode
        key={`object-${object.id}`}
        object={object}
        imageDataUrl={objectImages.get(object.libraryId) ?? null}
        selected={object.id === selectedObjectId}
        presentation={presentation}
        tool={tool}
        tapSelectsWhilePanning={tapSelectsWhilePanning}
        worldWidth={document.world.width}
        worldHeight={document.world.height}
        lowDetail={lowDetailEntities}
        interactionLayerRef={interactionLayerRef}
        onInteractionStart={beginGesture}
        onInteractionEnd={endGesture}
        onSelect={onSelectObject}
        onUpdate={onUpdateObject}
        onPreview={handleObjectPreview}
        onNodeReady={handleObjectNodeReady}
        onDragSelect={handleObjectDragSelect}
      />
    );
  };
  return (
    <div
      ref={hostRef}
      className="stage-host"
      tabIndex={presentation ? -1 : 0}
      role="application"
      aria-label="Canvas da mesa. Tab percorre entidades; setas movem a seleção; Shift mais setas move uma célula; Escape sai."
      style={{ cursor }}
      data-fit-mode={fitMode}
      data-tool={tool}
      data-fog-shape={fogShape}
      data-world-width={document.world.width}
      data-world-height={document.world.height}
      data-token-count={document.tokens.length}
      data-object-count={document.objects.length}
      data-stack-order={diagnostics?.stackOrder}
      data-keyboard-selected={
        selectedKeyboardEntry
          ? `${selectedKeyboardEntry.kind}:${selectedKeyboardEntry.entity.id}`
          : ""
      }
      data-keyboard-position={
        selectedKeyboardEntry
          ? `${selectedKeyboardEntry.entity.x},${selectedKeyboardEntry.entity.y}`
          : ""
      }
      data-animated-token-count={diagnostics?.animatedTokenCount}
      data-fog-stroke-count={document.fog.strokes.length}
      data-fog-preview={fogPreviewOverlay?.shape ?? ""}
      data-drawing-count={document.drawings.length}
      data-performance-mode={performanceMode ? "low" : "full"}
      data-viewport-x={viewport.x.toFixed(2)}
      data-viewport-y={viewport.y.toFixed(2)}
      data-viewport-scale={viewport.scale.toFixed(4)}
      data-measurement=""
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={handleKeyboard}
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
          onDragStart={(event) => {
            if (event.target !== event.currentTarget) {
              return;
            }
            beginViewportInteraction();
          }}
          onDragMove={(event) => {
            if (event.target !== event.currentTarget) {
              return;
            }
            viewportRef.current = {
              x: event.target.x(),
              y: event.target.y(),
              scale: event.target.scaleX(),
            };
            applyViewportPreview(viewportRef.current);
          }}
          onDragEnd={(event) => {
            if (event.target !== event.currentTarget) {
              return;
            }
            viewportRef.current = {
              x: event.target.x(),
              y: event.target.y(),
              scale: event.target.scaleX(),
            };
            commitViewport();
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
          <Layer
            ref={backgroundLayerRef}
            name="background-layer"
            listening={!presentation}
            hitGraphEnabled={!presentation}
          >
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
              fillLinearGradientStartPoint={BACKGROUND_GRADIENT_START}
              fillLinearGradientEndPoint={backgroundGradientEnd}
              fillLinearGradientColorStops={BACKGROUND_GRADIENT_STOPS}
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

          <Layer ref={gridLayerRef} name="grid-layer" listening={false}>
            <Shape
              sceneFunc={drawGrid}
              stroke={document.grid.color}
              strokeWidth={1 / viewport.scale}
              opacity={document.grid.opacity}
              perfectDrawEnabled={false}
              listening={false}
            />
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

          <Layer
            ref={entitiesLayerRef}
            name="entities-layer"
            listening={!presentation}
            hitGraphEnabled={!presentation}
          >
            {renderedStackEntries.map(renderStackEntry)}
          </Layer>

          <Layer
            ref={interactionLayerRef}
            name="interaction-layer"
            listening={!presentation}
            hitGraphEnabled={!presentation}
          />

          <Layer
            ref={selectionLayerRef}
            name="selection-layer"
            listening={!presentation}
            hitGraphEnabled={!presentation}
          >
            <Rect
              ref={groupBoxRef}
              x={selectionBounds ? selectionBounds.x - 6 : 0}
              y={selectionBounds ? selectionBounds.y - 6 : 0}
              width={selectionBounds ? selectionBounds.width + 12 : 0}
              height={selectionBounds ? selectionBounds.height + 12 : 0}
              visible={Boolean(selectionBounds) && !presentation}
              stroke="#93a0f5"
              strokeWidth={2 / viewport.scale}
              dash={[8 / viewport.scale, 5 / viewport.scale]}
              fill="rgba(147, 160, 245, 0.07)"
              listening={false}
              perfectDrawEnabled={false}
            />
            <Rect
              ref={marqueeRectRef}
              visible={false}
              stroke="#93a0f5"
              strokeWidth={1.5 / viewport.scale}
              dash={[6 / viewport.scale, 4 / viewport.scale]}
              fill="rgba(147, 160, 245, 0.13)"
              listening={false}
              perfectDrawEnabled={false}
            />
            {!presentation ? (
              <>
                <Transformer
                  ref={transformerRef}
                  rotateEnabled
                  keepRatio
                  flipEnabled={false}
                  enabledAnchors={TOKEN_TRANSFORMER_ANCHORS}
                  anchorFill="#f7f7f8"
                  anchorStroke="#111318"
                  anchorStrokeWidth={2}
                  anchorSize={11}
                  borderStroke="#f7f7f8"
                  borderStrokeWidth={1.5}
                  borderDash={TRANSFORMER_BORDER_DASH}
                  boundBoxFunc={constrainTokenTransformerBox}
                />
                <Transformer
                  ref={objectTransformerRef}
                  rotateEnabled
                  keepRatio={selectedObject?.lockAspectRatio ?? false}
                  flipEnabled={false}
                  enabledAnchors={OBJECT_TRANSFORMER_ANCHORS}
                  anchorFill="#e0e7ff"
                  anchorStroke="#312e81"
                  anchorStrokeWidth={2}
                  anchorSize={11}
                  borderStroke="#a5b4fc"
                  borderStrokeWidth={1.5}
                  borderDash={TRANSFORMER_BORDER_DASH}
                />
              </>
            ) : null}
          </Layer>

          <Layer ref={drawingsLayerRef} name="drawings-layer" listening={false}>
            {renderedDarkness > 0 ? (
              <Rect
                name="scene-darkness"
                x={0}
                y={0}
                width={document.world.width}
                height={document.world.height}
                fill={document.lighting.color}
                opacity={renderedDarkness}
                listening={false}
                perfectDrawEnabled={false}
              />
            ) : null}
            {document.drawings.map((stroke) => (
              <Line
                key={stroke.id}
                points={pointsToFlat(stroke.points)}
                stroke={stroke.color}
                strokeWidth={stroke.size}
                lineCap="round"
                lineJoin="round"
                tension={0.25}
                perfectDrawEnabled={false}
                listening={false}
              />
            ))}
            <Line
              ref={drawPreviewLineRef}
              points={[]}
              visible={false}
              lineCap="round"
              lineJoin="round"
              tension={0.25}
              perfectDrawEnabled={false}
              listening={false}
            />
            {document.templates.map((template) => (
              <TemplateShape
                key={template.id}
                template={template}
                shapeRef={(node) => {
                  if (node) {
                    templateNodesRef.current.set(template.id, node);
                  } else {
                    templateNodesRef.current.delete(template.id);
                  }
                }}
              />
            ))}
            <Circle
              ref={templatePreviewCircleRef}
              visible={false}
              radius={0}
              strokeWidth={2}
              dash={TEMPLATE_PREVIEW_DASH}
              perfectDrawEnabled={false}
              listening={false}
            />
            <Line
              ref={templatePreviewPolygonRef}
              visible={false}
              points={EMPTY_POINTS}
              closed
              strokeWidth={2}
              dash={TEMPLATE_PREVIEW_DASH}
              perfectDrawEnabled={false}
              listening={false}
            />
            <Rect
              ref={templatePreviewRectRef}
              visible={false}
              width={0}
              height={0}
              strokeWidth={2}
              dash={TEMPLATE_PREVIEW_DASH}
              perfectDrawEnabled={false}
              listening={false}
            />
            {document.doors.map((door) => (
              <DoorShape
                key={door.id}
                door={door}
                shapeRef={(node) => {
                  if (node) {
                    doorNodesRef.current.set(door.id, node);
                  } else {
                    doorNodesRef.current.delete(door.id);
                  }
                }}
              />
            ))}
            <Line
              ref={doorPreviewLineRef}
              visible={false}
              points={EMPTY_POINTS}
              strokeWidth={DOOR_LINE_WIDTH}
              lineCap="round"
              perfectDrawEnabled={false}
              listening={false}
            />
            <Circle
              ref={doorPreviewHandleRef}
              visible={false}
              radius={DOOR_HANDLE_RADIUS}
              fill="rgba(9, 10, 14, 0.88)"
              strokeWidth={2}
              perfectDrawEnabled={false}
              listening={false}
            />
          </Layer>

          <Layer
            ref={fogLayerRef}
            name="fog-layer"
            listening={false}
            opacity={presentation ? 1 : 0.72}
          >
            {fogMask ? (
              <KonvaImage
                image={fogMask.canvas}
                x={0}
                y={0}
                width={document.world.width}
                height={document.world.height}
                listening={false}
                perfectDrawEnabled={false}
              />
            ) : document.fog.baseHidden ? (
              <Rect
                x={0}
                y={0}
                width={document.world.width}
                height={document.world.height}
                fill="#050507"
                perfectDrawEnabled={false}
              />
            ) : null}
            {!fogMask
              ? document.fog.strokes.map((stroke) => {
                  const composite =
                    stroke.mode === "reveal"
                      ? "destination-out"
                      : "source-over";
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
                })
              : null}
            {exploredMask ? (
              <KonvaImage
                image={exploredMask.canvas}
                x={0}
                y={0}
                width={document.world.width}
                height={document.world.height}
                globalCompositeOperation="destination-out"
                opacity={EXPLORED_MEMORY_ALPHA}
                listening={false}
                perfectDrawEnabled={false}
              />
            ) : null}
            <Line
              ref={fogPreviewLineRef}
              visible={false}
              points={EMPTY_POINTS}
              stroke="#050507"
              lineCap="round"
              lineJoin="round"
              tension={0.25}
              perfectDrawEnabled={false}
              listening={false}
            />
            <Rect
              ref={fogPreviewRectRef}
              visible={false}
              fill="#050507"
              perfectDrawEnabled={false}
              listening={false}
            />
            <Ellipse
              ref={fogPreviewEllipseRef}
              visible={false}
              radiusX={0}
              radiusY={0}
              fill="#050507"
              perfectDrawEnabled={false}
              listening={false}
            />
          </Layer>

          <Layer
            ref={measurementLayerRef}
            name="measurement-layer"
            listening={false}
            visible={false}
          >
            <Arrow
              ref={measurementArrowRef}
              points={EMPTY_POINTS}
              visible={false}
              stroke="#67d8ff"
              fill="#67d8ff"
              shadowColor="#06141d"
              shadowOpacity={0.8}
            />
            <Circle
              ref={measurementStartRef}
              visible={false}
              fill="#06141d"
              stroke="#67d8ff"
            />
            <Rect
              ref={measurementAreaRef}
              visible={false}
              fill="rgba(103, 216, 255, 0.12)"
              stroke="#67d8ff"
            />
            <Group ref={measurementLabelRef}>
              <Rect
                ref={measurementLabelBoxRef}
                fill="rgba(7, 13, 18, 0.94)"
                stroke="#67d8ff"
              />
              <Text
                ref={measurementTextRef}
                align="center"
                fill="#e7f8ff"
                fontFamily="Inter, Arial, sans-serif"
                fontStyle="bold"
              />
            </Group>
          </Layer>
        </Stage>
      ) : null}
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {keyboardAnnouncement}
      </span>
    </div>
  );
}
