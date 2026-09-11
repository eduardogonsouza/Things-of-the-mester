import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type ReactNode,
  type SetStateAction,
} from "react";
import { Badge } from "@/components/Badge";
import { DRAW_COLORS, TOKEN_COLORS } from "@/helpers/palette";
import "@/styles/editor.css";
import "@/styles/panels.css";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/AlertDialog";
import { Button } from "@/components/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/Dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/DropdownMenu";
import { Input } from "@/components/Input";
import { Label } from "@/components/Label";
import { Separator } from "@/components/Separator";
import { Slider } from "@/components/Slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ToggleGroup";
import { toast as notify } from "sonner";
import { LuBrush, LuCheck, LuCircle, LuCommand, LuCrosshair, LuDoorClosed, LuDownload, LuEllipsis, LuEraser, LuEye, LuEyeClosed, LuEyeOff, LuFocus, LuFolderOpen, LuGrid3X3, LuLoaderCircle, LuMinus, LuPen, LuPentagon, LuPlus, LuRectangleHorizontal, LuRedo2, LuRuler, LuSparkles, LuTrash2, LuTriangle, LuUndo2, LuUpload } from "react-icons/lu";
import { LogoMark } from "@/components/LogoMark";
import {
  PlayerMonitor,
} from "@/pages/tabletop/components/PlayerMonitor";
import { ObjectInspector } from "@/pages/tabletop/components/ObjectInspector";
import { ObjectLibraryPanel } from "@/pages/tabletop/components/ObjectLibraryPanel";
import { TokenLibraryPanel } from "@/pages/tabletop/components/TokenLibraryPanel";
import { TabletopStage, type Viewport } from "@/components/TabletopStage";
import {
  QuickDice,
  EMPTY_QUICK_DICE_STATE,
  type QuickDiceState,
} from "@/pages/tabletop/components/QuickDice";
import { AudioPanel } from "@/pages/tabletop/components/AudioPanel";
import { CommandPalette } from "@/pages/tabletop/components/CommandPalette";
import { InitiativeTracker } from "@/pages/tabletop/components/InitiativeTracker";
import { OnboardingOverlay } from "@/pages/tabletop/components/OnboardingOverlay";
import { EditorToolbar, type PanelType } from "@/components/EditorToolbar";
import type { RollResult } from "@/helpers/dice";
import {
  EMPTY_ACCOUNT_LIBRARY,
  imageToDataUrl,
  isAccountLibraryId,
  ACCOUNT_ID_PREFIX,
  type AccountLibrarySnapshot,
} from "@/stores/sync/accountLibrary";
import { stableUuidFrom } from "@/stores/sync/libraryPipeline";
import { TokenInspector } from "@/pages/tabletop/components/TokenInspector";
import { SelectionToolbar } from "@/pages/tabletop/components/SelectionToolbar";
import { BackgroundInspector } from "@/pages/tabletop/components/BackgroundInspector";
import {
  resumeBackgroundWork,
  suspendBackgroundWork,
} from "@/stores/sync/interactionGate";
import {
  clamp,
  createBlankScene,
  createId,
  createInitialDocument,
  getTabletopStackEntries,
  computeDoorFogBounds,
  MAX_AREA_TEMPLATES,
  MAX_DOORS,
  MAX_TOKEN_IMAGE_VARIANTS,
  normalizeImportedDocument,
  projectScene,
  syncActiveScene,
  type Point,
  type AreaTemplate,
  type AreaTemplateShape,
  type DoorMarker,
  type DrawStroke,
  type FogStroke,
  type FogShape,
  type SceneLighting,
  type ObjectEntity,
  type ObjectLibraryItem,
  type AudioLibraryItem,
  type AudioTrackKind,
  type SceneAudio,
  type InitiativeState,
  type TabletopDocument,
  type TabletopScene,
  type TokenEntity,
  type TokenLibraryItem,
  type Tool,
} from "@/helpers/model";
import {
  exportDocument,
  MAX_IMAGE_FILE_SIZE_MB,
  OBJECT_IMAGE_MAX_EDGE,
  readImageFile,
  TOKEN_IMAGE_MAX_EDGE,
  readJsonFile,
} from "@/helpers/assets/files";
import {
  pauseSoundtrack,
  playEffect,
  resumeBlockedAudio,
  resumeSoundtrack,
  seekSoundtrack,
  setSoundtrack,
  setSoundtrackEndedListener,
  shutdownAudioEngine,
  stopEffect,
} from "@/stores/audioEngine";
import {
  createAudioItemFromFile,
  createAudioItemFromUrl,
  AUDIO_FILE_ACCEPT,
} from "@/helpers/audioLibrary";
import { deleteAudioBlob } from "@/stores/audioStore";
import {
  useAudioEngineState,
  useAudioSettings,
} from "@/hooks/useAudioSettings";
import { rememberRecoveryDocument } from "@/stores/recovery";
import { localTabletopStore, type TabletopStore } from "@/stores/tabletopStore";
import { usePerformanceMode } from "@/hooks/usePerformanceMode";
import { LayersPanel } from "@/pages/tabletop/components/LayersPanel";
import { SceneTabs } from "@/pages/tabletop/components/SceneTabs";
import {
  applyDocumentCommand,
  changeSetForCommand,
  createAppendDrawStrokeCommand,
  createAppendFogStrokeCommand,
  createReplaceDrawingsCommand,
  createPatchObjectCommand,
  createPatchTokenCommand,
  createReplaceFogCommand,
  createReplaceDoorsCommand,
  createReplaceTemplatesCommand,
  createStructuralCommand,
  trimDocumentCommandHistory,
  type ReversibleDocumentCommand,
} from "@/helpers/documentCommands";
import {
  diffTabletopChangeSet,
  emptyTabletopChangeSet,
  mergeTabletopChangeSets,
  type TabletopChangeSet,
} from "@/stores/persistenceChange";
import { useLiveBroadcaster } from "@/hooks/useLiveBroadcaster";

type SidePanel = PanelType;
type SaveStatus = "loading" | "saved" | "pending" | "saving" | "error";
type ToastTone = "neutral" | "success" | "warning" | "error";

const SEEN_CONTENT_SCENES_KEY = "mester_seen_content_scenes";

function readSeenContentScenes(): Set<string> {
  try {
    const raw = localStorage.getItem(SEEN_CONTENT_SCENES_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(
          parsed.filter((value): value is string => typeof value === "string"),
        )
      : new Set();
  } catch {
    return new Set();
  }
}

function persistSeenContentScene(sceneId: string, scenes: Set<string>): void {
  try {
    localStorage.setItem(
      SEEN_CONTENT_SCENES_KEY,
      JSON.stringify([...scenes, sceneId]),
    );
  } catch {}
}

function pickNextPlaylistTrack(
  playlist: string[],
  currentId: string,
  shuffle: boolean,
): string | null {
  if (playlist.length === 0) return null;

  if (shuffle) {
    const candidates = playlist.filter((id) => id !== currentId);
    const pool = candidates.length > 0 ? candidates : playlist;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  const index = playlist.indexOf(currentId);
  if (index < 0) return playlist[0];
  return playlist[(index + 1) % playlist.length];
}

const MAX_HISTORY = 60;
const MAX_HISTORY_STRUCTURAL_COST = 100_000;
const LOCAL_SAVE_INTERVAL_MS = 20_000;
const MOBILE_LAYOUT_QUERY = "(max-width: 800px)";

function matchesMobileLayout(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia(MOBILE_LAYOUT_QUERY).matches
  );
}

interface ContentTally {
  scenes: number;
  tokens: number;
  objects: number;
}

function tallyRawContent(raw: unknown): ContentTally {
  const tally: ContentTally = { scenes: 0, tokens: 0, objects: 0 };
  if (typeof raw !== "object" || raw === null) {
    return tally;
  }

  const source = raw as Record<string, unknown>;
  const scenes = Array.isArray(source.scenes) ? source.scenes : null;

  if (scenes && scenes.length > 0) {
    tally.scenes = scenes.length;
    for (const scene of scenes) {
      if (typeof scene !== "object" || scene === null) continue;
      const entry = scene as Record<string, unknown>;
      if (Array.isArray(entry.tokens)) tally.tokens += entry.tokens.length;
      if (Array.isArray(entry.objects)) tally.objects += entry.objects.length;
    }
    return tally;
  }

  tally.scenes = 1;
  if (Array.isArray(source.tokens)) tally.tokens = source.tokens.length;
  if (Array.isArray(source.objects)) tally.objects = source.objects.length;
  return tally;
}

function tallyDocumentContent(document: TabletopDocument): ContentTally {
  return {
    scenes: document.scenes.length,
    tokens: document.scenes.reduce(
      (total, scene) => total + scene.tokens.length,
      0,
    ),
    objects: document.scenes.reduce(
      (total, scene) => total + scene.objects.length,
      0,
    ),
  };
}

function describeImportLosses(
  before: ContentTally,
  after: ContentTally,
): string | null {
  const losses: string[] = [];
  const lostScenes = before.scenes - after.scenes;
  const lostTokens = before.tokens - after.tokens;
  const lostObjects = before.objects - after.objects;

  if (lostScenes > 0) {
    losses.push(`${lostScenes} ${lostScenes === 1 ? "cena" : "cenas"}`);
  }
  if (lostTokens > 0) {
    losses.push(`${lostTokens} ${lostTokens === 1 ? "token" : "tokens"}`);
  }
  if (lostObjects > 0) {
    losses.push(`${lostObjects} ${lostObjects === 1 ? "objeto" : "objetos"}`);
  }

  return losses.length > 0 ? losses.join(", ") : null;
}
const DEFAULT_RAIL_WIDTH = 360;
const MIN_RAIL_WIDTH = 260;
const MAX_RAIL_WIDTH = 640;
const STATIC_OBJECT_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

function validateObjectImageFile(file: File): void {
  if (!STATIC_OBJECT_IMAGE_TYPES.has(file.type.trim().toLowerCase())) {
    throw new Error("Use uma imagem PNG, JPEG ou WebP para objetos.");
  }
}

function readImageDimensions(
  dataUrl: string,
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      if (image.naturalWidth > 0 && image.naturalHeight > 0) {
        resolve({ width: image.naturalWidth, height: image.naturalHeight });
      } else {
        reject(new Error("A imagem do objeto não possui dimensões válidas."));
      }
    };
    image.onerror = () =>
      reject(new Error("Não foi possível ler as dimensões da imagem."));
    image.src = dataUrl;
  });
}

function fitObjectImageToGrid(
  image: { width: number; height: number },
  gridSize: number,
): { width: number; height: number } {
  const longestSide = Math.max(24, gridSize * 2);
  const scale = longestSide / Math.max(image.width, image.height);
  return {
    width: Math.max(12, image.width * scale),
    height: Math.max(12, image.height * scale),
  };
}

function objectNameFromFile(file: File, fallback: string): string {
  const withoutExtension = file.name.replace(/\.[^.]+$/, "").trim();
  return (withoutExtension || fallback).slice(0, 48);
}

function doorFogStrokeId(doorId: string): string {
  return `door-fog-${doorId}`;
}

function nextFrontStackOrder(
  document: Pick<TabletopDocument, "tokens" | "objects">,
): number {
  const entries = getTabletopStackEntries(document);
  return entries.length === 0
    ? 0
    : Math.max(...entries.map((entry) => entry.order)) + 1;
}

function stackOrderForNewObject(
  document: Pick<TabletopDocument, "tokens" | "objects">,
  layer: ObjectEntity["layer"],
): number {
  const entries = getTabletopStackEntries(document);
  if (layer === "above-tokens" || entries.length === 0) {
    return entries.length === 0
      ? 0
      : Math.max(...entries.map((entry) => entry.order)) + 1;
  }

  const tokenOrders = entries
    .filter((entry) => entry.kind === "token")
    .map((entry) => entry.order);
  return tokenOrders.length > 0
    ? Math.min(...tokenOrders) - 1
    : Math.max(...entries.map((entry) => entry.order)) + 1;
}

type TokenImageState = Pick<TokenEntity, "imageDataUrl" | "variants">;

function replaceActiveTokenImage(
  current: TokenImageState,
  dataUrl: string,
): TokenImageState {
  const variants = [...current.variants];
  const activeIndex = current.imageDataUrl
    ? variants.indexOf(current.imageDataUrl)
    : -1;

  if (activeIndex >= 0) {
    variants[activeIndex] = dataUrl;
  } else {
    variants.unshift(dataUrl);
  }

  return {
    imageDataUrl: dataUrl,
    variants: variants
      .filter((variant, index) => variants.indexOf(variant) === index)
      .slice(0, MAX_TOKEN_IMAGE_VARIANTS),
  };
}

function appendTokenImageVariant(
  current: TokenImageState,
  dataUrl: string,
): TokenImageState {
  const variants = [...current.variants];
  if (current.imageDataUrl && !variants.includes(current.imageDataUrl)) {
    variants.unshift(current.imageDataUrl);
  }

  if (
    !variants.includes(dataUrl) &&
    variants.length < MAX_TOKEN_IMAGE_VARIANTS
  ) {
    variants.push(dataUrl);
  }

  return {
    imageDataUrl: current.imageDataUrl ?? dataUrl,
    variants,
  };
}

function removeTokenImageVariant(
  current: TokenImageState,
  index: number,
): TokenImageState {
  const variants = [...current.variants];
  const [removed] = variants.splice(index, 1);

  return {
    imageDataUrl:
      removed && current.imageDataUrl === removed
        ? (variants[0] ?? null)
        : current.imageDataUrl,
    variants,
  };
}

interface SelectionEntry {
  kind: "token" | "object";
  id: string;
  x: number;
  y: number;
  halfWidth: number;
  halfHeight: number;
}

interface SelectionMove {
  kind: "token" | "object";
  id: string;
  x: number;
  y: number;
}

interface TabletopClipboard {
  sceneId: string;
  tokens: TokenEntity[];
  objects: ObjectEntity[];
}

type SelectionAlignMode =
  | "left"
  | "center-x"
  | "right"
  | "top"
  | "center-y"
  | "bottom";

const POSITION_EPSILON = 0.01;

function tokenGroupMembers(
  document: TabletopDocument,
  tokenId: string,
): string[] | null {
  const token = document.tokens.find((entry) => entry.id === tokenId);
  if (!token?.groupId) return null;

  const members = document.tokens
    .filter((entry) => entry.groupId === token.groupId)
    .map((entry) => entry.id);
  return members.length > 1 ? members : null;
}

function cloneTokenEntity(token: TokenEntity): TokenEntity {
  const clone: TokenEntity = { ...token, variants: [...token.variants] };
  if (token.hp) clone.hp = { ...token.hp };
  if (token.conditions) clone.conditions = [...token.conditions];
  return clone;
}

function movedEntries(
  entries: SelectionEntry[],
  nextPosition: (entry: SelectionEntry, index: number) => { x: number; y: number },
): SelectionMove[] {
  const moves: SelectionMove[] = [];
  entries.forEach((entry, index) => {
    const { x, y } = nextPosition(entry, index);
    if (
      Math.abs(x - entry.x) > POSITION_EPSILON ||
      Math.abs(y - entry.y) > POSITION_EPSILON
    ) {
      moves.push({ kind: entry.kind, id: entry.id, x, y });
    }
  });
  return moves;
}

function alignedPositions(
  entries: SelectionEntry[],
  mode: SelectionAlignMode,
): SelectionMove[] {
  const left = Math.min(...entries.map((entry) => entry.x - entry.halfWidth));
  const right = Math.max(...entries.map((entry) => entry.x + entry.halfWidth));
  const top = Math.min(...entries.map((entry) => entry.y - entry.halfHeight));
  const bottom = Math.max(...entries.map((entry) => entry.y + entry.halfHeight));

  return movedEntries(entries, (entry) => {
    switch (mode) {
      case "left":
        return { x: left + entry.halfWidth, y: entry.y };
      case "center-x":
        return { x: (left + right) / 2, y: entry.y };
      case "right":
        return { x: right - entry.halfWidth, y: entry.y };
      case "top":
        return { x: entry.x, y: top + entry.halfHeight };
      case "center-y":
        return { x: entry.x, y: (top + bottom) / 2 };
      case "bottom":
        return { x: entry.x, y: bottom - entry.halfHeight };
    }
  });
}

function distributedPositions(
  entries: SelectionEntry[],
  axis: "horizontal" | "vertical",
): SelectionMove[] {
  const horizontal = axis === "horizontal";
  const half = (entry: SelectionEntry) =>
    horizontal ? entry.halfWidth : entry.halfHeight;
  const center = (entry: SelectionEntry) => (horizontal ? entry.x : entry.y);

  const ordered = [...entries].sort((a, b) => center(a) - center(b));
  const start = center(ordered[0]) - half(ordered[0]);
  const end =
    center(ordered[ordered.length - 1]) + half(ordered[ordered.length - 1]);
  const occupied = ordered.reduce((total, entry) => total + half(entry) * 2, 0);
  const gap = (end - start - occupied) / (ordered.length - 1);

  let cursor = start;
  const targets = new Map<string, number>();
  for (const entry of ordered) {
    targets.set(`${entry.kind}:${entry.id}`, cursor + half(entry));
    cursor += half(entry) * 2 + gap;
  }

  return movedEntries(entries, (entry) => {
    const target = targets.get(`${entry.kind}:${entry.id}`) ?? center(entry);
    return horizontal
      ? { x: target, y: entry.y }
      : { x: entry.x, y: target };
  });
}

function uniqueEntityName(
  baseName: string,
  takenNames: Iterable<string>,
): string {
  const name = baseName.trim() || "Token";
  const taken = new Set(takenNames);
  if (!taken.has(name)) {
    return name;
  }

  const numbered = /^(.*\S)\s+(\d+)$/.exec(name);
  const stem = numbered ? numbered[1] : name;
  let suffix = numbered ? Number(numbered[2]) + 1 : 2;
  while (taken.has(`${stem} ${suffix}`)) {
    suffix += 1;
  }
  return `${stem} ${suffix}`;
}

function objectFromLibraryItem(
  item: ObjectLibraryItem,
  document: TabletopDocument,
  point?: Point,
): ObjectEntity {
  const offset = (document.objects.length % 6) * 18;
  const rawPoint = point ?? {
    x: document.world.width / 2 + offset,
    y: document.world.height / 2 + offset,
  };

  return {
    id: createId("object"),
    libraryId: item.id,
    name: item.name || "Objeto",
    x: clamp(rawPoint.x, 0, document.world.width),
    y: clamp(rawPoint.y, 0, document.world.height),
    width: item.defaultWidth,
    height: item.defaultHeight,
    rotation: 0,
    visible: true,
    locked: false,
    opacity: 1,
    mirrorX: false,
    mirrorY: false,
    lockAspectRatio: item.lockAspectRatio,
    layer: item.defaultLayer,
    stackOrder: stackOrderForNewObject(document, item.defaultLayer),
  };
}

function duplicateSceneSnapshot(
  scene: TabletopScene,
  name: string,
): TabletopScene {
  const doorIdMap = new Map(
    scene.doors.map((door) => [door.id, createId("door")]),
  );
  const DOOR_FOG_PREFIX = "door-fog-";
  const remapFogStrokeId = (strokeId: string): string => {
    if (strokeId.startsWith(DOOR_FOG_PREFIX)) {
      const newDoorId = doorIdMap.get(strokeId.slice(DOOR_FOG_PREFIX.length));
      if (newDoorId) {
        return doorFogStrokeId(newDoorId);
      }
    }
    return createId("fog");
  };

  return {
    ...scene,
    id: createId("scene"),
    name,
    world: { ...scene.world },
    background: { ...scene.background },
    grid: { ...scene.grid },
    objects: scene.objects.map((object) => ({
      ...object,
      id: createId("object"),
    })),
    tokens: scene.tokens.map((token) => ({
      ...token,
      variants: [...token.variants],
      id: createId("token"),
    })),
    fog: {
      ...scene.fog,
      strokes: scene.fog.strokes.map((stroke) => ({
        ...stroke,
        id: remapFogStrokeId(stroke.id),
        points: stroke.points.map((point) => ({ ...point })),
      })),
      explored: scene.fog.explored.map((stroke) => ({
        ...stroke,
        id: remapFogStrokeId(stroke.id),
        points: stroke.points.map((point) => ({ ...point })),
      })),
    },
    drawings: scene.drawings.map((stroke) => ({
      ...stroke,
      id: createId("draw"),
      points: stroke.points.map((point) => ({ ...point })),
    })),
    templates: scene.templates.map((template) => ({
      ...template,
      id: createId("template"),
      points: template.points.map((point) => ({ ...point })),
    })),
    doors: scene.doors.map((door) => ({
      ...door,
      id: doorIdMap.get(door.id) ?? createId("door"),
      points: door.points.map((point) => ({ ...point })),
    })),
    lighting: { ...scene.lighting },
  };
}

interface ConfirmationState {
  title: string;
  description: string;
  actionLabel: string;
  action: () => void;
}

interface PendingImageDrop {
  file: File;
  point: Point;
}

type BestiaryTarget = { kind: "token" } | { kind: "library"; itemId: string };

export interface BestiaryPanelContext {
  creatureId: string | null;
  token: TokenEntity | null;
  onLinkCreature: (creatureId: string | null) => void;
  onPatchToken: (patch: Partial<TokenEntity>) => void;
  onRoll: (result: RollResult) => void;
  onClose: () => void;
}

export interface EditorAppProps {
  store?: TabletopStore;
  topbarNavigation?: ReactNode;
  topbarStatus?: ReactNode;
  remoteTabletopId?: string;
  renderBestiary?: (context: BestiaryPanelContext) => ReactNode;
  accountLibrary?: AccountLibrarySnapshot;
}

export function EditorApp({
  store = localTabletopStore,
  topbarNavigation,
  topbarStatus,
  remoteTabletopId,
  renderBestiary,
  accountLibrary = EMPTY_ACCOUNT_LIBRARY,
}: EditorAppProps = {}) {
  const initialDocument = useMemo(() => createInitialDocument(), []);
  const [tabletop, setTabletop] = useState<TabletopDocument>(initialDocument);
  const tabletopRef = useRef(tabletop);
  const clipboardRef = useRef<TabletopClipboard | null>(null);
  const pastRef = useRef<ReversibleDocumentCommand[]>([]);
  const futureRef = useRef<ReversibleDocumentCommand[]>([]);
  const [historyRevision, setHistoryRevision] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("loading");
  const [isMobileLayout, setIsMobileLayout] = useState(matchesMobileLayout);
  const [tool, setTool] = useState<Tool>(() =>
    matchesMobileLayout() ? "pan" : "select",
  );
  const [spacePanning, setSpacePanning] = useState(false);
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const [selectedLibraryId, setSelectedLibraryId] = useState<string | null>(
    null,
  );
  const [selectedObjectLibraryId, setSelectedObjectLibraryId] = useState<
    string | null
  >(null);
  const [panel, setPanel] = useState<SidePanel>(null);
  const [bestiaryTarget, setBestiaryTarget] = useState<BestiaryTarget>({
    kind: "token",
  });
  const [brushSize, setBrushSize] = useState(120);
  const [fogShape, setFogShape] = useState<FogShape>("brush");
  const [templateShape, setTemplateShape] =
    useState<AreaTemplateShape>("circle");
  const [multiTokenIds, setMultiTokenIds] = useState<string[]>([]);
  const [multiObjectIds, setMultiObjectIds] = useState<string[]>([]);
  const [drawColor, setDrawColor] = useState(DRAW_COLORS[0]);
  const [drawSize, setDrawSize] = useState(6);
  const [viewport, setViewport] = useState<Viewport>({
    x: 0,
    y: 0,
    scale: 1,
  });
  const [syncViewport, setSyncViewport] = useState(false);
  const [fitRequest, setFitRequest] = useState(0);
  const [menusCollapsed, setMenusCollapsed] = useState(false);
  const [playerMonitorOpen, setPlayerMonitorOpen] = useState(false);
  const [performanceMode, setPerformanceMode] = usePerformanceMode();
  const [moreOpen, setMoreOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [seenContentScenes, setSeenContentScenes] = useState<Set<string>>(() =>
    readSeenContentScenes(),
  );
  const [railWidth, setRailWidth] = useState(DEFAULT_RAIL_WIDTH);
  const [quickDiceState, setQuickDiceState] = useState<QuickDiceState>(
    EMPTY_QUICK_DICE_STATE,
  );
  const audioSettings = useAudioSettings();
  const audioEngineState = useAudioEngineState();
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<ConfirmationState | null>(
    null,
  );
  const [pendingImageDrop, setPendingImageDrop] =
    useState<PendingImageDrop | null>(null);
  const [editorStatus, setEditorStatus] = useState<{
    message: string;
    revision: number;
  } | null>(null);

  useEffect(() => {
    const query = window.matchMedia(MOBILE_LAYOUT_QUERY);
    const sync = () => setIsMobileLayout(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  const backgroundInputRef = useRef<HTMLInputElement | null>(null);
  const tokenInputRef = useRef<HTMLInputElement | null>(null);
  const variantInputRef = useRef<HTMLInputElement | null>(null);
  const libraryInputRef = useRef<HTMLInputElement | null>(null);
  const libraryVariantInputRef = useRef<HTMLInputElement | null>(null);
  const libraryImageTargetRef = useRef<string | null>(null);
  const libraryVariantTargetRef = useRef<string | null>(null);
  const objectInputRef = useRef<HTMLInputElement | null>(null);
  const objectImageTargetRef = useRef<string | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const audioImportKindRef = useRef<AudioTrackKind>("music");
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const appRef = useRef<HTMLDivElement | null>(null);
  const queuedSaveRef = useRef<{
    document: TabletopDocument;
    changes: TabletopChangeSet;
  } | null>(null);
  const dirtyChangesRef = useRef<TabletopChangeSet | null>(null);
  const saveRunningRef = useRef(false);
  const saveRetryTimerRef = useRef<number | null>(null);
  const saveRetryAttemptRef = useRef(0);
  const mountedRef = useRef(true);

  const live = useLiveBroadcaster(tabletop, remoteTabletopId);

  const interactionDepthRef = useRef(0);
  const saveDeferredRef = useRef(false);
  const structuralSaveNeededRef = useRef(false);
  const idleCallbackRef = useRef<number | null>(null);

  useEffect(() => {
    rememberRecoveryDocument(tabletop);
  }, [tabletop]);

  const publishRoll = useCallback(
    (result: RollResult) => {
      setQuickDiceState((prev) =>
        prev.history[0]?.id === result.id
          ? prev
          : {
              ...prev,
              currentResult: result,
              history: [result, ...prev.history].slice(0, 30),
            },
      );
      setEditorStatus({
        message: result.label
          ? `${result.label}: ${result.total}`
          : `Rolagem ${result.count}${result.die.toUpperCase()}: ${result.total}`,
        revision: Date.now(),
      });
      notify(`${result.label ? `${result.label} · ` : "Rolagem: "}${result.total}`);
      live.publishDiceRoll({
        id: result.id,
        die: result.die,
        count: result.count,
        modifier: result.modifier,
        total: result.total,
        ...(result.label ? { label: result.label } : {}),
      });
    },
    [live],
  );

  const showToast = useCallback(
    (message: string, tone: ToastTone = "neutral") => {
      if (tone === "error") {
        notify.error(message, { duration: 5000 });
        return;
      }
      if (tone === "warning") {
        notify.warning(message, { duration: 3600 });
        return;
      }
      setEditorStatus({ message, revision: Date.now() });
    },
    [],
  );

  useEffect(() => {
    if (!editorStatus) return;
    const timer = window.setTimeout(() => setEditorStatus(null), 4_000);
    return () => window.clearTimeout(timer);
  }, [editorStatus]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      queuedSaveRef.current = null;
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (syncViewport) {
      live.publishCamera(viewport);
    }
  }, [live, syncViewport, viewport]);

  useEffect(() => {
    let active = true;

    void store
      .load()
      .then((saved) => {
        if (!active) {
          return;
        }

        if (saved) {
          tabletopRef.current = saved;
          setTabletop(saved);
        } else {
          dirtyChangesRef.current = emptyTabletopChangeSet();
          structuralSaveNeededRef.current = true;
        }
        setHydrated(true);
        setSaveStatus("saved");
      })
      .catch(() => {
        if (!active) {
          return;
        }
        setHydrated(true);
        setSaveStatus("error");
        showToast("Não foi possível abrir o salvamento local.", "error");
      });

    return () => {
      active = false;
    };
  }, [showToast, store]);

  const queueSave = useCallback(
    (document: TabletopDocument, changes: TabletopChangeSet) => {
      const queued = queuedSaveRef.current;
      queuedSaveRef.current = {
        document,
        changes: mergeTabletopChangeSets(queued?.changes ?? null, changes),
      };
    },
    [],
  );

  const flushQueuedSave = useCallback(async () => {
    if (saveRunningRef.current) {
      return;
    }

    saveRunningRef.current = true;
    try {
      while (queuedSaveRef.current !== null) {
        const pending = queuedSaveRef.current;
        queuedSaveRef.current = null;
        try {
          await store.save(pending.document, pending.changes);
        } catch (error) {
          dirtyChangesRef.current = mergeTabletopChangeSets(
            pending.changes,
            dirtyChangesRef.current ?? pending.changes,
          );
          throw error;
        }
      }

      if (mountedRef.current) {
        setSaveStatus(
          dirtyChangesRef.current === null ? "saved" : "pending",
        );
      }
      saveRetryAttemptRef.current = 0;
      if (saveRetryTimerRef.current !== null) {
        window.clearTimeout(saveRetryTimerRef.current);
        saveRetryTimerRef.current = null;
      }
    } catch {
      const queuedSave = queuedSaveRef.current;
      queuedSaveRef.current = null;
      let changes = dirtyChangesRef.current;
      if (queuedSave !== null) {
        changes = mergeTabletopChangeSets(changes, queuedSave.changes);
      }
      dirtyChangesRef.current = changes;
      if (mountedRef.current) {
        setSaveStatus("error");
        showToast("O navegador não conseguiu salvar a mesa.", "error");

        if (
          saveRetryTimerRef.current === null &&
          saveRetryAttemptRef.current < 5
        ) {
          const attempt = saveRetryAttemptRef.current + 1;
          saveRetryAttemptRef.current = attempt;
          const delay = Math.min(1_000 * 2 ** (attempt - 1), 16_000);
          saveRetryTimerRef.current = window.setTimeout(() => {
            saveRetryTimerRef.current = null;
            const changes = dirtyChangesRef.current;
            if (!changes) return;
            if (interactionDepthRef.current > 0) {
              saveDeferredRef.current = true;
              return;
            }
            dirtyChangesRef.current = null;
            queueSave(tabletopRef.current, changes);
            setSaveStatus("saving");
            void flushQueuedSave();
          }, delay);
        }
      }
    } finally {
      saveRunningRef.current = false;
    }
  }, [queueSave, showToast, store]);

  const runDurableSave = useCallback(() => {
    saveDeferredRef.current = false;
    if (idleCallbackRef.current !== null) {
      return;
    }

    const start = () => {
      idleCallbackRef.current = null;
      const changes = dirtyChangesRef.current;
      if (!changes) return;
      dirtyChangesRef.current = null;
      if (mountedRef.current) setSaveStatus("saving");
      queueSave(tabletopRef.current, changes);
      void flushQueuedSave();
    };

    const scheduler = (
      globalThis as unknown as {
        requestIdleCallback?: (
          callback: () => void,
          options?: { timeout: number },
        ) => number;
      }
    ).requestIdleCallback;

    if (typeof scheduler === "function") {
      idleCallbackRef.current = scheduler(start, { timeout: 1_000 });
    } else {
      idleCallbackRef.current = window.setTimeout(start, 0);
    }
  }, [flushQueuedSave, queueSave]);

  const scheduleDurableSave = useCallback(() => {
    if (interactionDepthRef.current > 0) {
      saveDeferredRef.current = true;
      return;
    }

    runDurableSave();
  }, [runDurableSave]);

  const handleInteractionStart = useCallback(() => {
    interactionDepthRef.current += 1;
    suspendBackgroundWork();
  }, []);

  const handleInteractionEnd = useCallback(() => {
    interactionDepthRef.current = Math.max(0, interactionDepthRef.current - 1);
    resumeBackgroundWork();
    if (interactionDepthRef.current > 0) {
      return;
    }

    live.publishScene(tabletopRef.current);

  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    if (dirtyChangesRef.current !== null) {
      setSaveStatus("pending");
    }

    if (!structuralSaveNeededRef.current) {
      return;
    }
    structuralSaveNeededRef.current = false;
    scheduleDurableSave();
  }, [hydrated, scheduleDurableSave, tabletop]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    const timer = window.setInterval(() => {
      if (dirtyChangesRef.current === null) {
        return;
      }
      scheduleDurableSave();
    }, LOCAL_SAVE_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [hydrated, scheduleDurableSave]);

  useEffect(
    () => () => {
      if (saveRetryTimerRef.current !== null) {
        window.clearTimeout(saveRetryTimerRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    const flushImmediately = () => {
      const changes = dirtyChangesRef.current;
      if (!changes) {
        store.pushRemote?.();
        return;
      }

      store.flushSync?.(tabletopRef.current);
      dirtyChangesRef.current = null;
      queueSave(tabletopRef.current, changes);
      void flushQueuedSave().then(() => store.pushRemote?.());
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushImmediately();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", flushImmediately);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", flushImmediately);
      flushImmediately();
    };
  }, [flushQueuedSave, hydrated, queueSave, store]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }
    live.publishScene(tabletop);
  }, [hydrated, live, tabletop]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    const track =
      tabletop.audio.trackId === null
        ? null
        : (tabletop.audioLibrary.find(
            (item) => item.id === tabletop.audio.trackId,
          ) ?? null);

    const rotating =
      tabletop.audio.trackId !== null &&
      tabletop.audio.playlist.length > 1 &&
      tabletop.audio.playlist.includes(tabletop.audio.trackId);

    void setSoundtrack(track, tabletop.audio.volume, {
      forceNoLoop: rotating,
    });
  }, [hydrated, tabletop.audio, tabletop.audioLibrary]);

  useEffect(() => shutdownAudioEngine, []);

  const commitDocument = useCallback(
    (
      next: TabletopDocument,
      historyEntry: ReversibleDocumentCommand | null,
      recordHistory: boolean,
      changeSet: TabletopChangeSet,
    ) => {
      if (recordHistory && historyEntry) {
        pastRef.current = trimDocumentCommandHistory(
          [...pastRef.current, historyEntry],
          MAX_HISTORY,
          MAX_HISTORY_STRUCTURAL_COST,
        );
        futureRef.current = [];
      }

      structuralSaveNeededRef.current =
        structuralSaveNeededRef.current ||
        changeSet.librariesChanged ||
        changeSet.removedSceneIds.length > 0;
      dirtyChangesRef.current = mergeTabletopChangeSets(
        dirtyChangesRef.current,
        changeSet,
      );
      tabletopRef.current = next;
      setTabletop(next);
      setHistoryRevision((value) => value + 1);
    },
    [],
  );

  const commitCommand = useCallback(
    (command: ReversibleDocumentCommand, recordHistory = true) => {
      const current = tabletopRef.current;
      const candidate = applyDocumentCommand(current, command, "forward");
      if (candidate === current) return;

      const next = { ...candidate, updatedAt: new Date().toISOString() };
      commitDocument(
        next,
        command,
        recordHistory,
        changeSetForCommand(current, next, command),
      );
    },
    [commitDocument],
  );

  const applyChange = useCallback(
    (
      updater: (current: TabletopDocument) => TabletopDocument,
      recordHistory = true,
    ) => {
      const current = tabletopRef.current;
      const candidate = updater(current);
      if (candidate === current) {
        return;
      }

      const next = syncActiveScene({
        ...candidate,
        updatedAt: new Date().toISOString(),
      });

      commitDocument(
        next,
        recordHistory ? createStructuralCommand(current, next) : null,
        recordHistory,
        diffTabletopChangeSet(current, next),
      );
    },
    [],
  );

  const setInitiativeState = useCallback(
    (value: SetStateAction<InitiativeState>) => {
      applyChange((doc) => {
        const next =
          typeof value === "function" ? value(doc.initiative) : value;
        return next === doc.initiative ? doc : { ...doc, initiative: next };
      }, false);
    },
    [applyChange],
  );

  const setPlayerScene = useCallback(
    (sceneId: string | null) => {
      applyChange(
        (doc) =>
          doc.playerSceneId === sceneId
            ? doc
            : { ...doc, playerSceneId: sceneId },
        false,
      );
    },
    [applyChange],
  );

  const undo = useCallback(() => {
    const command = pastRef.current.at(-1);
    if (!command) {
      return;
    }

    const current = tabletopRef.current;
    const candidate = applyDocumentCommand(current, command, "backward");
    const previous = { ...candidate, updatedAt: new Date().toISOString() };
    pastRef.current = pastRef.current.slice(0, -1);
    futureRef.current = [command, ...futureRef.current].slice(0, MAX_HISTORY);
    dirtyChangesRef.current = mergeTabletopChangeSets(
      dirtyChangesRef.current,
      changeSetForCommand(current, previous, command),
    );
    tabletopRef.current = previous;
    setTabletop(previous);
    setSelectedTokenId(null);
    setSelectedObjectId(null);
    setHistoryRevision((value) => value + 1);
  }, []);

  const redo = useCallback(() => {
    const command = futureRef.current[0];
    if (!command) {
      return;
    }

    const current = tabletopRef.current;
    const candidate = applyDocumentCommand(current, command, "forward");
    const next = { ...candidate, updatedAt: new Date().toISOString() };
    futureRef.current = futureRef.current.slice(1);
    pastRef.current = trimDocumentCommandHistory(
      [...pastRef.current, command],
      MAX_HISTORY,
      MAX_HISTORY_STRUCTURAL_COST,
    );
    dirtyChangesRef.current = mergeTabletopChangeSets(
      dirtyChangesRef.current,
      changeSetForCommand(current, next, command),
    );
    tabletopRef.current = next;
    setTabletop(next);
    setSelectedTokenId(null);
    setSelectedObjectId(null);
    setHistoryRevision((value) => value + 1);
  }, []);

  const selectTool = useCallback((nextTool: Tool) => {
    setTool(nextTool);
    setMoreOpen(false);
    if (nextTool !== "select") {
      setSelectedTokenId(null);
      setSelectedObjectId(null);
      setMultiTokenIds([]);
      setMultiObjectIds([]);
    }
    if (nextTool !== "select") {
      setPanel(null);
    }
  }, []);

  const addToken = useCallback(
    (point?: Point) => {
      const current = tabletopRef.current;
      const id = createId("token");
      const index = current.tokens.length;
      const rawPoint = point ?? {
        x: current.world.width / 2,
        y: current.world.height / 2,
      };
      const token: TokenEntity = {
        id,
        libraryId: null,
        name: uniqueEntityName(
          `Token ${index + 1}`,
          current.tokens.map((entry) => entry.name),
        ),
        x: clamp(rawPoint.x, 40, current.world.width - 40),
        y: clamp(rawPoint.y, 40, current.world.height - 40),
        size: 80,
        rotation: 0,
        color: TOKEN_COLORS[index % TOKEN_COLORS.length],
        imageDataUrl: null,
        variants: [],
        visible: true,
        locked: false,
        opacity: 1,
        mirrorX: false,
        mirrorY: false,
        frame: "circle",
        showLabel: false,
        stackOrder: nextFrontStackOrder(current),
      };

      applyChange((document) => ({
        ...document,
        tokens: [...document.tokens, token],
      }));
      setSelectedObjectId(null);
      setSelectedTokenId(id);
      setTool("select");
      setPanel(null);
    },
    [applyChange],
  );

  const patchToken = useCallback(
    (tokenId: string, patch: Partial<TokenEntity>, recordHistory = true) => {
      const current = tabletopRef.current;
      const command = createPatchTokenCommand(
        current,
        current.activeSceneId,
        tokenId,
        patch,
      );
      if (command) commitCommand(command, recordHistory);
    },
    [commitCommand],
  );

  const previewTokenMove = useCallback(
    (
      tokenId: string,
      position: Pick<TokenEntity, "x" | "y">,
      final = false,
    ) => {
      live.publishTokenMove(tokenId, position.x, position.y, final);
    },
    [live],
  );

  const addObject = useCallback(
    (point?: Point) => {
      const current = tabletopRef.current;
      const item: ObjectLibraryItem = {
        id: createId("object-library"),
        name: `Objeto ${current.objectLibrary.length + 1}`,
        imageDataUrl: null,
        defaultWidth: current.grid.size * 2,
        defaultHeight: current.grid.size * 2,
        defaultLayer: "below-tokens",
        lockAspectRatio: true,
      };
      const object = objectFromLibraryItem(item, current, point);

      applyChange((document) => ({
        ...document,
        objectLibrary: [...document.objectLibrary, item],
        objects: [...document.objects, object],
      }));
      setSelectedTokenId(null);
      setSelectedObjectId(object.id);
      setSelectedObjectLibraryId(item.id);
      setTool("select");
      setPanel(null);
    },
    [applyChange],
  );

  const patchObject = useCallback(
    (objectId: string, patch: Partial<ObjectEntity>, recordHistory = true) => {
      const current = tabletopRef.current;
      const command = createPatchObjectCommand(
        current,
        current.activeSceneId,
        objectId,
        patch,
      );
      if (command) commitCommand(command, recordHistory);
    },
    [commitCommand],
  );
  const previewObjectMove = useCallback(
    (
      objectId: string,
      position: Pick<ObjectEntity, "x" | "y">,
      final = false,
    ) => {
      live.publishObjectMove(objectId, position.x, position.y, final);
    },
    [live],
  );

  const previewViewportMove = useCallback(
    (nextViewport: Viewport) => {
      if (syncViewport) {
        live.publishCamera(nextViewport);
      }
    },
    [live, syncViewport],
  );

  const [mirroredAccountIds, setMirroredAccountIds] = useState<Set<string>>(
    () => new Set(),
  );

  useEffect(() => {
    let cancelled = false;
    const localIds = [
      ...tabletop.tokenLibrary.map((item) => item.id),
      ...tabletop.objectLibrary.map((item) => item.id),
    ];

    void Promise.all(
      localIds.map(async (id) =>
        isAccountLibraryId(id) ? id : `${ACCOUNT_ID_PREFIX}${await stableUuidFrom(id)}`,
      ),
    ).then((ids) => {
      if (!cancelled) setMirroredAccountIds(new Set(ids));
    });

    return () => {
      cancelled = true;
    };
  }, [tabletop.tokenLibrary, tabletop.objectLibrary]);

  const mergedTokenLibrary = useMemo(() => {
    const owned = new Set(tabletop.tokenLibrary.map((item) => item.id));
    return [
      ...tabletop.tokenLibrary,
      ...accountLibrary.tokens.filter(
        (item) => !owned.has(item.id) && !mirroredAccountIds.has(item.id),
      ),
    ];
  }, [tabletop.tokenLibrary, accountLibrary.tokens, mirroredAccountIds]);

  const mergedObjectLibrary = useMemo(() => {
    const owned = new Set(tabletop.objectLibrary.map((item) => item.id));
    return [
      ...tabletop.objectLibrary,
      ...accountLibrary.objects.filter(
        (item) => !owned.has(item.id) && !mirroredAccountIds.has(item.id),
      ),
    ];
  }, [tabletop.objectLibrary, accountLibrary.objects, mirroredAccountIds]);

  const selectedToken =
    tabletop.tokens.find((token) => token.id === selectedTokenId) ?? null;

  const bestiaryTargetCreatureId =
    bestiaryTarget.kind === "library"
      ? tabletop.tokenLibrary.find((item) => item.id === bestiaryTarget.itemId)
          ?.creatureId ?? null
      : selectedToken?.creatureId ?? null;

  const openDossierForToken = useCallback(() => {
    setBestiaryTarget({ kind: "token" });
    setPanel("bestiary");
  }, []);

  const openDossierForLibraryItem = useCallback((itemId: string) => {
    setBestiaryTarget({ kind: "library", itemId });
    setPanel("bestiary");
  }, []);

  const selectedObject =
    tabletop.objects.find((object) => object.id === selectedObjectId) ?? null;
  const selectedObjectDefinition = selectedObject
    ? (tabletop.objectLibrary.find(
        (item) => item.id === selectedObject.libraryId,
      ) ?? null)
    : null;

  const returnToMobilePanTool = useCallback(() => {
    if (isMobileLayout) {
      setTool((current) => (current === "select" ? "pan" : current));
    }
  }, [isMobileLayout]);

  const duplicateSelectedToken = useCallback(() => {
    const selected = tabletopRef.current.tokens.find(
      (token) => token.id === selectedTokenId,
    );
    if (!selected) {
      return;
    }

    const id = createId("token");
    const duplicate: TokenEntity = {
      ...selected,
      id,
      name: uniqueEntityName(
        `${selected.name} cópia`,
        tabletopRef.current.tokens.map((token) => token.name),
      ),
      x: clamp(
        selected.x + 35,
        selected.size / 2,
        tabletopRef.current.world.width - selected.size / 2,
      ),
      y: clamp(
        selected.y + 35,
        selected.size / 2,
        tabletopRef.current.world.height - selected.size / 2,
      ),
      locked: false,
      stackOrder: nextFrontStackOrder(tabletopRef.current),
    };

    applyChange((document) => ({
      ...document,
      tokens: [...document.tokens, duplicate],
    }));
    setSelectedObjectId(null);
    setSelectedTokenId(id);
    showToast("Token duplicado.", "success");
  }, [applyChange, selectedTokenId, showToast]);

  const deleteSelectedToken = useCallback(() => {
    if (!selectedTokenId) {
      return;
    }

    applyChange((document) => ({
      ...document,
      tokens: document.tokens.filter((token) => token.id !== selectedTokenId),
    }));
    setSelectedTokenId(null);
    returnToMobilePanTool();
  }, [applyChange, selectedTokenId, returnToMobilePanTool]);

  const duplicateSelectedObject = useCallback(() => {
    const selected = tabletopRef.current.objects.find(
      (object) => object.id === selectedObjectId,
    );
    if (!selected) {
      return;
    }

    const duplicate: ObjectEntity = {
      ...selected,
      id: createId("object"),
      name: uniqueEntityName(
        `${selected.name} cópia`,
        tabletopRef.current.objects.map((object) => object.name),
      ),
      x: clamp(selected.x + 35, 0, tabletopRef.current.world.width),
      y: clamp(selected.y + 35, 0, tabletopRef.current.world.height),
      locked: false,
      stackOrder: nextFrontStackOrder(tabletopRef.current),
    };
    applyChange((document) => ({
      ...document,
      objects: [...document.objects, duplicate],
    }));
    setSelectedTokenId(null);
    setSelectedObjectId(duplicate.id);
    showToast("Objeto duplicado.", "success");
  }, [applyChange, selectedObjectId, showToast]);

  const deleteSelectedObject = useCallback(() => {
    if (!selectedObjectId) {
      return;
    }
    applyChange((document) => ({
      ...document,
      objects: document.objects.filter(
        (object) => object.id !== selectedObjectId,
      ),
    }));
    setSelectedObjectId(null);
    returnToMobilePanTool();
  }, [applyChange, selectedObjectId, returnToMobilePanTool]);

  const moveSelectedEntity = useCallback(
    (
      kind: "token" | "object",
      id: string | null,
      direction: "backward" | "forward",
    ) => {
      if (!id) {
        return;
      }

      applyChange((document) => {
        const entries = getTabletopStackEntries(document);
        const index = entries.findIndex(
          (entry) => entry.kind === kind && entry.entity.id === id,
        );
        const targetIndex = direction === "forward" ? index + 1 : index - 1;
        if (index < 0 || targetIndex < 0 || targetIndex >= entries.length) {
          return document;
        }

        [entries[index], entries[targetIndex]] = [
          entries[targetIndex],
          entries[index],
        ];
        const orders = new Map(
          entries.map((entry, stackOrder) => [
            `${entry.kind}:${entry.entity.id}`,
            stackOrder,
          ]),
        );

        return {
          ...document,
          tokens: document.tokens.map((token) => ({
            ...token,
            stackOrder: orders.get(`token:${token.id}`),
          })),
          objects: document.objects.map((object) => ({
            ...object,
            stackOrder: orders.get(`object:${object.id}`),
          })),
        };
      });
    },
    [applyChange],
  );

  const moveSelectedToken = useCallback(
    (direction: "backward" | "forward") =>
      moveSelectedEntity("token", selectedTokenId, direction),
    [moveSelectedEntity, selectedTokenId],
  );

  const moveSelectedObject = useCallback(
    (direction: "backward" | "forward") =>
      moveSelectedEntity("object", selectedObjectId, direction),
    [moveSelectedEntity, selectedObjectId],
  );

  const reorderLayers = useCallback(
    (sourceKey: string, targetKey: string) => {
      applyChange((document) => {
        const entries = getTabletopStackEntries(document);
        const sourceIndex = entries.findIndex(
          (entry) => `${entry.kind}:${entry.entity.id}` === sourceKey,
        );
        const targetIndex = entries.findIndex(
          (entry) => `${entry.kind}:${entry.entity.id}` === targetKey,
        );
        if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex)
          return document;
        const reordered = [...entries];
        const [source] = reordered.splice(sourceIndex, 1);
        reordered.splice(targetIndex, 0, source);
        const orders = new Map(
          reordered.map((entry, index) => [
            `${entry.kind}:${entry.entity.id}`,
            index,
          ]),
        );
        return {
          ...document,
          tokens: document.tokens.map((token) => ({
            ...token,
            stackOrder: orders.get(`token:${token.id}`),
          })),
          objects: document.objects.map((object) => ({
            ...object,
            stackOrder: orders.get(`object:${object.id}`),
          })),
        };
      });
      showToast("Ordem das camadas atualizada.", "success");
    },
    [applyChange, showToast],
  );

  const switchScene = useCallback(
    (sceneId: string) => {
      if (sceneId === tabletopRef.current.activeSceneId) {
        return;
      }

      applyChange((document) => projectScene(document, sceneId), false);
      setSelectedTokenId(null);
      setSelectedObjectId(null);
      setMultiTokenIds([]);
      setMultiObjectIds([]);
      setPanel(null);
      setTool("select");
      setFitRequest((value) => value + 1);
    },
    [applyChange],
  );

  const appendScene = useCallback(
    (scene: TabletopScene) => {
      applyChange((document) => {
        const synced = syncActiveScene(document);
        const withScene = projectScene(
          { ...synced, scenes: [...synced.scenes, scene] },
          scene.id,
        );
        return withScene.playerSceneId === null
          ? { ...withScene, playerSceneId: synced.activeSceneId }
          : withScene;
      });
      setSelectedTokenId(null);
      setSelectedObjectId(null);
      setPanel(null);
      setTool("select");
      setFitRequest((value) => value + 1);
    },
    [applyChange],
  );

  const addScene = useCallback(() => {
    const scene = createBlankScene(
      `Cena ${tabletopRef.current.scenes.length + 1}`,
    );

    appendScene(scene);
    showToast(`${scene.name} criada. Os jogadores seguem na cena anterior.`, "success");
  }, [appendScene, showToast]);

  const duplicateActiveScene = useCallback(() => {
    const current = syncActiveScene(tabletopRef.current);
    const source = current.scenes.find(
      (scene) => scene.id === current.activeSceneId,
    );
    if (!source) {
      return;
    }

    appendScene(duplicateSceneSnapshot(source, `${source.name} cópia`));
    showToast("Cena duplicada. Os jogadores seguem na cena anterior.", "success");
  }, [appendScene, showToast]);

  const renameScene = useCallback(
    (sceneId: string, name: string) => {
      applyChange(
        (document) => ({
          ...document,
          scenes: document.scenes.map((scene) =>
            scene.id === sceneId
              ? { ...scene, name: name.slice(0, 48) }
              : scene,
          ),
        }),
        false,
      );
    },
    [applyChange],
  );

  const deleteScene = useCallback(
    (sceneId: string) => {
      const current = syncActiveScene(tabletopRef.current);
      if (current.scenes.length <= 1) {
        showToast("A mesa precisa ter pelo menos uma cena.", "warning");
        return;
      }

      const index = current.scenes.findIndex((scene) => scene.id === sceneId);
      const scene = current.scenes[index];
      if (!scene) {
        return;
      }

      const remaining = current.scenes.filter((item) => item.id !== sceneId);
      const target = remaining[Math.max(0, index - 1)] ?? remaining[0];
      setConfirmation({
        title: "Fechar cena",
        description: `A cena “${scene.name || "Sem nome"}” será removida da mesa.`,
        actionLabel: "Fechar cena",
        action: () => {
          applyChange((document) => {
            const synced = syncActiveScene(document);
            return projectScene(
              {
                ...synced,
                scenes: synced.scenes.filter((item) => item.id !== sceneId),
              },
              target.id,
            );
          });
          setSelectedTokenId(null);
          setSelectedObjectId(null);
          setPanel(null);
          setTool("select");
          setFitRequest((value) => value + 1);
          showToast("Cena fechada.");
        },
      });
    },
    [applyChange, showToast],
  );

  const createLibraryToken = useCallback(() => {
    const current = tabletopRef.current;
    const item: TokenLibraryItem = {
      id: createId("library-token"),
      name: `Token ${current.tokenLibrary.length + 1}`,
      imageDataUrl: null,
      variants: [],
      color: TOKEN_COLORS[current.tokenLibrary.length % TOKEN_COLORS.length],
      frame: "circle",
      opacity: 1,
      defaultSize: 80,
      rotation: 0,
      mirrorX: false,
      mirrorY: false,
      showLabel: false,
    };

    applyChange((document) => ({
      ...document,
      tokenLibrary: [...document.tokenLibrary, item],
    }));
    setSelectedLibraryId(item.id);
    setPanel("library");
    setSelectedTokenId(null);
    setSelectedObjectId(null);
    showToast("Token criado na biblioteca.", "success");
  }, [applyChange, showToast]);

  const accountLibraryRef = useRef(accountLibrary);
  accountLibraryRef.current = accountLibrary;

  const materialiseAccountToken = useCallback(
    async (localId: string): Promise<TokenLibraryItem | null> => {
      const snapshot = accountLibraryRef.current;
      const source = snapshot.tokens.find((entry) => entry.id === localId);
      if (!source) return null;

      const imageDataUrl = await imageToDataUrl(snapshot.imageUrls.get(localId));
      const variants = (
        await Promise.all(
          (snapshot.variantUrls.get(localId) ?? []).map(imageToDataUrl),
        )
      ).filter((dataUrl): dataUrl is string => dataUrl !== null);

      const item: TokenLibraryItem = {
        ...source,
        imageDataUrl,
        variants:
          imageDataUrl && !variants.includes(imageDataUrl)
            ? [imageDataUrl, ...variants]
            : variants,
      };

      applyChange((document) =>
        document.tokenLibrary.some((entry) => entry.id === item.id)
          ? document
          : { ...document, tokenLibrary: [...document.tokenLibrary, item] },
      );
      return item;
    },
    [applyChange],
  );

  const materialiseAccountObject = useCallback(
    async (localId: string): Promise<ObjectLibraryItem | null> => {
      const snapshot = accountLibraryRef.current;
      const source = snapshot.objects.find((entry) => entry.id === localId);
      if (!source) return null;

      const imageDataUrl = await imageToDataUrl(snapshot.imageUrls.get(localId));
      const item: ObjectLibraryItem = { ...source, imageDataUrl };

      applyChange((document) =>
        document.objectLibrary.some((entry) => entry.id === item.id)
          ? document
          : { ...document, objectLibrary: [...document.objectLibrary, item] },
      );
      return item;
    },
    [applyChange],
  );

  const patchLibraryToken = useCallback(
    (itemId: string, patch: Partial<TokenLibraryItem>) => {
      applyChange(
        (document) => ({
          ...document,
          tokenLibrary: document.tokenLibrary.map((item) =>
            item.id === itemId ? { ...item, ...patch } : item,
          ),
        }),
        false,
      );
    },
    [applyChange],
  );

  const placeTokenFromLibraryItem = useCallback(
    (item: TokenLibraryItem) => {
      const current = tabletopRef.current;
      const id = createId("token");
      const token: TokenEntity = {
        id,
        libraryId: item.id,
        name: uniqueEntityName(
          item.name || "Token",
          current.tokens.map((entry) => entry.name),
        ),
        x: clamp(
          current.world.width / 2,
          item.defaultSize / 2,
          current.world.width - item.defaultSize / 2,
        ),
        y: clamp(
          current.world.height / 2,
          item.defaultSize / 2,
          current.world.height - item.defaultSize / 2,
        ),
        size: item.defaultSize,
        rotation: item.rotation,
        color: item.color,
        imageDataUrl: item.imageDataUrl,
        variants: item.variants ? [...item.variants] : [],
        visible: true,
        locked: false,
        opacity: item.opacity,
        mirrorX: item.mirrorX,
        mirrorY: item.mirrorY,
        frame: item.frame,
        showLabel: item.showLabel,
        stackOrder: nextFrontStackOrder(current),
        ...(item.creatureId ? { creatureId: item.creatureId } : {}),
      };

      applyChange((document) => ({
        ...document,
        tokens: [...document.tokens, token],
      }));
      setSelectedObjectId(null);
      setSelectedTokenId(id);
      setPanel(null);
      setTool("select");
      showToast(`${token.name} colocado na cena.`, "success");
    },
    [applyChange, showToast],
  );

  const placeLibraryToken = useCallback(
    (itemId: string) => {
      const existing = tabletopRef.current.tokenLibrary.find(
        (entry) => entry.id === itemId,
      );
      if (existing) {
        placeTokenFromLibraryItem(existing);
        return;
      }
      void materialiseAccountToken(itemId).then((item) => {
        if (item) placeTokenFromLibraryItem(item);
      });
    },
    [materialiseAccountToken, placeTokenFromLibraryItem],
  );

  const selectLibraryToken = useCallback(
    (itemId: string) => {
      setSelectedLibraryId(itemId);
      const owned = tabletopRef.current.tokenLibrary.some(
        (entry) => entry.id === itemId,
      );
      if (!owned) void materialiseAccountToken(itemId);
    },
    [materialiseAccountToken],
  );

  const deleteLibraryToken = useCallback(
    (itemId: string) => {
      const item = tabletopRef.current.tokenLibrary.find(
        (entry) => entry.id === itemId,
      );
      if (!item) {
        return;
      }

      setConfirmation({
        title: "Excluir token da biblioteca",
        description: `O item “${item.name || "Token"}” será removido. As instâncias já colocadas permanecerão nas cenas.`,
        actionLabel: "Excluir token",
        action: () => {
          const clearReference = (token: TokenEntity): TokenEntity =>
            token.libraryId === itemId ? { ...token, libraryId: null } : token;

          applyChange((document) => ({
            ...document,
            tokenLibrary: document.tokenLibrary.filter(
              (entry) => entry.id !== itemId,
            ),
            tokens: document.tokens.map(clearReference),
            scenes: document.scenes.map((scene) => ({
              ...scene,
              tokens: scene.tokens.map(clearReference),
            })),
          }));
          setSelectedLibraryId((currentId) =>
            currentId === itemId ? null : currentId,
          );
          showToast("Token excluído da biblioteca.");
        },
      });
    },
    [applyChange, showToast],
  );

  const createObjectLibraryItem = useCallback(() => {
    const current = tabletopRef.current;
    const item: ObjectLibraryItem = {
      id: createId("object-library"),
      name: `Objeto ${current.objectLibrary.length + 1}`,
      imageDataUrl: null,
      defaultWidth: current.grid.size * 2,
      defaultHeight: current.grid.size * 2,
      defaultLayer: "below-tokens",
      lockAspectRatio: true,
    };
    applyChange((document) => ({
      ...document,
      objectLibrary: [...document.objectLibrary, item],
    }));
    setSelectedObjectLibraryId(item.id);
    setSelectedTokenId(null);
    setSelectedObjectId(null);
    setPanel("object-library");
    showToast("Objeto criado na biblioteca.", "success");
  }, [applyChange, showToast]);

  const patchObjectLibraryItem = useCallback(
    (itemId: string, patch: Partial<ObjectLibraryItem>) => {
      applyChange(
        (document) => ({
          ...document,
          objectLibrary: document.objectLibrary.map((item) =>
            item.id === itemId ? { ...item, ...patch } : item,
          ),
        }),
        false,
      );
    },
    [applyChange],
  );

  const placeObjectFromLibraryItem = useCallback(
    (item: ObjectLibraryItem) => {
      const current = tabletopRef.current;
      const object = objectFromLibraryItem(item, current);
      applyChange((document) => ({
        ...document,
        objects: [...document.objects, object],
      }));
      setSelectedTokenId(null);
      setSelectedObjectId(object.id);
      setSelectedObjectLibraryId(item.id);
      setPanel(null);
      setTool("select");
      showToast(`${object.name} colocado na cena.`, "success");
    },
    [applyChange, showToast],
  );

  const placeObjectLibraryItem = useCallback(
    (itemId: string) => {
      const existing = tabletopRef.current.objectLibrary.find(
        (entry) => entry.id === itemId,
      );
      if (existing) {
        placeObjectFromLibraryItem(existing);
        return;
      }
      void materialiseAccountObject(itemId).then((item) => {
        if (item) placeObjectFromLibraryItem(item);
      });
    },
    [materialiseAccountObject, placeObjectFromLibraryItem],
  );

  const selectObjectLibraryItem = useCallback(
    (itemId: string) => {
      setSelectedObjectLibraryId(itemId);
      const owned = tabletopRef.current.objectLibrary.some(
        (entry) => entry.id === itemId,
      );
      if (!owned) void materialiseAccountObject(itemId);
    },
    [materialiseAccountObject],
  );

  const deleteObjectLibraryItem = useCallback(
    (itemId: string) => {
      const current = tabletopRef.current;
      const item = current.objectLibrary.find((entry) => entry.id === itemId);
      if (!item) {
        return;
      }
      const usedCount = current.scenes.reduce(
        (total, scene) =>
          total +
          scene.objects.filter((object) => object.libraryId === itemId).length,
        0,
      );
      setConfirmation({
        title: "Excluir objeto da biblioteca",
        description:
          usedCount > 0
            ? `“${item.name}” e ${usedCount} ${usedCount === 1 ? "instância colocada" : "instâncias colocadas"} serão removidos.`
            : `“${item.name}” será removido da biblioteca.`,
        actionLabel: "Excluir objeto",
        action: () => {
          const keepOtherObjects = (object: ObjectEntity) =>
            object.libraryId !== itemId;
          applyChange((document) => ({
            ...document,
            objectLibrary: document.objectLibrary.filter(
              (entry) => entry.id !== itemId,
            ),
            objects: document.objects.filter(keepOtherObjects),
            scenes: document.scenes.map((scene) => ({
              ...scene,
              objects: scene.objects.filter(keepOtherObjects),
            })),
          }));
          setSelectedObjectId(null);
          setSelectedObjectLibraryId((currentId) =>
            currentId === itemId ? null : currentId,
          );
          showToast("Objeto excluído da biblioteca.");
        },
      });
    },
    [applyChange, showToast],
  );

  const patchSceneAudio = useCallback(
    (patch: Partial<SceneAudio>) => {
      applyChange(
        (document) => ({
          ...document,
          audio: { ...document.audio, ...patch },
        }),
        false,
      );
    },
    [applyChange],
  );

  useEffect(() => {
    setSoundtrackEndedListener(() => {
      const audio = tabletopRef.current.audio;
      if (
        audio.trackId === null ||
        audio.playlist.length < 2 ||
        !audio.playlist.includes(audio.trackId)
      ) {
        return;
      }

      const next = pickNextPlaylistTrack(
        audio.playlist,
        audio.trackId,
        audio.shuffle,
      );
      if (next !== null) {
        patchSceneAudio({ trackId: next });
      }
    });
    return () => setSoundtrackEndedListener(null);
  }, [patchSceneAudio]);

  const addToScenePlaylist = useCallback(
    (itemId: string) => {
      const current = tabletopRef.current.audio;
      if (current.playlist.includes(itemId)) return;
      patchSceneAudio({
        playlist: [...current.playlist, itemId],
        trackId: current.trackId ?? itemId,
      });
    },
    [patchSceneAudio],
  );

  const removeFromScenePlaylist = useCallback(
    (itemId: string) => {
      const current = tabletopRef.current.audio;
      patchSceneAudio({
        playlist: current.playlist.filter((id) => id !== itemId),
      });
    },
    [patchSceneAudio],
  );

  const reorderScenePlaylist = useCallback(
    (itemId: string, direction: "up" | "down") => {
      const current = tabletopRef.current.audio;
      const index = current.playlist.indexOf(itemId);
      if (index < 0) return;
      const swapWith = direction === "up" ? index - 1 : index + 1;
      if (swapWith < 0 || swapWith >= current.playlist.length) return;
      const next = [...current.playlist];
      [next[index], next[swapWith]] = [next[swapWith], next[index]];
      patchSceneAudio({ playlist: next });
    },
    [patchSceneAudio],
  );

  const toggleScenePlaylistShuffle = useCallback(() => {
    const current = tabletopRef.current.audio;
    patchSceneAudio({ shuffle: !current.shuffle });
  }, [patchSceneAudio]);

  const playScenePlaylist = useCallback(() => {
    const current = tabletopRef.current.audio;
    if (current.playlist.length === 0) return;
    patchSceneAudio({ trackId: current.playlist[0] });
  }, [patchSceneAudio]);

  const patchAudioItem = useCallback(
    (itemId: string, patch: Partial<AudioLibraryItem>) => {
      applyChange(
        (document) => ({
          ...document,
          audioLibrary: document.audioLibrary.map((item) =>
            item.id === itemId ? { ...item, ...patch } : item,
          ),
        }),
        false,
      );
    },
    [applyChange],
  );

  const addAudioItems = useCallback(
    (items: AudioLibraryItem[]) => {
      if (items.length === 0) return;
      applyChange(
        (document) => ({
          ...document,
          audioLibrary: [...document.audioLibrary, ...items],
        }),
        false,
      );
    },
    [applyChange],
  );

  const importAudioFiles = useCallback((kind: AudioTrackKind) => {
    audioImportKindRef.current = kind;
    audioInputRef.current?.click();
  }, []);

  const handleAudioFiles = useCallback(
    async (files: File[]) => {
      const kind = audioImportKindRef.current;
      const created: AudioLibraryItem[] = [];
      let failures = 0;

      for (const [index, file] of files.entries()) {
        try {
          created.push(
            await createAudioItemFromFile(
              file,
              kind,
              `Áudio ${tabletopRef.current.audioLibrary.length + index + 1}`,
            ),
          );
        } catch (error) {
          failures += 1;
          if (files.length === 1) {
            showToast(
              error instanceof Error
                ? error.message
                : "Não foi possível ler o arquivo de áudio.",
              "error",
            );
          }
        }
      }

      addAudioItems(created);

      if (created.length > 0) {
        showToast(
          created.length === 1
            ? `“${created[0].name}” adicionado.`
            : `${created.length} faixas adicionadas.`,
          "success",
        );
      }
      if (failures > 0 && files.length > 1) {
        showToast(
          `${failures} ${failures === 1 ? "arquivo foi ignorado" : "arquivos foram ignorados"}.`,
          "warning",
        );
      }
    },
    [addAudioItems, showToast],
  );

  const addAudioUrl = useCallback(
    (url: string, kind: AudioTrackKind) => {
      try {
        const item = createAudioItemFromUrl(
          url,
          kind,
          `Áudio ${tabletopRef.current.audioLibrary.length + 1}`,
        );
        addAudioItems([item]);
        showToast(`“${item.name}” adicionado.`, "success");
      } catch (error) {
        showToast(
          error instanceof Error
            ? error.message
            : "Não foi possível adicionar o endereço.",
          "error",
        );
      }
    },
    [addAudioItems, showToast],
  );

  const deleteAudioItem = useCallback(
    (itemId: string) => {
      const item = tabletopRef.current.audioLibrary.find(
        (entry) => entry.id === itemId,
      );
      if (!item) return;

      const usedIn = tabletopRef.current.scenes.filter(
        (scene) => scene.audio.trackId === itemId,
      ).length;

      setConfirmation({
        title: "Excluir faixa de áudio",
        description:
          usedIn > 0
            ? `“${item.name}” será removida e ${usedIn} ${usedIn === 1 ? "cena ficará" : "cenas ficarão"} sem trilha.`
            : `“${item.name}” será removida da biblioteca.`,
        actionLabel: "Excluir faixa",
        action: () => {
          stopEffect(itemId);
          const stripReference = (audio: SceneAudio): SceneAudio =>
            audio.trackId === itemId || audio.playlist.includes(itemId)
              ? {
                  ...audio,
                  trackId: audio.trackId === itemId ? null : audio.trackId,
                  playlist: audio.playlist.filter((id) => id !== itemId),
                }
              : audio;

          applyChange(
            (document) => ({
              ...document,
              audioLibrary: document.audioLibrary.filter(
                (entry) => entry.id !== itemId,
              ),
              audio: stripReference(document.audio),
              scenes: document.scenes.map((scene) => ({
                ...scene,
                audio: stripReference(scene.audio),
              })),
            }),
            false,
          );

          if (item.blobId !== null) {
            void deleteAudioBlob(item.blobId);
          }
          showToast("Faixa excluída.");
        },
      });
    },
    [applyChange, showToast],
  );

  const triggerAudioEffect = useCallback((itemId: string) => {
    const item = tabletopRef.current.audioLibrary.find(
      (entry) => entry.id === itemId,
    );
    if (item) void playEffect(item);
  }, []);

  const togglePlaybackAudio = useCallback(() => {
    if (audioEngineState.soundtrackPlaying) {
      pauseSoundtrack();
    } else {
      void resumeSoundtrack();
    }
  }, [audioEngineState.soundtrackPlaying]);

  const patchBackground = useCallback(
    (patch: Partial<TabletopDocument["background"]>, recordHistory = true) => {
      applyChange(
        (document) => ({
          ...document,
          background: { ...document.background, ...patch },
        }),
        recordHistory,
      );
    },
    [applyChange],
  );

  const patchGrid = useCallback(
    (patch: Partial<TabletopDocument["grid"]>, recordHistory = true) => {
      applyChange(
        (document) => ({
          ...document,
          grid: { ...document.grid, ...patch },
        }),
        recordHistory,
      );
    },
    [applyChange],
  );

  const clearMultiSelection = useCallback(() => {
    setMultiTokenIds((current) => (current.length ? [] : current));
    setMultiObjectIds((current) => (current.length ? [] : current));
  }, []);

  const selectMarquee = useCallback(
    (tokenIds: string[], objectIds: string[]) => {
      setMultiTokenIds(tokenIds);
      setMultiObjectIds(objectIds);
      if (tokenIds.length + objectIds.length > 0) {
        setSelectedTokenId(null);
        setSelectedObjectId(null);
      }
    },
    [],
  );

  const moveSelection = useCallback(
    (
      moves: Array<{
        kind: "token" | "object";
        id: string;
        x: number;
        y: number;
      }>,
    ) => {
      if (moves.length === 0) return;
      const tokenMoves = new Map(
        moves.filter((m) => m.kind === "token").map((m) => [m.id, m]),
      );
      const objectMoves = new Map(
        moves.filter((m) => m.kind === "object").map((m) => [m.id, m]),
      );

      applyChange((current) => {
        const tokens = current.tokens.map((token) => {
          const move = tokenMoves.get(token.id);
          return move && (token.x !== move.x || token.y !== move.y)
            ? { ...token, x: move.x, y: move.y }
            : token;
        });
        const objects = current.objects.map((object) => {
          const move = objectMoves.get(object.id);
          return move && (object.x !== move.x || object.y !== move.y)
            ? { ...object, x: move.x, y: move.y }
            : object;
        });
        if (tokens === current.tokens && objects === current.objects) {
          return current;
        }
        return { ...current, tokens, objects };
      });
    },
    [applyChange],
  );

  const deleteSelection = useCallback(() => {
    const tokenSet = new Set(multiTokenIds);
    const objectSet = new Set(multiObjectIds);
    const total = tokenSet.size + objectSet.size;
    if (total === 0) return;

    applyChange((current) => ({
      ...current,
      tokens: current.tokens.filter((token) => !tokenSet.has(token.id)),
      objects: current.objects.filter((object) => !objectSet.has(object.id)),
    }));
    setMultiTokenIds([]);
    setMultiObjectIds([]);
    showToast(
      total === 1 ? "1 item excluído." : `${total} itens excluídos.`,
      "success",
    );
  }, [applyChange, multiObjectIds, multiTokenIds, showToast]);

  const selectionEntries = useCallback((): SelectionEntry[] => {
    const tokenSet = new Set(multiTokenIds);
    const objectSet = new Set(multiObjectIds);
    const current = tabletopRef.current;
    const entries: SelectionEntry[] = [];

    for (const token of current.tokens) {
      if (!tokenSet.has(token.id) || token.locked) continue;
      entries.push({
        kind: "token",
        id: token.id,
        x: token.x,
        y: token.y,
        halfWidth: token.size / 2,
        halfHeight: token.size / 2,
      });
    }
    for (const object of current.objects) {
      if (!objectSet.has(object.id) || object.locked) continue;
      entries.push({
        kind: "object",
        id: object.id,
        x: object.x,
        y: object.y,
        halfWidth: object.width / 2,
        halfHeight: object.height / 2,
      });
    }
    return entries;
  }, [multiObjectIds, multiTokenIds]);

  const alignSelection = useCallback(
    (mode: SelectionAlignMode) => {
      const entries = selectionEntries();
      if (entries.length < 2) return;

      const moves = alignedPositions(entries, mode);
      if (moves.length === 0) {
        showToast("Os itens já estão alinhados.", "neutral");
        return;
      }
      moveSelection(moves);
      showToast(`${moves.length} itens alinhados.`, "success");
    },
    [moveSelection, selectionEntries, showToast],
  );

  const distributeSelection = useCallback(
    (axis: "horizontal" | "vertical") => {
      const entries = selectionEntries();
      if (entries.length < 3) return;

      const moves = distributedPositions(entries, axis);
      if (moves.length === 0) {
        showToast("Os itens já estão distribuídos.", "neutral");
        return;
      }
      moveSelection(moves);
      showToast(`${moves.length} itens distribuídos.`, "success");
    },
    [moveSelection, selectionEntries, showToast],
  );

  const groupSelection = useCallback(() => {
    const tokenSet = new Set(multiTokenIds);
    if (tokenSet.size < 2) return;

    const groupId = createId("group");
    applyChange((current) => ({
      ...current,
      tokens: current.tokens.map((token) =>
        tokenSet.has(token.id) ? { ...token, groupId } : token,
      ),
    }));
    showToast(`${tokenSet.size} tokens agrupados.`, "success");
  }, [applyChange, multiTokenIds, showToast]);

  const ungroupSelection = useCallback(() => {
    const tokenSet = new Set(multiTokenIds);
    const groupIds = new Set(
      tabletopRef.current.tokens
        .filter((token) => tokenSet.has(token.id) && token.groupId)
        .map((token) => token.groupId as string),
    );
    if (groupIds.size === 0) return;

    applyChange((current) => ({
      ...current,
      tokens: current.tokens.map((token) => {
        if (!token.groupId || !groupIds.has(token.groupId)) return token;
        const ungrouped = { ...token };
        delete ungrouped.groupId;
        return ungrouped;
      }),
    }));
    showToast(
      groupIds.size === 1 ? "Grupo desfeito." : "Grupos desfeitos.",
      "success",
    );
  }, [applyChange, multiTokenIds, showToast]);

  const selectionHasGroup = useMemo(() => {
    const tokenSet = new Set(multiTokenIds);
    return tabletop.tokens.some(
      (token) => tokenSet.has(token.id) && Boolean(token.groupId),
    );
  }, [multiTokenIds, tabletop.tokens]);

  const copySelection = useCallback(() => {
    const current = tabletopRef.current;
    const tokenSet = new Set(
      multiTokenIds.length > 0
        ? multiTokenIds
        : selectedTokenId
          ? [selectedTokenId]
          : [],
    );
    const objectSet = new Set(
      multiObjectIds.length > 0
        ? multiObjectIds
        : selectedObjectId
          ? [selectedObjectId]
          : [],
    );

    const tokens = current.tokens.filter((token) => tokenSet.has(token.id));
    const objects = current.objects.filter((object) =>
      objectSet.has(object.id),
    );
    const total = tokens.length + objects.length;
    if (total === 0) return;

    clipboardRef.current = {
      sceneId: current.activeSceneId,
      tokens: tokens.map(cloneTokenEntity),
      objects: objects.map((object) => ({ ...object })),
    };
    showToast(
      total === 1 ? "1 item copiado." : `${total} itens copiados.`,
      "success",
    );
  }, [
    multiObjectIds,
    multiTokenIds,
    selectedObjectId,
    selectedTokenId,
    showToast,
  ]);

  const pasteClipboard = useCallback(() => {
    const clipboard = clipboardRef.current;
    if (!clipboard) return;

    const current = tabletopRef.current;
    const sameScene = clipboard.sceneId === current.activeSceneId;
    const offset = sameScene ? current.grid.size || 35 : 0;
    const groupIdMap = new Map<string, string>();
    const tokenNames = current.tokens.map((token) => token.name);
    const objectNames = current.objects.map((object) => object.name);
    let stackOrder = nextFrontStackOrder(current);

    const tokens = clipboard.tokens.map((token) => {
      const name = uniqueEntityName(token.name, tokenNames);
      tokenNames.push(name);
      const half = token.size / 2;
      const pasted: TokenEntity = {
        ...cloneTokenEntity(token),
        id: createId("token"),
        name,
        x: clamp(token.x + offset, half, current.world.width - half),
        y: clamp(token.y + offset, half, current.world.height - half),
        locked: false,
        stackOrder: stackOrder++,
      };
      if (token.groupId) {
        let mapped = groupIdMap.get(token.groupId);
        if (!mapped) {
          mapped = createId("group");
          groupIdMap.set(token.groupId, mapped);
        }
        pasted.groupId = mapped;
      }
      return pasted;
    });

    const objects = clipboard.objects.map((object) => {
      const name = uniqueEntityName(object.name, objectNames);
      objectNames.push(name);
      return {
        ...object,
        id: createId("object"),
        name,
        x: clamp(object.x + offset, 0, current.world.width),
        y: clamp(object.y + offset, 0, current.world.height),
        locked: false,
        stackOrder: stackOrder++,
      };
    });

    const total = tokens.length + objects.length;
    if (total === 0) return;

    applyChange((document) => ({
      ...document,
      tokens: [...document.tokens, ...tokens],
      objects: [...document.objects, ...objects],
    }));
    setSelectedTokenId(null);
    setSelectedObjectId(null);
    setMultiTokenIds(tokens.map((token) => token.id));
    setMultiObjectIds(objects.map((object) => object.id));
    showToast(
      total === 1 ? "1 item colado." : `${total} itens colados.`,
      "success",
    );
  }, [applyChange, showToast]);

  const appendDrawStroke = useCallback(
    (stroke: DrawStroke) => {
      const current = tabletopRef.current;
      const command = createAppendDrawStrokeCommand(
        current,
        current.activeSceneId,
        stroke,
      );
      if (command) commitCommand(command);
    },
    [commitCommand],
  );

  const clearDrawings = useCallback(() => {
    const current = tabletopRef.current;
    const command = createReplaceDrawingsCommand(
      current,
      current.activeSceneId,
      [],
    );
    if (command) commitCommand(command);
  }, [commitCommand]);

  const appendFogStroke = useCallback(
    (stroke: FogStroke) => {
      const current = tabletopRef.current;
      const remembersExploration =
        current.fog.exploration && stroke.mode === "reveal";
      const command = remembersExploration
        ? createReplaceFogCommand(current, current.activeSceneId, {
            ...current.fog,
            strokes: [...current.fog.strokes, stroke],
            explored: [...current.fog.explored, stroke],
          })
        : createAppendFogStrokeCommand(current, current.activeSceneId, stroke);
      if (command) commitCommand(command);
    },
    [commitCommand],
  );

  const replaceFog = useCallback(
    (fog: TabletopScene["fog"]) => {
      const current = tabletopRef.current;
      const command = createReplaceFogCommand(
        current,
        current.activeSceneId,
        fog,
      );
      if (command) commitCommand(command);
    },
    [commitCommand],
  );

  const patchFogSettings = useCallback(
    (patch: Partial<Pick<TabletopScene["fog"], "exploration" | "explored">>) => {
      const current = tabletopRef.current;
      const command = createReplaceFogCommand(current, current.activeSceneId, {
        ...current.fog,
        ...patch,
      });
      if (command) commitCommand(command);
    },
    [commitCommand],
  );

  const toggleFogExploration = useCallback(() => {
    const current = tabletopRef.current;
    if (current.fog.exploration) {
      patchFogSettings({ exploration: false });
      showToast("Memória de exploração desligada.", "neutral");
      return;
    }

    const remembered = new Set(current.fog.explored.map((stroke) => stroke.id));
    const explored = [
      ...current.fog.explored,
      ...current.fog.strokes.filter(
        (stroke) => stroke.mode === "reveal" && !remembered.has(stroke.id),
      ),
    ];
    patchFogSettings({ exploration: true, explored });
    showToast(
      "Memória de exploração ligada — o já revelado volta em penumbra.",
      "success",
    );
  }, [patchFogSettings, showToast]);

  const patchLighting = useCallback(
    (patch: Partial<SceneLighting>, recordHistory = true) => {
      applyChange(
        (document) => ({
          ...document,
          lighting: { ...document.lighting, ...patch },
        }),
        recordHistory,
      );
    },
    [applyChange],
  );

  const addAreaTemplate = useCallback(
    (template: AreaTemplate) => {
      const current = tabletopRef.current;
      if (current.templates.length >= MAX_AREA_TEMPLATES) {
        showToast(
          `Limite de ${MAX_AREA_TEMPLATES} gabaritos por cena atingido.`,
          "warning",
        );
        return;
      }
      const command = createReplaceTemplatesCommand(
        current,
        current.activeSceneId,
        [...current.templates, template],
      );
      if (command) commitCommand(command);
    },
    [commitCommand, showToast],
  );

  const removeAreaTemplate = useCallback(
    (templateId: string) => {
      const current = tabletopRef.current;
      const templates = current.templates.filter(
        (template) => template.id !== templateId,
      );
      if (templates.length === current.templates.length) return;
      const command = createReplaceTemplatesCommand(
        current,
        current.activeSceneId,
        templates,
      );
      if (command) commitCommand(command);
    },
    [commitCommand],
  );

  const moveAreaTemplate = useCallback(
    (templateId: string, points: Point[]) => {
      const current = tabletopRef.current;
      const templates = current.templates.map((template) =>
        template.id === templateId ? { ...template, points } : template,
      );
      if (templates === current.templates) return;
      const command = createReplaceTemplatesCommand(
        current,
        current.activeSceneId,
        templates,
      );
      if (command) commitCommand(command);
    },
    [commitCommand],
  );

  const clearAreaTemplates = useCallback(() => {
    const current = tabletopRef.current;
    const command = createReplaceTemplatesCommand(
      current,
      current.activeSceneId,
      [],
    );
    if (command) commitCommand(command);
  }, [commitCommand]);

  const addDoor = useCallback(
    (door: DoorMarker) => {
      const current = tabletopRef.current;
      if (current.doors.length >= MAX_DOORS) {
        showToast(`Limite de ${MAX_DOORS} portas por cena atingido.`, "warning");
        return;
      }
      const command = createReplaceDoorsCommand(
        current,
        current.activeSceneId,
        [...current.doors, door],
      );
      if (command) commitCommand(command);
    },
    [commitCommand, showToast],
  );

  const moveDoor = useCallback(
    (doorId: string, points: Point[]) => {
      applyChange((document) => {
        const door = document.doors.find(
          (candidate) => candidate.id === doorId,
        );
        if (!door) return document;

        const doors = document.doors.map((candidate) =>
          candidate.id === doorId ? { ...candidate, points } : candidate,
        );

        if (!door.open) {
          return { ...document, doors };
        }

        const strokeId = doorFogStrokeId(doorId);
        const strokes = document.fog.strokes.map((stroke) =>
          stroke.id === strokeId
            ? { ...stroke, points: computeDoorFogBounds(points) }
            : stroke,
        );
        return { ...document, doors, fog: { ...document.fog, strokes } };
      });
    },
    [applyChange],
  );

  const toggleDoor = useCallback(
    (doorId: string) => {
      applyChange((document) => {
        const door = document.doors.find(
          (candidate) => candidate.id === doorId,
        );
        if (!door) return document;

        const nextOpen = !door.open;
        const doors = document.doors.map((candidate) =>
          candidate.id === doorId
            ? { ...candidate, open: nextOpen }
            : candidate,
        );
        const strokeId = doorFogStrokeId(doorId);

        if (!nextOpen) {
          const strokes = document.fog.strokes.filter(
            (stroke) => stroke.id !== strokeId,
          );
          return strokes.length === document.fog.strokes.length
            ? { ...document, doors }
            : { ...document, doors, fog: { ...document.fog, strokes } };
        }

        if (document.fog.strokes.some((stroke) => stroke.id === strokeId)) {
          return { ...document, doors };
        }

        const newStroke: FogStroke = {
          id: strokeId,
          mode: "reveal",
          shape: "rectangle",
          points: computeDoorFogBounds(door.points),
          size: 100,
        };
        const strokes = [...document.fog.strokes, newStroke];
        const explored = document.fog.exploration
          ? [...document.fog.explored, newStroke]
          : document.fog.explored;
        return {
          ...document,
          doors,
          fog: { ...document.fog, strokes, explored },
        };
      });
    },
    [applyChange],
  );

  const clearDoors = useCallback(() => {
    const current = tabletopRef.current;
    if (current.doors.length === 0) return;
    const doorStrokeIds = new Set(
      current.doors.map((door) => doorFogStrokeId(door.id)),
    );
    applyChange((document) => {
      const strokes = document.fog.strokes.filter(
        (stroke) => !doorStrokeIds.has(stroke.id),
      );
      return {
        ...document,
        doors: [],
        fog:
          strokes.length === document.fog.strokes.length
            ? document.fog
            : { ...document.fog, strokes },
      };
    });
  }, [applyChange]);

  const applyHealthDelta = useCallback(
    (
      targets: Array<{ combatantId?: string; tokenId?: string }>,
      delta: number,
    ) => {
      if (targets.length === 0 || delta === 0) return;
      const combatantIds = new Set(
        targets
          .map((target) => target.combatantId)
          .filter((id): id is string => Boolean(id)),
      );
      const tokenIds = new Set(
        targets
          .map((target) => target.tokenId)
          .filter((id): id is string => Boolean(id)),
      );

      const shift = (hp: { current: number; max: number }) => ({
        ...hp,
        current: clamp(hp.current + delta, 0, hp.max),
      });

      applyChange((document) => {
        const tokens = document.tokens.map((token) =>
          token.hp && tokenIds.has(token.id)
            ? { ...token, hp: shift(token.hp) }
            : token,
        );
        const combatants = document.initiative.combatants.map((combatant) => {
          const matches =
            combatantIds.has(combatant.id) ||
            (combatant.tokenId !== undefined &&
              tokenIds.has(combatant.tokenId));
          return combatant.hp && matches
            ? { ...combatant, hp: shift(combatant.hp) }
            : combatant;
        });
        const tokensChanged = tokens.some(
          (token, index) => token !== document.tokens[index],
        );
        const combatantsChanged = combatants.some(
          (combatant, index) =>
            combatant !== document.initiative.combatants[index],
        );
        if (!tokensChanged && !combatantsChanged) return document;
        return {
          ...document,
          tokens: tokensChanged ? tokens : document.tokens,
          initiative: combatantsChanged
            ? { ...document.initiative, combatants }
            : document.initiative,
        };
      });

      const label = delta < 0 ? "de dano" : "de cura";
      showToast(
        `${Math.abs(delta)} ${label} em ${targets.length} ${
          targets.length === 1 ? "alvo" : "alvos"
        }.`,
        delta < 0 ? "warning" : "success",
      );
    },
    [applyChange, showToast],
  );

  const handleBackgroundFile = useCallback(
    async (file: File) => {
      try {
        const dataUrl = await readImageFile(file);
        patchBackground(
          {
            imageDataUrl: dataUrl,
            imageName: file.name,
          },
          true,
        );
        setSelectedTokenId(null);
        setSelectedObjectId(null);
        setPanel("background");
        setFitRequest((value) => value + 1);
        showToast("Fundo atualizado.", "success");
      } catch (error) {
        showToast(
          error instanceof Error
            ? error.message
            : "Não foi possível abrir a imagem.",
          "error",
        );
      }
    },
    [patchBackground, showToast],
  );

  const handleTokenImageFile = useCallback(
    async (file: File) => {
      if (!selectedTokenId) {
        return;
      }

      try {
        const dataUrl = await readImageFile(file, {
          renderMaxEdge: TOKEN_IMAGE_MAX_EDGE,
        });
        const token = tabletopRef.current.tokens.find(
          (item) => item.id === selectedTokenId,
        );
        if (!token) {
          return;
        }

        patchToken(
          selectedTokenId,
          replaceActiveTokenImage(token, dataUrl),
          true,
        );
        scheduleDurableSave();
        showToast("Imagem do token atualizada.", "success");
      } catch (error) {
        showToast(
          error instanceof Error
            ? error.message
            : "Não foi possível abrir a imagem.",
          "error",
        );
      }
    },
    [patchToken, scheduleDurableSave, selectedTokenId, showToast],
  );

  const handleVariantImageFile = useCallback(
    async (file: File) => {
      if (!selectedTokenId) {
        return;
      }

      try {
        const dataUrl = await readImageFile(file, {
          renderMaxEdge: TOKEN_IMAGE_MAX_EDGE,
        });
        const token = tabletopRef.current.tokens.find(
          (item) => item.id === selectedTokenId,
        );
        if (!token) {
          return;
        }

        const nextImages = appendTokenImageVariant(token, dataUrl);
        if (nextImages.variants.length === token.variants.length) {
          showToast(
            token.variants.includes(dataUrl)
              ? "Essa imagem já está nas variantes."
              : `O limite é de ${MAX_TOKEN_IMAGE_VARIANTS} variantes.`,
            "warning",
          );
          return;
        }

        patchToken(selectedTokenId, nextImages, true);
        scheduleDurableSave();
        showToast("Variante adicionada.", "success");
      } catch (error) {
        showToast(
          error instanceof Error
            ? error.message
            : "Não foi possível abrir a imagem.",
          "error",
        );
      }
    },
    [patchToken, scheduleDurableSave, selectedTokenId, showToast],
  );

  const handleLibraryImageFile = useCallback(
    async (file: File) => {
      const itemId = libraryImageTargetRef.current;
      if (!itemId) {
        return;
      }

      try {
        const dataUrl = await readImageFile(file, {
          renderMaxEdge: TOKEN_IMAGE_MAX_EDGE,
        });
        const item = tabletopRef.current.tokenLibrary.find(
          (entry) => entry.id === itemId,
        );
        if (!item) {
          return;
        }

        patchLibraryToken(itemId, replaceActiveTokenImage(item, dataUrl));
        showToast("Imagem da biblioteca atualizada.", "success");
      } catch (error) {
        showToast(
          error instanceof Error
            ? error.message
            : "Não foi possível abrir a imagem.",
          "error",
        );
      } finally {
        libraryImageTargetRef.current = null;
      }
    },
    [patchLibraryToken, showToast],
  );

  const handleLibraryVariantImageFile = useCallback(
    async (file: File) => {
      const itemId = libraryVariantTargetRef.current;
      if (!itemId) {
        return;
      }

      try {
        const dataUrl = await readImageFile(file, {
          renderMaxEdge: TOKEN_IMAGE_MAX_EDGE,
        });
        const item = tabletopRef.current.tokenLibrary.find(
          (entry) => entry.id === itemId,
        );
        if (!item) {
          return;
        }

        const nextImages = appendTokenImageVariant(item, dataUrl);
        if (nextImages.variants.length === item.variants.length) {
          showToast(
            item.variants.includes(dataUrl)
              ? "Essa imagem já está nas variantes."
              : `O limite é de ${MAX_TOKEN_IMAGE_VARIANTS} variantes.`,
            "warning",
          );
          return;
        }

        patchLibraryToken(itemId, nextImages);
        showToast("Variante da biblioteca adicionada.", "success");
      } catch (error) {
        showToast(
          error instanceof Error
            ? error.message
            : "Não foi possível abrir a imagem.",
          "error",
        );
      } finally {
        libraryVariantTargetRef.current = null;
      }
    },
    [patchLibraryToken, showToast],
  );

  const handleObjectImageFile = useCallback(
    async (file: File) => {
      const itemId = objectImageTargetRef.current;
      if (!itemId) {
        return;
      }

      try {
        validateObjectImageFile(file);
        const dataUrl = await readImageFile(file, {
          renderMaxEdge: OBJECT_IMAGE_MAX_EDGE,
        });
        patchObjectLibraryItem(itemId, { imageDataUrl: dataUrl });
        showToast("Imagem do objeto atualizada.", "success");
      } catch (error) {
        showToast(
          error instanceof Error
            ? error.message
            : "Não foi possível abrir a imagem.",
          "error",
        );
      } finally {
        objectImageTargetRef.current = null;
      }
    },
    [patchObjectLibraryItem, showToast],
  );

  const handleDroppedObjectFile = useCallback(
    async (file: File, point: Point) => {
      try {
        validateObjectImageFile(file);
        const dataUrl = await readImageFile(file, {
          renderMaxEdge: OBJECT_IMAGE_MAX_EDGE,
        });
        const imageSize = await readImageDimensions(dataUrl);
        const current = tabletopRef.current;
        const dimensions = fitObjectImageToGrid(imageSize, current.grid.size);
        const item: ObjectLibraryItem = {
          id: createId("object-library"),
          name: objectNameFromFile(
            file,
            `Objeto ${current.objectLibrary.length + 1}`,
          ),
          imageDataUrl: dataUrl,
          defaultWidth: dimensions.width,
          defaultHeight: dimensions.height,
          defaultLayer: "below-tokens",
          lockAspectRatio: true,
        };
        const object = objectFromLibraryItem(item, current, point);

        applyChange((document) => ({
          ...document,
          objectLibrary: [...document.objectLibrary, item],
          objects: [...document.objects, object],
        }));
        setSelectedTokenId(null);
        setSelectedObjectId(object.id);
        setSelectedObjectLibraryId(item.id);
        setPanel(null);
        setTool("select");
        showToast(`${object.name} colocado na cena.`, "success");
      } catch (error) {
        showToast(
          error instanceof Error
            ? error.message
            : "Não foi possível criar o objeto com essa imagem.",
          "error",
        );
      }
    },
    [applyChange, showToast],
  );

  const exportTabletop = useCallback(() => {
    exportDocument(tabletopRef.current);
    setMoreOpen(false);
    showToast("Arquivo da mesa exportado.", "success");
  }, [showToast]);

  const importTabletop = useCallback(
    async (file: File) => {
      try {
        const raw = await readJsonFile(file);
        if (
          typeof raw !== "object" ||
          raw === null ||
          !("version" in raw) ||
          ![1, 2].includes((raw as { version?: number }).version ?? -1)
        ) {
          throw new Error("Este arquivo não é uma mesa compatível.");
        }

        const imported = normalizeImportedDocument(raw);
        const losses = describeImportLosses(
          tallyRawContent(raw),
          tallyDocumentContent(imported),
        );

        applyChange(() => imported, true);
        setSelectedTokenId(null);
        setSelectedObjectId(null);
        setPanel(null);
        setFitRequest((value) => value + 1);
        setMoreOpen(false);

        if (losses) {
          showToast(
            `Mesa importada, mas parte do conteúdo não foi lida: ${losses}. Isso costuma acontecer quando o arquivo referencia itens de biblioteca que ele não inclui.`,
            "error",
          );
        } else {
          showToast("Mesa importada.", "success");
        }
      } catch (error) {
        showToast(
          error instanceof Error
            ? error.message
            : "Não foi possível importar a mesa.",
          "error",
        );
      }
    },
    [applyChange, showToast],
  );

  const resetTabletop = useCallback(() => {
    setMoreOpen(false);
    setConfirmation({
      title: "Criar uma mesa vazia",
      description:
        "A mesa atual será substituída. Ela ainda poderá ser recuperada com Desfazer durante esta sessão.",
      actionLabel: "Criar mesa vazia",
      action: () => {
        applyChange(() => createInitialDocument(), true);
        setSelectedTokenId(null);
        setSelectedObjectId(null);
        setPanel(null);
        setTool("select");
        setFitRequest((value) => value + 1);
        void store.clear?.();
        showToast("Nova mesa criada.");
      },
    });
  }, [applyChange, showToast, store]);

  const openPlayerView = useCallback(() => {
    setMoreOpen(false);
    const playerUrl = new URL(window.location.href);
    playerUrl.searchParams.set("view", "players");
    playerUrl.hash = "";

    const playerWindow = window.open(
      playerUrl.toString(),
      "mester-player-view",
      "popup,width=1280,height=720",
    );

    if (!playerWindow) {
      showToast(
        "O navegador bloqueou a nova janela. Permita pop-ups para abrir a tela dos jogadores.",
        "error",
      );
      return;
    }

    playerWindow.focus();
    showToast("Tela dos jogadores aberta.", "success");
  }, [showToast]);

  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) =>
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement ||
      (target instanceof HTMLElement && target.isContentEditable);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) {
        if (event.key === "Escape") {
          (event.target as HTMLElement).blur();
        }
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) {
          redo();
        } else {
          undo();
        }
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        exportTabletop();
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "c") {
        event.preventDefault();
        copySelection();
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "v") {
        event.preventDefault();
        pasteClipboard();
        return;
      }

      if (event.code === "Space" && !event.repeat) {
        event.preventDefault();
        setSpacePanning(true);
        return;
      }

      if (
        (event.key === "Delete" || event.key === "Backspace") &&
        multiTokenIds.length + multiObjectIds.length > 0
      ) {
        event.preventDefault();
        deleteSelection();
        return;
      }

      if (
        (event.key === "Delete" || event.key === "Backspace") &&
        (selectedTokenId || selectedObjectId)
      ) {
        event.preventDefault();
        if (selectedObjectId) {
          deleteSelectedObject();
        } else {
          deleteSelectedToken();
        }
        return;
      }

      if (event.key === "Escape") {
        setSelectedTokenId(null);
        setSelectedObjectId(null);
        setMultiTokenIds([]);
        setMultiObjectIds([]);
        setPanel(null);
        setMoreOpen(false);
        setTool(isMobileLayout ? "pan" : "select");
        return;
      }

      const shortcut = event.key.toLowerCase();
      const tools: Record<string, Tool> = {
        v: "select",
        h: "pan",
        t: "token",
        o: "object",
        f: "fog-hide",
        r: "fog-reveal",
        p: "draw",
        m: "measure",
        a: "measure-area",
        e: "template",
        j: "door",
      };
      if (shortcut === "g") {
        event.preventDefault();
        patchGrid({ visible: !tabletopRef.current.grid.visible }, true);
        return;
      }
      if (shortcut === "s") {
        event.preventDefault();
        if (panel !== "audio") {
          setSelectedTokenId(null);
          setSelectedObjectId(null);
        }
        setPanel((current) => (current === "audio" ? null : "audio"));
        return;
      }
      if (shortcut === "d" && selectedTokenId) {
        event.preventDefault();
        duplicateSelectedToken();
        return;
      }
      if (shortcut === "d" && selectedObjectId) {
        event.preventDefault();
        duplicateSelectedObject();
        return;
      }
      if (shortcut === "l" && selectedToken) {
        event.preventDefault();
        patchToken(selectedToken.id, { locked: !selectedToken.locked }, true);
        return;
      }
      if (shortcut === "l" && selectedObject) {
        event.preventDefault();
        patchObject(
          selectedObject.id,
          { locked: !selectedObject.locked },
          true,
        );
        return;
      }
      if (tools[shortcut]) {
        event.preventDefault();
        selectTool(tools[shortcut]);
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") {
        setSpacePanning(false);
      }
    };
    const handleWindowBlur = () => setSpacePanning(false);

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleWindowBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, [
    copySelection,
    deleteSelectedObject,
    deleteSelectedToken,
    deleteSelection,
    duplicateSelectedObject,
    duplicateSelectedToken,
    exportTabletop,
    pasteClipboard,
    isMobileLayout,
    multiObjectIds,
    multiTokenIds,
    panel,
    patchGrid,
    patchObject,
    patchToken,
    redo,
    selectTool,
    selectedToken,
    selectedTokenId,
    selectedObject,
    selectedObjectId,
    undo,
  ]);

  const zoomAroundCenter = useCallback((factor: number) => {
    setViewport((current) => {
      const scale = clamp(current.scale * factor, 0.15, 4);
      const center = {
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
      };
      const worldPoint = {
        x: (center.x - current.x) / current.scale,
        y: (center.y - current.y) / current.scale,
      };
      return {
        scale,
        x: center.x - worldPoint.x * scale,
        y: center.y - worldPoint.y * scale,
      };
    });
  }, []);

  const initiativeSelectedTokenIds = useMemo(
    () =>
      multiTokenIds.length > 0
        ? multiTokenIds
        : selectedTokenId
          ? [selectedTokenId]
          : [],
    [multiTokenIds, selectedTokenId],
  );

  const effectiveTool: Tool = spacePanning ? "pan" : tool;
  const hasContent =
    Boolean(tabletop.background.imageDataUrl) ||
    tabletop.objects.length > 0 ||
    tabletop.tokens.length > 0 ||
    tabletop.fog.baseHidden ||
    tabletop.fog.strokes.length > 0 ||
    tabletop.drawings.length > 0 ||
    tabletop.templates.length > 0 ||
    tabletop.doors.length > 0 ||
    tabletop.lighting.darkness > 0;
  const canUndo = pastRef.current.length > 0;
  const canRedo = futureRef.current.length > 0;
  void historyRevision;

  useEffect(() => {
    if (!hasContent) return;
    const sceneId = tabletop.activeSceneId;
    setSeenContentScenes((prev) => {
      if (prev.has(sceneId)) return prev;
      persistSeenContentScene(sceneId, prev);
      return new Set(prev).add(sceneId);
    });
  }, [hasContent, tabletop.activeSceneId]);

  const showEmptyStatePrompt =
    !hasContent && !seenContentScenes.has(tabletop.activeSceneId);

  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA"
      ) {
        return;
      }
      if (event.key === "?") {
        event.preventDefault();
        setShortcutsOpen(true);
        return;
      }
      const num = parseInt(event.key, 10);
      if (num >= 1 && num <= MAX_TOKEN_IMAGE_VARIANTS && selectedTokenId) {
        const token = tabletop.tokens.find((t) => t.id === selectedTokenId);
        if (token && token.variants.length >= num) {
          patchToken(
            selectedTokenId,
            { imageDataUrl: token.variants[num - 1] },
            true,
          );
        }
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [selectedTokenId, tabletop.tokens, patchToken]);

  return (
    <div
      ref={appRef}
      className={`app-shell${
        selectedToken || selectedObject || panel ? " has-side-panel" : ""
      }${topbarNavigation ? " has-topbar-navigation" : ""}${
        menusCollapsed ? " menus-collapsed" : ""
      }`}
      style={{ "--inspector-width": `${railWidth}px` } as CSSProperties}
      inert={!hydrated}
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDrop={(event) => {
        event.preventDefault();
        const file = Array.from(event.dataTransfer.files).find((item) =>
          item.type.startsWith("image/"),
        );
        if (file) {
          const stage = appRef.current?.querySelector<HTMLElement>(
            ".canvas-area > .stage-host",
          );
          const bounds = stage?.getBoundingClientRect();
          const droppedOnStage =
            bounds !== undefined &&
            event.clientX >= bounds.left &&
            event.clientX <= bounds.right &&
            event.clientY >= bounds.top &&
            event.clientY <= bounds.bottom;

          if (droppedOnStage && bounds) {
            const point = {
              x: clamp(
                (event.clientX - bounds.left - viewport.x) / viewport.scale,
                0,
                tabletop.world.width,
              ),
              y: clamp(
                (event.clientY - bounds.top - viewport.y) / viewport.scale,
                0,
                tabletop.world.height,
              ),
            };
            if (tool === "object") {
              void handleDroppedObjectFile(file, point);
            } else {
              setPendingImageDrop({ file, point });
            }
          } else {
            void handleBackgroundFile(file);
          }
        }
      }}
    >
      {!hydrated ? (
        <div className="editor-loading-overlay" role="status" aria-live="polite">
          <LuLoaderCircle className="animate-spin" size={26} />
          <span>Carregando mesa…</span>
        </div>
      ) : null}

      <header className="topbar">
        {topbarNavigation ? (
          <nav className="topbar-navigation" aria-label="Navegação da mesa">
            {topbarNavigation}
          </nav>
        ) : null}

        <button
          type="button"
          className="brand"
          aria-label={menusCollapsed ? "Mostrar menus" : "Ocultar menus"}
          aria-pressed={menusCollapsed}
          title={menusCollapsed ? "Mostrar menus" : "Ocultar menus"}
          onClick={() => {
            setMenusCollapsed((collapsed) => !collapsed);
            setMoreOpen(false);
          }}
        >
          <span className="brand-mark">
            <LogoMark size={23} />
          </span>
          <span className="brand-copy">
            <b>MESTER</b>
            <small>TABLETOP</small>
          </span>
        </button>

        <div className="document-context">
          <div className="document-title">
            <Input
              aria-label="Nome da mesa"
              value={tabletop.title}
              maxLength={64}
              onChange={(event) =>
                applyChange(
                  (document) => ({
                    ...document,
                    title: event.target.value || "Nova mesa",
                  }),
                  false,
                )
              }
            />
          </div>

          <div className="topbar-status">
            {!topbarStatus ? (
              <Badge
                variant="outline"
                className={`save-state ${saveStatus}`}
                role="status"
                aria-live="polite"
              >
                <i />
                {saveStatus === "loading"
                  ? "Abrindo"
                  : saveStatus === "saving"
                    ? "Salvando"
                    : saveStatus === "pending"
                      ? "Alterações locais"
                      : saveStatus === "error"
                        ? "Não salvo"
                        : "Salvo"}
              </Badge>
            ) : null}
            <div
              className="editor-inline-status"
              role="status"
              aria-live="polite"
            >
              {editorStatus ? (
                <span key={editorStatus.revision}>
                  <LuCheck size={16} />
                  {editorStatus.message}
                </span>
              ) : null}
            </div>
            {topbarStatus}
          </div>
        </div>

        <div className="topbar-actions">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="hidden h-8 gap-2 border-line bg-ink-850 text-xs text-ink-400 hover:bg-ink-800 hover:text-paper sm:flex"
            onClick={() => setCommandPaletteOpen(true)}
          >
            <LuCommand size={14} />
            <span>Buscar comandos...</span>
            <kbd className="numeral rounded-sm border border-line-strong bg-ink-800 px-1 py-0.5 text-micro text-ink-400">
              ⌘K
            </kbd>
          </Button>
          <div className="history-actions" aria-label="Histórico de edição">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Desfazer"
              title="Desfazer (Ctrl+Z)"
              disabled={!canUndo}
              onClick={undo}
            >
              <LuUndo2 size={18} />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Refazer"
              title="Refazer (Ctrl+Y)"
              disabled={!canRedo}
              onClick={redo}
            >
              <LuRedo2 size={18} />
            </Button>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={`performance-chip${performanceMode ? " is-active" : ""}`}
            aria-label="Modo econômico"
            aria-pressed={performanceMode}
            title={
              performanceMode
                ? "Modo econômico ativo: animações rodam com menor consumo"
                : "Ativar modo econômico para reduzir animações e uso gráfico"
            }
            onClick={() => setPerformanceMode(!performanceMode)}
          >
            <LuSparkles size={16} />
          </Button>
          <Button
            type="button"
            variant="ghost"
            className={`top-action${syncViewport ? " is-active" : ""}`}
            aria-pressed={syncViewport}
            onClick={() => setSyncViewport(!syncViewport)}
          >
            <LuFocus size={17} />
            <span>Sincronizar Visão</span>
          </Button>
          <DropdownMenu open={moreOpen} onOpenChange={setMoreOpen}>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={`icon-button${moreOpen ? " is-active" : ""}`}
                  aria-label="Mais opções"
                />
              }
            >
              <LuEllipsis size={20} />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="more-menu" align="end">
              <DropdownMenuItem
                onClick={() => {
                  setMoreOpen(false);
                  setShortcutsOpen(true);
                }}
              >
                <LuGrid3X3 size={16} />
                <span>
                  <b>Atalhos de teclado</b>
                  <small>Ver todos os comandos disponíveis</small>
                </span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel className="more-menu-heading">
                  <span>Ações da mesa</span>
                  <small>Arquivos e reinicialização</small>
                </DropdownMenuLabel>
                <DropdownMenuItem onClick={exportTabletop}>
                  <LuDownload size={17} />
                  <span>
                    <b>Exportar mesa</b>
                    <small>Baixar arquivo JSON</small>
                  </span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => importInputRef.current?.click()}
                >
                  <LuFolderOpen size={17} />
                  <span>
                    <b>Importar mesa</b>
                    <small>Abrir arquivo JSON</small>
                  </span>
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={resetTabletop}>
                <LuTrash2 size={17} />
                <span>
                  <b>Nova mesa vazia</b>
                  <small>Limpar o tabletop atual</small>
                </span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <main className="workbench">
        <EditorToolbar
          tool={tool}
          effectiveTool={effectiveTool}
          spacePanning={spacePanning}
          panel={panel}
          playerMonitorOpen={playerMonitorOpen}
          onSelectTool={selectTool}
          onTogglePanel={(p) => {
            setPanel((current) => (current === p ? null : p));
            if (p !== null) {
              setSelectedTokenId(null);
              setSelectedObjectId(null);
              setTool("select");
              if (p === "library") {
                setSelectedLibraryId(
                  (current) => current ?? tabletop.tokenLibrary[0]?.id ?? null,
                );
              } else if (p === "object-library") {
                setSelectedObjectLibraryId(
                  (current) => current ?? tabletop.objectLibrary[0]?.id ?? null,
                );
              }
            }
          }}
          onTogglePlayerMonitor={() => setPlayerMonitorOpen((open) => !open)}
          onOpenPlayerView={openPlayerView}
        />

        <section
          id="tabletop-canvas-panel"
          className="canvas-area"
          role="tabpanel"
          aria-label="Mesa virtual"
          aria-labelledby={`scene-tab-${tabletop.activeSceneId}`}
        >
          <SceneTabs
            scenes={tabletop.scenes}
            activeSceneId={tabletop.activeSceneId}
            playerSceneId={tabletop.playerSceneId}
            onSetPlayerScene={setPlayerScene}
            onSwitch={switchScene}
            onRename={renameScene}
            onDelete={deleteScene}
            onDuplicate={duplicateActiveScene}
            onAdd={addScene}
            nowPlaying={
              tabletop.audio.trackId === null
                ? null
                : (() => {
                    const track = tabletop.audioLibrary.find(
                      (item) => item.id === tabletop.audio.trackId,
                    );
                    return track === undefined
                      ? null
                      : { name: track.name, playing: audioEngineState.soundtrackPlaying };
                  })()
            }
            onTogglePlayback={togglePlaybackAudio}
            onOpenAudioPanel={() => setPanel("audio")}
          />

          <TabletopStage
            document={tabletop}
            animationFps={performanceMode ? 24 : 60}
            performanceMode={performanceMode}
            tool={effectiveTool}
            tapSelectsWhilePanning={isMobileLayout}
            brushSize={brushSize}
            fogShape={fogShape}
            templateShape={templateShape}
            drawColor={drawColor}
            drawSize={drawSize}
            drawPreviewOverlay={live.overlays.drawStroke}
            selectedTokenId={selectedTokenId}
            selectedObjectId={selectedObjectId}
            presentation={false}
            viewport={viewport}
            fitRequest={fitRequest}
            onViewportChange={setViewport}
            onPreviewViewport={previewViewportMove}
            multiTokenIds={multiTokenIds}
            multiObjectIds={multiObjectIds}
            onMarqueeSelect={selectMarquee}
            onMoveSelection={moveSelection}
            onSelectToken={(tokenId) => {
              const group = tokenId ? tokenGroupMembers(tabletop, tokenId) : null;
              if (group) {
                setSelectedTokenId(null);
                setSelectedObjectId(null);
                setPanel(null);
                if (isMobileLayout) setTool("select");
                setMultiTokenIds(group);
                setMultiObjectIds([]);
                return;
              }
              setSelectedTokenId(tokenId);
              if (tokenId) {
                setSelectedObjectId(null);
                setPanel(null);
                if (isMobileLayout) setTool("select");
                if (!multiTokenIds.includes(tokenId)) {
                  clearMultiSelection();
                }
              } else {
                returnToMobilePanTool();
              }
            }}
            onSelectObject={(objectId) => {
              setSelectedObjectId(objectId);
              if (objectId) {
                setSelectedTokenId(null);
                setPanel(null);
                if (isMobileLayout) setTool("select");
                if (!multiObjectIds.includes(objectId)) {
                  clearMultiSelection();
                }
              } else {
                returnToMobilePanTool();
              }
            }}
            onAddToken={addToken}
            onAddObject={addObject}
            onUpdateToken={(tokenId, patch) => patchToken(tokenId, patch, true)}
            onUpdateObject={(objectId, patch) =>
              patchObject(objectId, patch, true)
            }
            onPreviewToken={previewTokenMove}
            onPreviewObject={previewObjectMove}
            onInteractionStart={handleInteractionStart}
            onInteractionEnd={handleInteractionEnd}
            onAddFogStroke={appendFogStroke}
            onAddDrawStroke={appendDrawStroke}
            onAddAreaTemplate={addAreaTemplate}
            onRemoveAreaTemplate={removeAreaTemplate}
            onMoveAreaTemplate={moveAreaTemplate}
            onAddDoor={addDoor}
            onMoveDoor={moveDoor}
            onToggleDoor={toggleDoor}
            onMeasurementChange={(measurement) =>
              live.publishOverlays({ measurement })
            }
            onFogPreviewChange={(fogStroke) =>
              live.publishOverlays({ fogStroke })
            }
            onDrawPreviewChange={(drawStroke) =>
              live.publishOverlays({ drawStroke })
            }
          />

          {showEmptyStatePrompt ? (
            <div className="empty-state">
              <div className="empty-illustration" aria-hidden="true">
                <span className="empty-grid" />
                <span className="empty-token one" />
                <span className="empty-token two" />
              </div>
              <span className="eyebrow">SUA MESA ESTÁ PRONTA</span>
              <h1>Comece pelo mapa</h1>
              <p>
                Arraste uma imagem para cá ou escolha um arquivo. Depois
                adicione tokens e pinte as áreas que devem ficar ocultas.
              </p>
              <div className="empty-actions">
                <Button
                  type="button"
                  className="primary-button"
                  onClick={() => backgroundInputRef.current?.click()}
                >
                  <LuUpload size={17} />
                  Escolher mapa
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="secondary-button"
                  onClick={() => addToken()}
                >
                  <LuPlus size={17} />
                  Adicionar token
                </Button>
              </div>
              <small>
                Também funciona soltando PNG, JPG, WebP ou GIF de até{" "}
                {MAX_IMAGE_FILE_SIZE_MB} MB aqui.
              </small>
            </div>
          ) : null}

          {multiTokenIds.length + multiObjectIds.length >= 2 ? (
            <SelectionToolbar
              tokenCount={multiTokenIds.length}
              objectCount={multiObjectIds.length}
              canGroup={multiTokenIds.length >= 2}
              canUngroup={selectionHasGroup}
              onAlign={alignSelection}
              onDistribute={distributeSelection}
              onGroup={groupSelection}
              onUngroup={ungroupSelection}
              onClear={clearMultiSelection}
            />
          ) : null}

          <div className="zoom-controls" aria-label="Controles de zoom">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Diminuir zoom"
              onClick={() => zoomAroundCenter(1 / 1.18)}
            >
              <LuMinus size={16} />
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="zoom-value"
              aria-label="Centralizar mesa"
              onClick={() => setFitRequest((value) => value + 1)}
            >
              {Math.round(viewport.scale * 100)}%
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Aumentar zoom"
              onClick={() => zoomAroundCenter(1.18)}
            >
              <LuPlus size={16} />
            </Button>
            <span />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Enquadrar mesa"
              title="Enquadrar mesa"
              onClick={() => setFitRequest((value) => value + 1)}
            >
              <LuFocus size={16} />
            </Button>
          </div>

          {tool === "fog-hide" || tool === "fog-reveal" ? (
            <div className="brush-control">
              <span
                className={`brush-mode ${
                  tool === "fog-hide" ? "hide" : "reveal"
                }`}
              >
                {tool === "fog-hide" ? (
                  <LuEyeOff size={16} />
                ) : (
                  <LuEraser size={16} />
                )}
                {tool === "fog-hide" ? "Ocultando" : "Revelando"}
              </span>
              <ToggleGroup
                className="fog-shape-switch"
                aria-label="Forma da névoa"
                value={[fogShape]}
                onValueChange={(value) => {
                  const shape = value[0];
                  if (
                    shape === "brush" ||
                    shape === "rectangle" ||
                    shape === "ellipse"
                  ) {
                    setFogShape(shape);
                  }
                }}
                spacing={0}
              >
                {(
                  [
                    ["brush", "Pincel", <LuBrush key="brush" size={16} />],
                    [
                      "rectangle",
                      "Retângulo",
                      <LuRectangleHorizontal key="rectangle" size={16} />,
                    ],
                    [
                      "ellipse",
                      "Círculo",
                      <LuCircle key="ellipse" size={16} />,
                    ],
                  ] as const
                ).map(([shape, label, icon]) => (
                  <ToggleGroupItem
                    key={shape}
                    value={shape}
                    className={`fog-shape-button${
                      fogShape === shape ? " is-active" : ""
                    }`}
                    aria-label={label}
                    title={label}
                  >
                    {icon}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              {fogShape === "brush" ? (
                <Label>
                  <span
                    className="brush-preview"
                    style={{
                      width: clamp(brushSize / 5, 14, 42),
                      height: clamp(brushSize / 5, 14, 42),
                    }}
                  />
                  <Slider
                    min={24}
                    max={360}
                    step={8}
                    aria-label="Tamanho do pincel"
                    value={brushSize}
                    onValueChange={(value) =>
                      setBrushSize(typeof value === "number" ? value : value[0])
                    }
                  />
                  <output>{brushSize}px</output>
                </Label>
              ) : (
                <span className="measurement-help">
                  {fogShape === "rectangle"
                    ? "Arraste para delimitar a área · Shift cria um quadrado"
                    : "Arraste para delimitar a área · Shift cria um círculo"}
                </span>
              )}
              <Separator orientation="vertical" className="brush-divider" />
              <Button
                type="button"
                variant="ghost"
                onClick={() =>
                  replaceFog({
                    ...tabletopRef.current.fog,
                    baseHidden: true,
                    strokes: [],
                  })
                }
              >
                <LuEyeClosed size={16} />
                Ocultar tudo
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  const strokeCount = tabletopRef.current.fog.strokes.length;
                  setConfirmation({
                    title: "Limpar toda a névoa?",
                    description: `Isso remove ${strokeCount} ${strokeCount === 1 ? "traço" : "traços"} e revela todo o mapa. Você ainda poderá usar Desfazer nesta sessão.`,
                    actionLabel: "Limpar névoa",
                    action: () => {
                      replaceFog({
                        ...tabletopRef.current.fog,
                        baseHidden: false,
                        strokes: [],
                        explored: [],
                      });
                      showToast("Névoa limpa.", "success");
                    },
                  });
                }}
              >
                <LuEye size={16} />
                Limpar
              </Button>
            </div>
          ) : null}

          {tool === "draw" ? (
            <div className="brush-control">
              <span className="brush-mode draw">
                <LuPen size={16} />
                Desenhando
              </span>
              <div className="swatch-list">
                {DRAW_COLORS.map((color) => (
                  <Button
                    key={color}
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    className={`color-swatch${
                      drawColor === color ? " is-selected" : ""
                    }`}
                    style={{ backgroundColor: color }}
                    aria-label={`Usar cor ${color}`}
                    onClick={() => setDrawColor(color)}
                  >
                    {drawColor === color ? <LuCheck size={13} /> : null}
                  </Button>
                ))}
                <Label
                  className="color-swatch custom-color"
                  title="Cor personalizada"
                >
                  <input
                    type="color"
                    value={drawColor}
                    aria-label="Cor personalizada da caneta"
                    onChange={(event) => setDrawColor(event.target.value)}
                  />
                  <LuPlus size={14} />
                </Label>
              </div>
              <Label>
                <span
                  className="brush-preview"
                  style={{
                    width: clamp(drawSize * 2, 14, 42),
                    height: clamp(drawSize * 2, 14, 42),
                    background: drawColor,
                  }}
                />
                <Slider
                  min={2}
                  max={40}
                  step={1}
                  aria-label="Espessura da caneta"
                  value={drawSize}
                  onValueChange={(value) =>
                    setDrawSize(typeof value === "number" ? value : value[0])
                  }
                />
                <output>{drawSize}px</output>
              </Label>
              <Separator orientation="vertical" className="brush-divider" />
              <Button
                type="button"
                variant="ghost"
                disabled={tabletop.drawings.length === 0}
                onClick={() => {
                  const count = tabletop.drawings.length;
                  clearDrawings();
                  showToast(
                    count === 1
                      ? "Traço removido."
                      : `${count} traços removidos.`,
                    "success",
                  );
                }}
              >
                <LuTrash2 size={16} />
                Limpar
              </Button>
            </div>
          ) : null}

          {tool === "template" ? (
            <div className="brush-control">
              <span className="brush-mode draw">
                <LuCrosshair size={16} />
                Gabaritos
              </span>
              <ToggleGroup
                className="fog-shape-switch"
                aria-label="Forma do gabarito"
                value={[templateShape]}
                onValueChange={(value) => {
                  const shape = value[0];
                  if (
                    shape === "cone" ||
                    shape === "circle" ||
                    shape === "line" ||
                    shape === "square"
                  ) {
                    setTemplateShape(shape);
                  }
                }}
                spacing={0}
              >
                {(
                  [
                    [
                      "circle",
                      "Esfera",
                      <LuCircle key="circle" size={16} />,
                    ],
                    ["cone", "Cone", <LuTriangle key="cone" size={16} />],
                    ["line", "Linha", <LuRuler key="line" size={16} />],
                    [
                      "square",
                      "Cubo",
                      <LuRectangleHorizontal key="square" size={16} />,
                    ],
                  ] as const
                ).map(([shape, label, icon]) => (
                  <ToggleGroupItem
                    key={shape}
                    value={shape}
                    className={`fog-shape-button${
                      templateShape === shape ? " is-active" : ""
                    }`}
                    aria-label={label}
                    title={label}
                  >
                    {icon}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              <div className="swatch-list">
                {DRAW_COLORS.map((color) => (
                  <Button
                    key={color}
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    className={`color-swatch${
                      drawColor === color ? " is-selected" : ""
                    }`}
                    style={{ backgroundColor: color }}
                    aria-label={`Usar cor ${color}`}
                    onClick={() => setDrawColor(color)}
                  >
                    {drawColor === color ? <LuCheck size={13} /> : null}
                  </Button>
                ))}
              </div>
              <span className="measurement-help">
                Arraste vazio cria · arraste um gabarito move · clique remove
              </span>
              <Separator orientation="vertical" className="brush-divider" />
              <Button
                type="button"
                variant="ghost"
                disabled={tabletop.templates.length === 0}
                onClick={() => {
                  const count = tabletop.templates.length;
                  clearAreaTemplates();
                  showToast(
                    count === 1
                      ? "Gabarito removido."
                      : `${count} gabaritos removidos.`,
                    "success",
                  );
                }}
              >
                <LuTrash2 size={16} />
                Limpar
              </Button>
            </div>
          ) : null}

          {tool === "door" ? (
            <div className="brush-control">
              <span className="brush-mode draw">
                <LuDoorClosed size={16} />
                Portas
              </span>
              <span className="measurement-help">
                Arraste vazio cria · arraste uma porta move · clique abre ou
                fecha
              </span>
              <Separator orientation="vertical" className="brush-divider" />
              <Button
                type="button"
                variant="ghost"
                disabled={tabletop.doors.length === 0}
                onClick={() => {
                  const count = tabletop.doors.length;
                  clearDoors();
                  showToast(
                    count === 1
                      ? "Porta removida."
                      : `${count} portas removidas.`,
                    "success",
                  );
                }}
              >
                <LuTrash2 size={16} />
                Limpar
              </Button>
            </div>
          ) : null}

          {tool === "measure" || tool === "measure-area" ? (
            <div className="brush-control measurement-control">
              <span className="brush-mode">
                {tool === "measure" ? (
                  <LuRuler size={16} />
                ) : (
                  <LuPentagon size={16} />
                )}
                {tool === "measure" ? "Trena" : "Medir área"}
              </span>
              <span className="measurement-help">
                {tool === "measure"
                  ? "Arraste entre dois pontos para medir a distância"
                  : "Arraste para medir largura, altura e área"}
              </span>
            </div>
          ) : null}
        </section>

        {selectedObject || selectedToken || panel ? (
          <div className="editor-right-rail">
            <div
              className="editor-rail-resizer"
              role="separator"
              aria-label="Redimensionar painel lateral"
              aria-orientation="vertical"
              aria-valuemin={MIN_RAIL_WIDTH}
              aria-valuemax={MAX_RAIL_WIDTH}
              aria-valuenow={railWidth}
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === "ArrowLeft") {
                  event.preventDefault();
                  setRailWidth((value) => Math.min(MAX_RAIL_WIDTH, value + 20));
                }
                if (event.key === "ArrowRight") {
                  event.preventDefault();
                  setRailWidth((value) => Math.max(MIN_RAIL_WIDTH, value - 20));
                }
              }}
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerMove={(event) => {
                if (!event.currentTarget.hasPointerCapture(event.pointerId))
                  return;
                const shell = appRef.current?.getBoundingClientRect();
                if (!shell) return;
                const next = shell.right - event.clientX;
                setRailWidth(
                  clamp(Math.round(next), MIN_RAIL_WIDTH, MAX_RAIL_WIDTH),
                );
              }}
              onPointerUp={(event) =>
                event.currentTarget.releasePointerCapture(event.pointerId)
              }
            >
              <span />
            </div>

            {selectedObject && panel !== "bestiary" ? (
              <div className="editor-inspector-zone">
                <ObjectInspector
                  tabletop={tabletop}
                  object={selectedObject}
                  definition={selectedObjectDefinition}
                  onClose={() => {
                    setSelectedObjectId(null);
                    returnToMobilePanTool();
                  }}
                  onPatch={patchObject}
                  onChooseImage={() => {
                    objectImageTargetRef.current = selectedObject.libraryId;
                    setSelectedObjectLibraryId(selectedObject.libraryId);
                    objectInputRef.current?.click();
                  }}
                  onDuplicate={duplicateSelectedObject}
                  onMoveBackward={() => moveSelectedObject("backward")}
                  onMoveForward={() => moveSelectedObject("forward")}
                  onDelete={deleteSelectedObject}
                />
              </div>
            ) : selectedToken && panel !== "bestiary" ? (
              <div className="editor-inspector-zone">
                <TokenInspector
                  tabletop={tabletop}
                  selectedToken={selectedToken}
                  onClose={() => {
                    setSelectedTokenId(null);
                    returnToMobilePanTool();
                  }}
                  onPatchToken={patchToken}
                  onDuplicateToken={duplicateSelectedToken}
                  onMoveTokenBackward={() => moveSelectedToken("backward")}
                  onMoveTokenForward={() => moveSelectedToken("forward")}
                  onDeleteToken={deleteSelectedToken}
                  onChooseTokenImage={() => tokenInputRef.current?.click()}
                  onAddTokenVariant={() => variantInputRef.current?.click()}
                  onRemoveTokenVariant={(index) => {
                    if (selectedToken) {
                      patchToken(
                        selectedToken.id,
                        removeTokenImageVariant(selectedToken, index),
                        true,
                      );
                    }
                  }}
                  onApplyTokenVariant={(index) => {
                    if (selectedToken?.variants[index]) {
                      patchToken(
                        selectedToken.id,
                        { imageDataUrl: selectedToken.variants[index] },
                        true,
                      );
                    }
                  }}
                  onRemoveTokenImage={() => {
                    if (selectedTokenId) {
                      patchToken(selectedTokenId, { imageDataUrl: null }, true);
                    }
                  }}
                  onOpenDossier={
                    renderBestiary ? () => openDossierForToken() : undefined
                  }
                />
              </div>
            ) : null}

            {panel ? (
              <div className="editor-dock-zone">
                {panel === "library" ? (
                  <TokenLibraryPanel
                    items={mergedTokenLibrary}
                    remoteImageUrls={accountLibrary.imageUrls}
                    selectedId={selectedLibraryId}
                    onSelect={selectLibraryToken}
                    onClose={() => setPanel(null)}
                    onCreate={createLibraryToken}
                    onPatch={patchLibraryToken}
                    onPlace={placeLibraryToken}
                    onOpenDossier={
                      renderBestiary ? openDossierForLibraryItem : undefined
                    }
                    onDelete={deleteLibraryToken}
                    onChooseImage={(itemId) => {
                      libraryImageTargetRef.current = itemId;
                      setSelectedLibraryId(itemId);
                      libraryInputRef.current?.click();
                    }}
                    onChooseVariant={(itemId) => {
                      libraryVariantTargetRef.current = itemId;
                      setSelectedLibraryId(itemId);
                      libraryVariantInputRef.current?.click();
                    }}
                  />
                ) : panel === "object-library" ? (
                  <ObjectLibraryPanel
                    items={mergedObjectLibrary}
                    remoteImageUrls={accountLibrary.imageUrls}
                    selectedId={selectedObjectLibraryId}
                    onSelect={selectObjectLibraryItem}
                    onClose={() => setPanel(null)}
                    onCreate={createObjectLibraryItem}
                    onPatch={patchObjectLibraryItem}
                    onPlace={placeObjectLibraryItem}
                    onDelete={deleteObjectLibraryItem}
                    onChooseImage={(itemId) => {
                      objectImageTargetRef.current = itemId;
                      setSelectedObjectLibraryId(itemId);
                      objectInputRef.current?.click();
                    }}
                  />
                ) : panel === "background" ? (
                  <BackgroundInspector
                    tabletop={tabletop}
                    onClose={() => setPanel(null)}
                    onChooseBackground={() =>
                      backgroundInputRef.current?.click()
                    }
                    onPatchBackground={patchBackground}
                    onPatchGrid={patchGrid}
                    onPatchLighting={patchLighting}
                    onToggleFogExploration={toggleFogExploration}
                  />
                ) : panel === "dice" ? (
                  <QuickDice
                    state={quickDiceState}
                    onStateChange={setQuickDiceState}
                    onRollComplete={publishRoll}
                  />
                ) : panel === "bestiary" && renderBestiary ? (
                  renderBestiary({
                    creatureId: bestiaryTargetCreatureId,
                    token: bestiaryTarget.kind === "token" ? selectedToken ?? null : null,
                    onLinkCreature: (creatureId) => {
                      if (bestiaryTarget.kind === "library") {
                        patchLibraryToken(bestiaryTarget.itemId, {
                          creatureId: creatureId ?? undefined,
                        });
                        return;
                      }
                      if (!selectedTokenId) return;
                      patchToken(
                        selectedTokenId,
                        { creatureId: creatureId ?? undefined },
                        true,
                      );
                    },
                    onPatchToken: (patch) => {
                      if (bestiaryTarget.kind !== "token" || !selectedTokenId) return;
                      patchToken(selectedTokenId, patch, true);
                    },
                    onRoll: publishRoll,
                    onClose: () => setPanel(null),
                  })
                ) : panel === "initiative" ? (
                  <InitiativeTracker
                    tokens={tabletop.tokens}
                    state={tabletop.initiative}
                    onStateChange={setInitiativeState}
                    selectedTokenIds={initiativeSelectedTokenIds}
                    onApplyHealthDelta={applyHealthDelta}
                    onFocusToken={(tokenId) => {
                      setSelectedTokenId(tokenId);
                      setSelectedObjectId(null);
                      setPanel(null);
                      if (isMobileLayout) setTool("select");
                    }}
                  />
                ) : panel === "audio" ? (
                  <AudioPanel
                    library={tabletop.audioLibrary}
                    sceneAudio={tabletop.audio}
                    sceneName={
                      tabletop.scenes.find(
                        (scene) => scene.id === tabletop.activeSceneId,
                      )?.name ?? "cena atual"
                    }
                    engine={audioEngineState}
                    masterVolume={audioSettings.volume}
                    muted={audioSettings.muted}
                    crossfadeMs={audioSettings.crossfadeMs}
                    duckingEnabled={audioSettings.duckingEnabled}
                    onClose={() => setPanel(null)}
                    onSetMasterVolume={audioSettings.setVolume}
                    onToggleMuted={audioSettings.toggleMuted}
                    onSetCrossfadeMs={audioSettings.setCrossfadeMs}
                    onToggleDucking={() =>
                      audioSettings.setDucking(!audioSettings.duckingEnabled)
                    }
                    onImportFiles={importAudioFiles}
                    onAddUrl={addAudioUrl}
                    onPatchItem={patchAudioItem}
                    onDeleteItem={deleteAudioItem}
                    onPatchSceneAudio={patchSceneAudio}
                    onSeekSoundtrack={seekSoundtrack}
                    onTogglePlayback={togglePlaybackAudio}
                    onPlayEffect={triggerAudioEffect}
                    onStopEffect={stopEffect}
                    onResumeBlocked={() => void resumeBlockedAudio()}
                    onAddToPlaylist={addToScenePlaylist}
                    onRemoveFromPlaylist={removeFromScenePlaylist}
                    onReorderPlaylist={reorderScenePlaylist}
                    onToggleShuffle={toggleScenePlaylistShuffle}
                    onPlayPlaylist={playScenePlaylist}
                  />
                ) : panel === "layers" ? (
                  <LayersPanel
                    entries={getTabletopStackEntries(tabletop)}
                    selectedTokenId={selectedTokenId}
                    selectedObjectId={selectedObjectId}
                    onSelect={(kind, id) => {
                      if (kind === "token") {
                        setSelectedTokenId(id);
                        setSelectedObjectId(null);
                      } else {
                        setSelectedObjectId(id);
                        setSelectedTokenId(null);
                      }
                      setPanel(null);
                      if (isMobileLayout) setTool("select");
                    }}
                    onPatch={(kind, id, patch) => {
                      if (kind === "token") patchToken(id, patch, true);
                      else patchObject(id, patch, true);
                    }}
                    onReorder={reorderLayers}
                    onClose={() => setPanel(null)}
                  />
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </main>

      {playerMonitorOpen ? (
        <PlayerMonitor
          document={tabletop}
          presence={live.presence}
          overlays={live.overlays}
          performanceMode={performanceMode}
          subscribeMasterPointer={live.subscribePointer}
          registerMover={live.registerMonitorMover}
          onClose={() => setPlayerMonitorOpen(false)}
          onOpenExternal={openPlayerView}
        />
      ) : null}

      <input
        ref={audioInputRef}
        className="visually-hidden"
        type="file"
        multiple
        aria-label="Selecionar arquivos de áudio"
        accept={AUDIO_FILE_ACCEPT}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          if (files.length > 0) {
            void handleAudioFiles(files);
          }
        }}
      />
      <input
        ref={backgroundInputRef}
        className="visually-hidden"
        type="file"
        aria-label="Selecionar imagem de fundo"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) {
            void handleBackgroundFile(file);
          }
        }}
      />
      <input
        ref={tokenInputRef}
        className="visually-hidden"
        type="file"
        aria-label="Selecionar imagem do token"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) {
            void handleTokenImageFile(file);
          }
        }}
      />
      <input
        ref={variantInputRef}
        className="visually-hidden"
        type="file"
        aria-label="Adicionar variante de token"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) {
            void handleVariantImageFile(file);
          }
        }}
      />
      <input
        ref={libraryInputRef}
        className="visually-hidden"
        type="file"
        aria-label="Selecionar imagem da biblioteca"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) {
            void handleLibraryImageFile(file);
          } else {
            libraryImageTargetRef.current = null;
          }
        }}
      />
      <input
        ref={libraryVariantInputRef}
        className="visually-hidden"
        type="file"
        aria-label="Adicionar variante à biblioteca"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) {
            void handleLibraryVariantImageFile(file);
          } else {
            libraryVariantTargetRef.current = null;
          }
        }}
      />
      <input
        ref={objectInputRef}
        className="visually-hidden"
        type="file"
        aria-label="Selecionar imagem do objeto"
        accept="image/png,image/jpeg,image/webp"
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) {
            void handleObjectImageFile(file);
          } else {
            objectImageTargetRef.current = null;
          }
        }}
      />
      <input
        ref={importInputRef}
        className="visually-hidden"
        type="file"
        aria-label="Importar arquivo da mesa"
        accept="application/json,.json"
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) {
            setConfirmation({
              title: `Substituir “${tabletopRef.current.title}”?`,
              description:
                "A mesa importada substituirá todas as cenas e bibliotecas atuais. A versão anterior continuará disponível em Desfazer durante esta sessão.",
              actionLabel: "Importar e substituir",
              action: () => {
                void importTabletop(file);
              },
            });
          }
        }}
      />

      <AlertDialog
        open={confirmation !== null}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmation(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmation?.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmation?.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                const action = confirmation?.action;
                setConfirmation(null);
                action?.();
              }}
            >
              {confirmation?.actionLabel}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
        <DialogContent className="shortcuts-dialog">
          <DialogHeader>
            <DialogTitle>Atalhos de teclado</DialogTitle>
            <DialogDescription>
              Trabalhe no canvas sem tirar as mãos do teclado. Ctrl+S exporta um
              arquivo JSON; o salvamento local acontece automaticamente.
            </DialogDescription>
          </DialogHeader>
          <div className="shortcut-grid">
            <span>Selecionar / mover</span>
            <kbd>V</kbd>
            <span>Panorâmica</span>
            <kbd>H</kbd>
            <span>Adicionar token / objeto</span>
            <kbd>T</kbd>
            <kbd>O</kbd>
            <span>Névoa: ocultar / revelar</span>
            <kbd>F</kbd>
            <kbd>R</kbd>
            <span>Medir distância / área</span>
            <kbd>M</kbd>
            <kbd>A</kbd>
            <span>Caneta / gabaritos de área / portas</span>
            <kbd>P</kbd>
            <kbd>E</kbd>
            <kbd>J</kbd>
            <span>Grade / duplicar / bloquear</span>
            <kbd>G</kbd>
            <kbd>D</kbd>
            <kbd>L</kbd>
            <span>Desfazer / refazer</span>
            <kbd>Ctrl+Z</kbd>
            <kbd>Ctrl+Y</kbd>
            <span>Exportar arquivo</span>
            <kbd>Ctrl+S</kbd>
            <span>Pan temporário</span>
            <kbd>Espaço</kbd>
            <span>Excluir seleção</span>
            <kbd>Delete</kbd>
            <span>Aplicar variante do token</span>
            <kbd>1–9</kbd>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={pendingImageDrop !== null}
        onOpenChange={(open) => {
          if (!open) setPendingImageDrop(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Como usar esta imagem?</AlertDialogTitle>
            <AlertDialogDescription>
              Você soltou a imagem sobre o canvas. Escolha se ela substitui o
              fundo da cena ou entra como um objeto manipulável.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const pending = pendingImageDrop;
                setPendingImageDrop(null);
                if (pending) void handleBackgroundFile(pending.file);
              }}
            >
              Usar como fundo
            </Button>
            <AlertDialogAction
              onClick={() => {
                const pending = pendingImageDrop;
                setPendingImageDrop(null);
                if (pending)
                  void handleDroppedObjectFile(pending.file, pending.point);
              }}
            >
              Criar objeto
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        onSelectTool={(t) => selectTool(t)}
        onTogglePanel={(p) => {
          setSelectedTokenId(null);
          setSelectedObjectId(null);
          setPanel(p);
          setTool("select");
        }}
        scenes={tabletop.scenes}
        onSwitchScene={(id) => switchScene(id)}
        onQuickRoll={(die) => {
          const sides = die === "d20" ? 20 : die === "d6" ? 6 : 100;
          const roll = Math.floor(Math.random() * sides) + 1;
          showToast(`Rolagem de ${die.toUpperCase()}: ${roll}`, "neutral");
        }}
        onCenterView={() => setFitRequest((v) => v + 1)}
        onTogglePlayerView={openPlayerView}
        onToggleMonitor={() => setPlayerMonitorOpen((o) => !o)}
        onOpenOnboarding={() => setOnboardingOpen(true)}
        sfxItems={tabletop.audioLibrary.filter((item) => item.kind === "sfx")}
        onTriggerEffect={triggerAudioEffect}
      />

      <OnboardingOverlay
        isOpen={onboardingOpen}
        onClose={() => setOnboardingOpen(false)}
      />
    </div>
  );
}
