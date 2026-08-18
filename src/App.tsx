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
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { toast as notify } from "sonner";
import {
  CheckIcon,
  BrushIcon,
  CloseIcon,
  CursorIcon,
  DownloadIcon,
  DuplicateIcon,
  EraserIcon,
  EyeClosedIcon,
  EyeIcon,
  EyeOffIcon,
  EllipseIcon,
  ExpandIcon,
  FocusIcon,
  FolderOpenIcon,
  GridIcon,
  HandIcon,
  ImageIcon,
  LibraryIcon,
  LayersIcon,
  LogoMark,
  MinusIcon,
  MeasureAreaIcon,
  MeasureIcon,
  MoreIcon,
  PenIcon,
  PlusIcon,
  RectangleIcon,
  RedoIcon,
  SparklesIcon,
  TokenIcon,
  TrashIcon,
  UndoIcon,
  UploadIcon,
  DiceIcon,
  SwordsIcon,
  NotesIcon,
  CommandIcon,
} from "./components/Icons";
import { EffectsPanel } from "./components/EffectsPanel";
import { PlayerMonitor } from "./components/PlayerMonitor";
import { ObjectInspector } from "./components/ObjectInspector";
import { ObjectLibraryPanel } from "./components/ObjectLibraryPanel";
import { TokenLibraryPanel } from "./components/TokenLibraryPanel";
import { TabletopStage, type Viewport } from "./components/TabletopStage";
import {
  QuickDice,
  EMPTY_QUICK_DICE_STATE,
  type QuickDiceState,
} from "./components/QuickDice";
import { CommandPalette } from "./components/CommandPalette";
import { InitiativeTracker } from "./components/InitiativeTracker";
import { NotesPanel } from "./components/NotesPanel";
import { OnboardingOverlay } from "./components/OnboardingOverlay";
import { EditorToolbar, type PanelType } from "./components/EditorToolbar";
import { TokenInspector } from "./components/TokenInspector";
import { BackgroundInspector } from "./components/BackgroundInspector";
import {
  resumeBackgroundWork,
  suspendBackgroundWork,
} from "./sync/interactionGate";
import {
  clamp,
  createBlankScene,
  createId,
  createInitialDocument,
  EFFECT_DEFAULTS,
  getTabletopStackEntries,
  MAX_EFFECTS_PER_SCENE,
  MAX_TOKEN_IMAGE_VARIANTS,
  normalizeImportedDocument,
  projectScene,
  syncActiveScene,
  type Point,
  type DrawStroke,
  type FogStroke,
  type FogShape,
  type SceneEffect,
  type SceneEffectType,
  type ObjectEntity,
  type ObjectLibraryItem,
  projectSceneForPlayers,
  type InitiativeState,
  type TabletopDocument,
  type TabletopScene,
  type TokenEntity,
  type TokenLibraryItem,
  type Tool,
} from "./model";
import {
  exportDocument,
  MAX_IMAGE_FILE_SIZE_MB,
  readImageFile,
  readJsonFile,
} from "./files";
import { rememberRecoveryDocument } from "./recovery";
import { localTabletopStore, type TabletopStore } from "./stores/tabletopStore";
import { PlayerView } from "./PlayerView";
import { usePerformanceMode } from "./usePerformanceMode";
import { LayersPanel } from "./editor/LayersPanel";
import { SceneTabs } from "./editor/SceneTabs";
import {
  applyDocumentCommand,
  changeSetForCommand,
  createAppendDrawStrokeCommand,
  createAppendFogStrokeCommand,
  createReplaceDrawingsCommand,
  createPatchObjectCommand,
  createPatchTokenCommand,
  createReplaceFogCommand,
  createStructuralCommand,
  isPositionOnlyCommand,
  trimDocumentCommandHistory,
  type ReversibleDocumentCommand,
} from "./editor/documentCommands";
import {
  diffTabletopChangeSet,
  emptyTabletopChangeSet,
  mergeTabletopChangeSets,
  type TabletopChangeSet,
} from "./stores/persistenceChange";
import {
  createLiveSyncChannel,
  type LiveMeasurementOverlay,
  type LiveObjectMoveMessage,
  type LiveOverlayMessage,
  type LivePlayerStatusMessage,
  type LiveStateMessage,
  type LiveSyncMessage,
  type LiveTokenMoveMessage,
  type LiveViewportMessage,
} from "./liveSync";

type SidePanel = PanelType;
type SaveStatus = "loading" | "saved" | "saving" | "error";
type ToastTone = "neutral" | "success" | "warning" | "error";

const DRAW_COLORS = [
  "#ef4444",
  "#f97316",
  "#facc15",
  "#22c55e",
  "#38bdf8",
  "#8b5cf6",
  "#f4f4f5",
  "#111318",
];

const TOKEN_COLORS = [
  "#7b8bff",
  "#4ecdc4",
  "#ff6b6b",
  "#f7b731",
  "#a55eea",
  "#ff9ff3",
  "#54a0ff",
  "#1dd1a1",
];

const BACKGROUND_PRESETS = [
  { name: "Carvão", color: "#080e1a" },
  { name: "Pergaminho", color: "#6b5a3e" },
  { name: "Floresta", color: "#1f3a32" },
  { name: "Oceano", color: "#17364a" },
  { name: "Vinho", color: "#44212a" },
];

function Toggle({
  checked,
  label,
  description,
  onChange,
}: {
  checked: boolean;
  label: string;
  description?: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="toggle-row">
      <span>
        <strong>{label}</strong>
        {description ? <small>{description}</small> : null}
      </span>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
    </div>
  );
}

interface InspectorProps {
  tabletop: TabletopDocument;
  selectedToken: TokenEntity | null;
  panel: SidePanel;
  onClose: () => void;
  onPatchToken: (
    tokenId: string,
    patch: Partial<TokenEntity>,
    recordHistory?: boolean,
  ) => void;
  onDuplicateToken: () => void;
  onMoveTokenBackward: () => void;
  onMoveTokenForward: () => void;
  onDeleteToken: () => void;
  onSaveToken: () => void;
  onStashToken: () => void;
  onChooseTokenImage: () => void;
  onAddTokenVariant: () => void;
  onRemoveTokenVariant: (index: number) => void;
  onApplyTokenVariant: (index: number) => void;
  onRemoveTokenImage: () => void;
  onChooseBackground: () => void;
  onPatchBackground: (
    patch: Partial<TabletopDocument["background"]>,
    recordHistory?: boolean,
  ) => void;
  onPatchGrid: (
    patch: Partial<TabletopDocument["grid"]>,
    recordHistory?: boolean,
  ) => void;
}

const MAX_HISTORY = 60;
const MAX_HISTORY_STRUCTURAL_COST = 100_000;
const LIVE_STATE_SYNC_DELAY = 100;
const LIVE_STATE_CHECKPOINT_INTERVAL = 5_000;
const SIDE_BY_SIDE_PANELS_QUERY = "(min-width: 1400px)";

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

function describeImportLosses(before: ContentTally, after: ContentTally): string | null {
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

function libraryItemFromToken(
  token: TokenEntity,
  id = createId("library-token"),
): TokenLibraryItem {
  return {
    id,
    name: token.name,
    imageDataUrl: token.imageDataUrl,
    variants: [...token.variants],
    color: token.color,
    frame: token.frame,
    opacity: token.opacity,
    defaultSize: token.size,
    rotation: token.rotation,
    mirrorX: token.mirrorX,
    mirrorY: token.mirrorY,
    showLabel: token.showLabel,
  };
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
        id: createId("fog"),
        points: stroke.points.map((point) => ({ ...point })),
      })),
    },
    drawings: scene.drawings.map((stroke) => ({
      ...stroke,
      id: createId("draw"),
      points: stroke.points.map((point) => ({ ...point })),
    })),
    effects: scene.effects.map((effect) => ({
      ...effect,
      id: createId("effect"),
      position: effect.position ? { ...effect.position } : null,
    })),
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

function Inspector({
  tabletop,
  selectedToken,
  panel,
  onClose,
  onPatchToken,
  onDuplicateToken,
  onMoveTokenBackward,
  onMoveTokenForward,
  onDeleteToken,
  onSaveToken,
  onStashToken,
  onChooseTokenImage,
  onAddTokenVariant,
  onRemoveTokenVariant,
  onApplyTokenVariant,
  onRemoveTokenImage,
  onChooseBackground,
  onPatchBackground,
  onPatchGrid,
}: InspectorProps) {
  if (!selectedToken && panel !== "background") {
    return null;
  }

  if (selectedToken) {
    return (
      <aside className="inspector" aria-label="Propriedades do token">
        <div className="inspector-header">
          <div>
            <span className="eyebrow">TOKEN SELECIONADO</span>
            <h2>{selectedToken.name}</h2>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="icon-button subtle"
            aria-label="Fechar propriedades"
            onClick={onClose}
          >
            <CloseIcon size={18} />
          </Button>
        </div>

        <ScrollArea className="inspector-scroll">
          <section className="inspector-section token-visual-row">
            <Button
              type="button"
              variant="ghost"
              className="token-preview"
              style={{ backgroundColor: selectedToken.color }}
              onClick={onChooseTokenImage}
              aria-label="Alterar imagem do token"
            >
              {selectedToken.imageDataUrl ? (
                <img src={selectedToken.imageDataUrl} alt="" />
              ) : (
                <span>
                  {selectedToken.name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((part) => part[0] ?? "")
                    .join("")
                    .toUpperCase() || "T"}
                </span>
              )}
              <i>
                <UploadIcon size={14} />
              </i>
            </Button>
            <div>
              <strong>Aparência</strong>
              <p>
                PNG, JPEG, WebP ou GIF animado · até {MAX_IMAGE_FILE_SIZE_MB}
                {" MB."}
              </p>
              {selectedToken.imageDataUrl ? (
                <Button
                  type="button"
                  variant="link"
                  className="text-button danger"
                  onClick={onRemoveTokenImage}
                >
                  Remover imagem
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="link"
                  className="text-button"
                  onClick={onChooseTokenImage}
                >
                  Escolher imagem
                </Button>
              )}
            </div>
          </section>

          <section className="inspector-section">
            <div className="field">
              <div className="field-heading">
                <span>Variantes de imagem</span>
                <small>
                  {selectedToken.variants.length}/{MAX_TOKEN_IMAGE_VARIANTS}
                </small>
              </div>
              <div className="token-variants">
                {selectedToken.variants.map((variantUrl, index) => (
                  <div key={index} className="token-variant">
                    <Button
                      type="button"
                      variant="ghost"
                      className="token-variant-preview"
                      onClick={() => onApplyTokenVariant(index)}
                      aria-label={`Aplicar variante ${index + 1}`}
                      title={`Aplicar variante ${index + 1}`}
                    >
                      <img src={variantUrl} alt="" />
                      <kbd>{index + 1}</kbd>
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon-xs"
                      className="token-variant-remove"
                      onClick={() => onRemoveTokenVariant(index)}
                      aria-label={`Remover variante ${index + 1}`}
                      title={`Remover variante ${index + 1}`}
                    >
                      <CloseIcon size={12} />
                    </Button>
                  </div>
                ))}
                {selectedToken.variants.length < MAX_TOKEN_IMAGE_VARIANTS && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="token-variant-add"
                    onClick={onAddTokenVariant}
                    aria-label="Adicionar variante de imagem"
                  >
                    <PlusIcon size={18} />
                    <span>Adicionar</span>
                  </Button>
                )}
              </div>
              <small className="field-hint variant-hint">
                Use as teclas de 1 a 9 para aplicar uma variante rapidamente.
              </small>
            </div>
          </section>

          <section className="inspector-section">
            <Label className="field">
              <span>Nome</span>
              <Input
                type="text"
                value={selectedToken.name}
                maxLength={48}
                onChange={(event) =>
                  onPatchToken(
                    selectedToken.id,
                    { name: event.target.value || "Token" },
                    false,
                  )
                }
              />
            </Label>

            <div className="field">
              <span>Cor</span>
              <div className="swatch-list">
                {TOKEN_COLORS.map((color) => (
                  <Button
                    key={color}
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    className={`color-swatch${
                      selectedToken.color === color ? " is-selected" : ""
                    }`}
                    style={{ backgroundColor: color }}
                    aria-label={`Usar cor ${color}`}
                    onClick={() =>
                      onPatchToken(selectedToken.id, { color }, true)
                    }
                  >
                    {selectedToken.color === color ? (
                      <CheckIcon size={13} />
                    ) : null}
                  </Button>
                ))}
                <Label
                  className="color-swatch custom-color"
                  title="Cor personalizada"
                >
                  <input
                    type="color"
                    value={selectedToken.color}
                    aria-label="Cor personalizada"
                    onChange={(event) =>
                      onPatchToken(
                        selectedToken.id,
                        { color: event.target.value },
                        false,
                      )
                    }
                  />
                  <PlusIcon size={14} />
                </Label>
              </div>
            </div>

            <div className="field">
              <span>Recorte e fundo</span>
              <ToggleGroup
                className="token-frame-options"
                value={[selectedToken.frame]}
                onValueChange={(value) => {
                  const frame = value[0];
                  if (
                    frame === "circle" ||
                    frame === "square" ||
                    frame === "none"
                  ) {
                    onPatchToken(selectedToken.id, { frame }, true);
                  }
                }}
                variant="outline"
                spacing={0}
              >
                {(
                  [
                    ["circle", "Circular"],
                    ["square", "Quadrado"],
                    ["none", "Transparente"],
                  ] as const
                ).map(([frame, label]) => (
                  <ToggleGroupItem
                    key={frame}
                    value={frame}
                    className={`token-frame-option${
                      selectedToken.frame === frame ? " is-active" : ""
                    }`}
                  >
                    <i
                      className={`frame-preview ${frame}`}
                      aria-hidden="true"
                    />
                    {label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              {selectedToken.frame === "none" && !selectedToken.imageDataUrl ? (
                <small className="field-hint">
                  Adicione uma imagem PNG ou WebP para usar o fundo
                  transparente.
                </small>
              ) : null}
            </div>
          </section>

          <section className="inspector-section">
            <Label className="range-field">
              <span>
                <b>Opacidade</b>
                <output>{Math.round(selectedToken.opacity * 100)}%</output>
              </span>
              <Slider
                min={0.1}
                max={1}
                step={0.05}
                value={selectedToken.opacity}
                onValueChange={(value) =>
                  onPatchToken(
                    selectedToken.id,
                    {
                      opacity: typeof value === "number" ? value : value[0],
                    },
                    false,
                  )
                }
              />
            </Label>
            <Label className="range-field">
              <span>
                <b>Tamanho</b>
                <output>{Math.round(selectedToken.size)} px</output>
              </span>
              <Slider
                min={24}
                max={240}
                step={2}
                value={selectedToken.size}
                onValueChange={(value) =>
                  onPatchToken(
                    selectedToken.id,
                    {
                      size: typeof value === "number" ? value : value[0],
                    },
                    false,
                  )
                }
              />
            </Label>
            <Label className="range-field">
              <span>
                <b>Rotação</b>
                <output>{Math.round(selectedToken.rotation)}°</output>
              </span>
              <Slider
                min={0}
                max={359}
                value={selectedToken.rotation}
                onValueChange={(value) =>
                  onPatchToken(
                    selectedToken.id,
                    {
                      rotation: typeof value === "number" ? value : value[0],
                    },
                    false,
                  )
                }
              />
            </Label>
            <div className="field">
              <span>Espelhamento</span>
              <div className="mirror-actions">
                <Button
                  type="button"
                  variant="outline"
                  className={`property-button${
                    selectedToken.mirrorX ? " is-active" : ""
                  }`}
                  aria-pressed={selectedToken.mirrorX}
                  onClick={() =>
                    onPatchToken(
                      selectedToken.id,
                      { mirrorX: !selectedToken.mirrorX },
                      true,
                    )
                  }
                >
                  <b aria-hidden="true">↔</b>
                  Horizontal
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className={`property-button${
                    selectedToken.mirrorY ? " is-active" : ""
                  }`}
                  aria-pressed={selectedToken.mirrorY}
                  onClick={() =>
                    onPatchToken(
                      selectedToken.id,
                      { mirrorY: !selectedToken.mirrorY },
                      true,
                    )
                  }
                >
                  <b aria-hidden="true">↕</b>
                  Vertical
                </Button>
              </div>
            </div>
            <div className="coordinate-row">
              <Label className="field">
                <span>X</span>
                <Input
                  type="number"
                  min="0"
                  max={tabletop.world.width}
                  value={Math.round(selectedToken.x)}
                  onChange={(event) =>
                    onPatchToken(
                      selectedToken.id,
                      {
                        x: clamp(
                          Number(event.target.value),
                          0,
                          tabletop.world.width,
                        ),
                      },
                      false,
                    )
                  }
                />
              </Label>
              <Label className="field">
                <span>Y</span>
                <Input
                  type="number"
                  min="0"
                  max={tabletop.world.height}
                  value={Math.round(selectedToken.y)}
                  onChange={(event) =>
                    onPatchToken(
                      selectedToken.id,
                      {
                        y: clamp(
                          Number(event.target.value),
                          0,
                          tabletop.world.height,
                        ),
                      },
                      false,
                    )
                  }
                />
              </Label>
            </div>
          </section>

          <section className="inspector-section">
            <div className="section-heading">
              <div>
                <strong>Ordem na mesa</strong>
                <p>Posicione entre outros tokens e objetos.</p>
              </div>
            </div>
            <div className="mirror-actions">
              <Button
                type="button"
                variant="outline"
                className="property-button"
                onClick={onMoveTokenBackward}
              >
                Enviar para trás
              </Button>
              <Button
                type="button"
                variant="outline"
                className="property-button"
                onClick={onMoveTokenForward}
              >
                Trazer para frente
              </Button>
            </div>
          </section>

          <section className="inspector-section compact">
            <Toggle
              checked={selectedToken.visible}
              label="Visível na apresentação"
              description="O mestre ainda vê tokens ocultos."
              onChange={(visible) =>
                onPatchToken(selectedToken.id, { visible }, true)
              }
            />
            <Toggle
              checked={selectedToken.locked}
              label="Travar posição"
              description="Evita movimentos acidentais."
              onChange={(locked) =>
                onPatchToken(selectedToken.id, { locked }, true)
              }
            />
            <Toggle
              checked={selectedToken.showLabel}
              label="Mostrar nome"
              description="Exibe a legenda abaixo do token."
              onChange={(showLabel) =>
                onPatchToken(selectedToken.id, { showLabel }, true)
              }
            />
          </section>
        </ScrollArea>

        <div className="inspector-footer token-inspector-actions">
          <Button
            type="button"
            variant="outline"
            className="secondary-button"
            onClick={onSaveToken}
          >
            <LibraryIcon size={17} />
            Guardar
          </Button>
          <Button
            type="button"
            variant="outline"
            className="secondary-button"
            onClick={onStashToken}
          >
            <EyeOffIcon size={17} />
            Retirar da tela
          </Button>
          <Button
            type="button"
            variant="outline"
            className="secondary-button"
            onClick={onDuplicateToken}
          >
            <DuplicateIcon size={17} />
            Duplicar
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="secondary-button danger"
            onClick={onDeleteToken}
          >
            <TrashIcon size={17} />
            Excluir
          </Button>
        </div>
      </aside>
    );
  }

  return (
    <aside className="inspector" aria-label="Configurações do fundo">
      <div className="inspector-header">
        <div>
          <span className="eyebrow">CENÁRIO</span>
          <h2>Fundo da mesa</h2>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="icon-button subtle"
          aria-label="Fechar configurações"
          onClick={onClose}
        >
          <CloseIcon size={18} />
        </Button>
      </div>

      <ScrollArea className="inspector-scroll">
        <section className="inspector-section">
          <Button
            type="button"
            variant="outline"
            className="upload-card"
            onClick={onChooseBackground}
          >
            {tabletop.background.imageDataUrl ? (
              <img src={tabletop.background.imageDataUrl} alt="" />
            ) : (
              <span className="upload-card-icon">
                <ImageIcon size={25} />
              </span>
            )}
            <span>
              <strong>
                {tabletop.background.imageName ?? "Escolher mapa ou imagem"}
              </strong>
              <small>
                PNG, JPG, WebP ou GIF · até {MAX_IMAGE_FILE_SIZE_MB} MB
              </small>
            </span>
            <UploadIcon size={18} />
          </Button>

          {tabletop.background.imageDataUrl ? (
            <>
              <div className="field">
                <span>Ajuste da imagem</span>
                <ToggleGroup
                  className="segmented"
                  value={[tabletop.background.fit]}
                  onValueChange={(value) => {
                    const fit = value[0];
                    if (
                      fit === "cover" ||
                      fit === "contain" ||
                      fit === "stretch"
                    ) {
                      onPatchBackground({ fit }, true);
                    }
                  }}
                  variant="outline"
                  spacing={0}
                >
                  {(
                    [
                      ["cover", "Preencher"],
                      ["contain", "Encaixar"],
                      ["stretch", "Esticar"],
                    ] as const
                  ).map(([fit, label]) => (
                    <ToggleGroupItem
                      key={fit}
                      value={fit}
                      className={
                        tabletop.background.fit === fit ? "is-active" : ""
                      }
                    >
                      {label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
              <Button
                type="button"
                variant="link"
                className="text-button danger"
                onClick={() =>
                  onPatchBackground(
                    { imageDataUrl: null, imageName: null },
                    true,
                  )
                }
              >
                Remover imagem do fundo
              </Button>
            </>
          ) : null}
        </section>

        <section className="inspector-section">
          <div className="field">
            <span>Cor base</span>
            <div className="background-presets">
              {BACKGROUND_PRESETS.map((preset) => (
                <Button
                  key={preset.color}
                  type="button"
                  variant="ghost"
                  size="icon"
                  style={{ backgroundColor: preset.color }}
                  className={
                    tabletop.background.color === preset.color
                      ? "is-selected"
                      : ""
                  }
                  aria-label={preset.name}
                  title={preset.name}
                  onClick={() =>
                    onPatchBackground({ color: preset.color }, true)
                  }
                >
                  {tabletop.background.color === preset.color ? (
                    <CheckIcon size={14} />
                  ) : null}
                </Button>
              ))}
              <Label
                className="custom-background-color"
                title="Cor personalizada"
              >
                <input
                  type="color"
                  value={tabletop.background.color}
                  aria-label="Cor de fundo personalizada"
                  onChange={(event) =>
                    onPatchBackground({ color: event.target.value }, false)
                  }
                />
                <PlusIcon size={15} />
              </Label>
            </div>
          </div>
        </section>

        <section className="inspector-section">
          <div className="section-heading">
            <div>
              <strong>Grade</strong>
              <p>Referência visual e encaixe opcional dos objetos.</p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={`mini-toggle${tabletop.grid.visible ? " is-on" : ""}`}
              aria-label={
                tabletop.grid.visible ? "Ocultar grade" : "Mostrar grade"
              }
              aria-pressed={tabletop.grid.visible}
              onClick={() =>
                onPatchGrid({ visible: !tabletop.grid.visible }, true)
              }
            >
              <GridIcon size={17} />
            </Button>
          </div>
          <Label className="range-field">
            <span>
              <b>Tamanho</b>
              <output>{tabletop.grid.size} px</output>
            </span>
            <Slider
              min={20}
              max={120}
              step={5}
              value={tabletop.grid.size}
              onValueChange={(value) =>
                onPatchGrid(
                  { size: typeof value === "number" ? value : value[0] },
                  false,
                )
              }
            />
          </Label>
          <Label className="field metric-scale-field">
            <span>Metros por célula</span>
            <div className="input-with-suffix">
              <Input
                type="number"
                min="0.1"
                max="100"
                step="0.1"
                value={tabletop.grid.metersPerCell}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  if (Number.isFinite(value) && value > 0) {
                    onPatchGrid(
                      { metersPerCell: clamp(value, 0.1, 100) },
                      false,
                    );
                  }
                }}
              />
              <span>m</span>
            </div>
            <small className="field-hint">
              Define a escala usada pela trena e pela medição de área.
            </small>
          </Label>
          <Label className="range-field">
            <span>
              <b>Opacidade</b>
              <output>{Math.round(tabletop.grid.opacity * 100)}%</output>
            </span>
            <Slider
              min={0.04}
              max={0.7}
              step={0.02}
              value={tabletop.grid.opacity}
              onValueChange={(value) =>
                onPatchGrid(
                  {
                    opacity: typeof value === "number" ? value : value[0],
                  },
                  false,
                )
              }
            />
          </Label>
        </section>
      </ScrollArea>
    </aside>
  );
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

export interface EditorAppProps {
  store?: TabletopStore;
  topbarNavigation?: ReactNode;
  topbarStatus?: ReactNode;
}

export function EditorApp({
  store = localTabletopStore,
  topbarNavigation,
  topbarStatus,
}: EditorAppProps = {}) {
  const initialDocument = useMemo(() => createInitialDocument(), []);
  const [tabletop, setTabletop] = useState<TabletopDocument>(initialDocument);
  const tabletopRef = useRef(tabletop);
  const pastRef = useRef<ReversibleDocumentCommand[]>([]);
  const futureRef = useRef<ReversibleDocumentCommand[]>([]);
  const [historyRevision, setHistoryRevision] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("loading");
  const [tool, setTool] = useState<Tool>("select");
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
  const [positioningEffectId, setPositioningEffectId] = useState<string | null>(
    null,
  );
  const [brushSize, setBrushSize] = useState(120);
  const [fogShape, setFogShape] = useState<FogShape>("brush");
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
  const [playerStatus, setPlayerStatus] =
    useState<LivePlayerStatusMessage | null>(null);
  const [liveMeasurement, setLiveMeasurement] =
    useState<LiveMeasurementOverlay | null>(null);
  const [liveFogPreview, setLiveFogPreview] = useState<FogStroke | null>(null);
  const [liveDrawPreview, setLiveDrawPreview] = useState<DrawStroke | null>(
    null,
  );
  const [performanceMode, setPerformanceMode] = usePerformanceMode();
  const [moreOpen, setMoreOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [dockPercent, setDockPercent] = useState(52);
  const [railWidth, setRailWidth] = useState(DEFAULT_RAIL_WIDTH);
  const [quickDiceState, setQuickDiceState] = useState<QuickDiceState>(
    EMPTY_QUICK_DICE_STATE,
  );
  const [sideBySidePanels, setSideBySidePanels] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia(SIDE_BY_SIDE_PANELS_QUERY).matches,
  );
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [canvasSize, setCanvasSize] = useState({ width: 1600, height: 1000 });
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
    const updateCanvasSize = () => {
      const el = appRef.current?.querySelector<HTMLElement>(".canvas-area");
      if (el) {
        setCanvasSize({
          width: el.clientWidth || 1600,
          height: el.clientHeight || 1000,
        });
      }
    };
    updateCanvasSize();
    window.addEventListener("resize", updateCanvasSize);
    return () => window.removeEventListener("resize", updateCanvasSize);
  }, []);

  useEffect(() => {
    const query = window.matchMedia(SIDE_BY_SIDE_PANELS_QUERY);
    const sync = () => setSideBySidePanels(query.matches);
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
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const appRef = useRef<HTMLDivElement | null>(null);
  const liveChannelRef = useRef<BroadcastChannel | null>(null);
  const playerLastSeenRef = useRef(0);
  const liveStateTimerRef = useRef<number | null>(null);
  const liveStateSentAtRef = useRef(0);
  const liveStateDeltaCoveredRef = useRef(false);
  const tokenMoveFrameRef = useRef<number | null>(null);
  const pendingTokenMovesRef = useRef<Map<string, LiveTokenMoveMessage>>(
    new Map(),
  );
  const objectMoveFrameRef = useRef<number | null>(null);
  const pendingObjectMovesRef = useRef<Map<string, LiveObjectMoveMessage>>(
    new Map(),
  );
  const viewportMoveFrameRef = useRef<number | null>(null);
  const pendingViewportMoveRef = useRef<LiveViewportMessage | null>(null);
  const playerPointerRef = useRef<Point | null>(null);
  const pointerSubscribersRef = useRef(
    new Set<(point: Point | null) => void>(),
  );
  const overlayFrameRef = useRef<number | null>(null);
  const liveOverlayRef = useRef<
    Pick<LiveOverlayMessage, "measurement" | "fogStroke" | "drawStroke">
  >({ measurement: null, fogStroke: null, drawStroke: null });
  const pendingSaveRef = useRef<{
    document: TabletopDocument;
    changes: TabletopChangeSet;
  } | null>(null);
  const pendingChangeSetRef = useRef<TabletopChangeSet | null>(null);
  const saveRunningRef = useRef(false);
  const saveRetryTimerRef = useRef<number | null>(null);
  const saveRetryAttemptRef = useRef(0);
  const editorActiveRef = useRef(true);

  const liveSequenceRef = useRef(0);

  const hasLiveConsumer = useCallback(
    () => liveChannelRef.current !== null && playerLastSeenRef.current > 0,
    [],
  );

  const interactionDepthRef = useRef(0);
  const deferredSaveRef = useRef(false);
  const deferredLiveStateRef = useRef(false);
  const durabilityWatchdogRef = useRef<number | null>(null);
  const idleCallbackRef = useRef<number | null>(null);

  useEffect(() => {
    rememberRecoveryDocument(tabletop);
  }, [tabletop]);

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
    editorActiveRef.current = true;
    const channel = createLiveSyncChannel();
    liveChannelRef.current = channel;

    if (channel) {
      channel.onmessage = (event: MessageEvent<LiveSyncMessage>) => {
        const incoming = event.data;
        if (incoming?.type === "player-status") {
          if (incoming.connected) {
            playerLastSeenRef.current = Date.now();
            setPlayerStatus(incoming);
          } else {
            playerLastSeenRef.current = 0;
            setPlayerStatus(null);
            playerPointerRef.current = null;
            pointerSubscribersRef.current.forEach((listener) => listener(null));
          }
          return;
        }

        if (incoming?.type === "player-pointer") {
          playerPointerRef.current = incoming.point;
          pointerSubscribersRef.current.forEach((listener) =>
            listener(incoming.point),
          );
          return;
        }

        if (incoming?.type !== "ready") {
          return;
        }

        const message: LiveStateMessage = {
          type: "state",
          document: projectSceneForPlayers(tabletopRef.current),
        };
        channel.postMessage(message);
        channel.postMessage({
          type: "overlay",
          ...liveOverlayRef.current,
        } satisfies LiveOverlayMessage);
      };
    }

    const presenceTimer = window.setInterval(() => {
      if (
        playerLastSeenRef.current > 0 &&
        Date.now() - playerLastSeenRef.current > 15_000
      ) {
        playerLastSeenRef.current = 0;
        setPlayerStatus(null);
      }
    }, 3_000);

    return () => {
      window.clearInterval(presenceTimer);
      if (tokenMoveFrameRef.current !== null) {
        window.cancelAnimationFrame(tokenMoveFrameRef.current);
        tokenMoveFrameRef.current = null;
      }
      if (objectMoveFrameRef.current !== null) {
        window.cancelAnimationFrame(objectMoveFrameRef.current);
        objectMoveFrameRef.current = null;
      }
      if (viewportMoveFrameRef.current !== null) {
        window.cancelAnimationFrame(viewportMoveFrameRef.current);
        viewportMoveFrameRef.current = null;
      }
      if (overlayFrameRef.current !== null) {
        window.cancelAnimationFrame(overlayFrameRef.current);
        overlayFrameRef.current = null;
      }
      if (liveStateTimerRef.current !== null) {
        window.clearTimeout(liveStateTimerRef.current);
        liveStateTimerRef.current = null;
      }
      pendingTokenMovesRef.current.clear();
      pendingObjectMovesRef.current.clear();
      pendingViewportMoveRef.current = null;
      pendingSaveRef.current = null;
      editorActiveRef.current = false;
      if (channel) {
        channel.onmessage = null;
        channel.close();
      }
      liveChannelRef.current = null;
    };
  }, []);

  const queueLiveState = useCallback(() => {
    if (
      liveStateTimerRef.current !== null ||
      !liveChannelRef.current ||
      playerLastSeenRef.current <= 0
    ) {
      return;
    }

    liveStateTimerRef.current = window.setTimeout(() => {
      liveStateTimerRef.current = null;
      const channel = liveChannelRef.current;
      if (!channel || playerLastSeenRef.current <= 0) {
        return;
      }

      if (interactionDepthRef.current > 0) {
        deferredLiveStateRef.current = true;
        return;
      }

      channel.postMessage({
        type: "state",
        document: projectSceneForPlayers(tabletopRef.current),
      } satisfies LiveStateMessage);
      liveStateSentAtRef.current = Date.now();
    }, LIVE_STATE_SYNC_DELAY);
  }, []);

  const queueLiveStateForCommit = useCallback(() => {
    const covered = liveStateDeltaCoveredRef.current;
    liveStateDeltaCoveredRef.current = false;
    if (
      covered &&
      Date.now() - liveStateSentAtRef.current < LIVE_STATE_CHECKPOINT_INTERVAL
    ) {
      return;
    }
    queueLiveState();
  }, [queueLiveState]);

  const queueLiveOverlay = useCallback(
    (
      patch: Partial<
        Pick<LiveOverlayMessage, "measurement" | "fogStroke" | "drawStroke">
      >,
    ) => {
      liveOverlayRef.current = { ...liveOverlayRef.current, ...patch };
      if (overlayFrameRef.current !== null) {
        return;
      }

      overlayFrameRef.current = window.requestAnimationFrame(() => {
        overlayFrameRef.current = null;
        const channel = liveChannelRef.current;
        if (channel) {
          channel.postMessage({
            type: "overlay",
            ...liveOverlayRef.current,
          } satisfies LiveOverlayMessage);
        }
      });
    },
    [],
  );

  const updateLiveMeasurement = useCallback(
    (measurement: LiveMeasurementOverlay | null) => {
      setLiveMeasurement(measurement);
      queueLiveOverlay({ measurement });
    },
    [queueLiveOverlay],
  );

  const updateLiveFogPreview = useCallback(
    (fogStroke: FogStroke | null) => {
      setLiveFogPreview(fogStroke);
      queueLiveOverlay({ fogStroke });
    },
    [queueLiveOverlay],
  );

  const updateLiveDrawPreview = useCallback(
    (drawStroke: DrawStroke | null) => {
      setLiveDrawPreview(drawStroke);
      queueLiveOverlay({ drawStroke });
    },
    [queueLiveOverlay],
  );

  const subscribePlayerPointer = useCallback(
    (listener: (point: Point | null) => void) => {
      pointerSubscribersRef.current.add(listener);
      listener(playerPointerRef.current);
      return () => pointerSubscribersRef.current.delete(listener);
    },
    [],
  );

  useEffect(() => {
    if (syncViewport && liveChannelRef.current) {
      liveChannelRef.current.postMessage({
        type: "viewport",
        x: viewport.x,
        y: viewport.y,
        scale: viewport.scale,
      });
    }
  }, [syncViewport, liveChannelRef, viewport]);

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
          pendingChangeSetRef.current = emptyTabletopChangeSet();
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

  const queuePendingSave = useCallback(
    (document: TabletopDocument, changes: TabletopChangeSet) => {
      const queued = pendingSaveRef.current;
      pendingSaveRef.current = {
        document,
        changes: mergeTabletopChangeSets(queued?.changes ?? null, changes),
      };
    },
    [],
  );

  const flushPendingSave = useCallback(async () => {
    if (saveRunningRef.current) {
      return;
    }

    saveRunningRef.current = true;
    try {
      while (pendingSaveRef.current !== null) {
        const pending = pendingSaveRef.current;
        pendingSaveRef.current = null;
        try {
          await store.save(pending.document, pending.changes);
        } catch (error) {
          pendingChangeSetRef.current = mergeTabletopChangeSets(
            pending.changes,
            pendingChangeSetRef.current ?? pending.changes,
          );
          throw error;
        }
      }

      if (editorActiveRef.current) {
        setSaveStatus(
          pendingChangeSetRef.current === null ? "saved" : "saving",
        );
      }
      saveRetryAttemptRef.current = 0;
      if (saveRetryTimerRef.current !== null) {
        window.clearTimeout(saveRetryTimerRef.current);
        saveRetryTimerRef.current = null;
      }
    } catch {
      const queuedSave = pendingSaveRef.current;
      pendingSaveRef.current = null;
      let changes = pendingChangeSetRef.current;
      if (queuedSave !== null) {
        changes = mergeTabletopChangeSets(changes, queuedSave.changes);
      }
      pendingChangeSetRef.current = changes;
      if (editorActiveRef.current) {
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
            const changes = pendingChangeSetRef.current;
            if (!changes) return;
            if (interactionDepthRef.current > 0) {
              deferredSaveRef.current = true;
              return;
            }
            pendingChangeSetRef.current = null;
            queuePendingSave(tabletopRef.current, changes);
            setSaveStatus("saving");
            void flushPendingSave();
          }, delay);
        }
      }
    } finally {
      saveRunningRef.current = false;
    }
  }, [queuePendingSave, showToast, store]);

  const runDurableSave = useCallback(() => {
    deferredSaveRef.current = false;
    if (idleCallbackRef.current !== null) {
      return;
    }

    const start = () => {
      idleCallbackRef.current = null;
      const changes = pendingChangeSetRef.current;
      if (!changes) return;
      pendingChangeSetRef.current = null;
      queuePendingSave(tabletopRef.current, changes);
      void flushPendingSave();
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
  }, [flushPendingSave, queuePendingSave]);

  const scheduleDurableSave = useCallback(() => {
    if (interactionDepthRef.current > 0) {
      deferredSaveRef.current = true;
      if (durabilityWatchdogRef.current === null) {
        durabilityWatchdogRef.current = window.setTimeout(() => {
          durabilityWatchdogRef.current = null;
          if (deferredSaveRef.current) {
            runDurableSave();
          }
        }, 4_000);
      }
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

    if (durabilityWatchdogRef.current !== null) {
      window.clearTimeout(durabilityWatchdogRef.current);
      durabilityWatchdogRef.current = null;
    }

    if (deferredLiveStateRef.current) {
      deferredLiveStateRef.current = false;
      const channel = liveChannelRef.current;
      if (channel && playerLastSeenRef.current > 0) {
        channel.postMessage({
          type: "state",
          document: projectSceneForPlayers(tabletopRef.current),
        } satisfies LiveStateMessage);
      }
    }

    if (deferredSaveRef.current) {
      runDurableSave();
    }
  }, [runDurableSave]);

  useEffect(() => {
    if (!hydrated || pendingChangeSetRef.current === null) {
      return;
    }

    setSaveStatus("saving");
    const timer = window.setTimeout(scheduleDurableSave, 450);

    return () => window.clearTimeout(timer);
  }, [hydrated, scheduleDurableSave, tabletop]);

  useEffect(
    () => () => {
      if (durabilityWatchdogRef.current !== null) {
        window.clearTimeout(durabilityWatchdogRef.current);
      }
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
      store.flushSync?.(tabletopRef.current);

      const changes = pendingChangeSetRef.current;
      if (changes) {
        pendingChangeSetRef.current = null;
        queuePendingSave(tabletopRef.current, changes);
        void flushPendingSave();
      }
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
    };
  }, [flushPendingSave, hydrated, queuePendingSave, store]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }
    queueLiveStateForCommit();
  }, [hydrated, queueLiveStateForCommit, tabletop]);

  const commitCommand = useCallback(
    (command: ReversibleDocumentCommand, recordHistory = true) => {
      const current = tabletopRef.current;
      const candidate = applyDocumentCommand(current, command, "forward");
      if (candidate === current) return;

      const next = { ...candidate, updatedAt: new Date().toISOString() };
      if (recordHistory) {
        pastRef.current = trimDocumentCommandHistory(
          [...pastRef.current, command],
          MAX_HISTORY,
          MAX_HISTORY_STRUCTURAL_COST,
        );
        futureRef.current = [];
      }

      liveStateDeltaCoveredRef.current = isPositionOnlyCommand(command);
      pendingChangeSetRef.current = mergeTabletopChangeSets(
        pendingChangeSetRef.current,
        changeSetForCommand(current, next, command),
      );
      tabletopRef.current = next;
      setTabletop(next);
      setHistoryRevision((value) => value + 1);
    },
    [],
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

      if (recordHistory) {
        const command = createStructuralCommand(current, next);
        if (command) {
          pastRef.current = trimDocumentCommandHistory(
            [...pastRef.current, command],
            MAX_HISTORY,
            MAX_HISTORY_STRUCTURAL_COST,
          );
          futureRef.current = [];
        }
      }

      liveStateDeltaCoveredRef.current = false;
      pendingChangeSetRef.current = mergeTabletopChangeSets(
        pendingChangeSetRef.current,
        diffTabletopChangeSet(current, next),
      );
      tabletopRef.current = next;
      setTabletop(next);
      setHistoryRevision((value) => value + 1);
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
    pendingChangeSetRef.current = mergeTabletopChangeSets(
      pendingChangeSetRef.current,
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
    pendingChangeSetRef.current = mergeTabletopChangeSets(
      pendingChangeSetRef.current,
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
        name: `Token ${index + 1}`,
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
      if (!hasLiveConsumer()) {
        return;
      }

      liveSequenceRef.current += 1;
      const message: LiveTokenMoveMessage = {
        type: "token-move",
        tokenId,
        x: position.x,
        y: position.y,
        sceneId: tabletopRef.current.activeSceneId,
        sequence: liveSequenceRef.current,
        final,
      };

      if (final) {
        if (tokenMoveFrameRef.current !== null) {
          window.cancelAnimationFrame(tokenMoveFrameRef.current);
          tokenMoveFrameRef.current = null;
          pendingTokenMovesRef.current.clear();
        }
        liveChannelRef.current?.postMessage(message);
        return;
      }

      pendingTokenMovesRef.current.set(tokenId, message);

      if (tokenMoveFrameRef.current !== null) {
        return;
      }

      tokenMoveFrameRef.current = window.requestAnimationFrame(() => {
        tokenMoveFrameRef.current = null;
        const channel = liveChannelRef.current;
        const pending = pendingTokenMovesRef.current;
        if (channel) {
          for (const pendingMessage of pending.values()) {
            channel.postMessage(pendingMessage);
          }
        }
        pending.clear();
      });
    },
    [hasLiveConsumer],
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
      if (!hasLiveConsumer()) {
        return;
      }

      liveSequenceRef.current += 1;
      const message: LiveObjectMoveMessage = {
        type: "object-move",
        objectId,
        x: position.x,
        y: position.y,
        sceneId: tabletopRef.current.activeSceneId,
        sequence: liveSequenceRef.current,
        final,
      };

      if (final) {
        if (objectMoveFrameRef.current !== null) {
          window.cancelAnimationFrame(objectMoveFrameRef.current);
          objectMoveFrameRef.current = null;
          pendingObjectMovesRef.current.clear();
        }
        liveChannelRef.current?.postMessage(message);
        return;
      }

      pendingObjectMovesRef.current.set(objectId, message);

      if (objectMoveFrameRef.current !== null) {
        return;
      }

      objectMoveFrameRef.current = window.requestAnimationFrame(() => {
        objectMoveFrameRef.current = null;
        const channel = liveChannelRef.current;
        const pending = pendingObjectMovesRef.current;
        if (channel) {
          for (const pendingMessage of pending.values()) {
            channel.postMessage(pendingMessage);
          }
        }
        pending.clear();
      });
    },
    [hasLiveConsumer],
  );

  const previewViewportMove = useCallback(
    (nextViewport: Viewport) => {
      if (!syncViewport) {
        return;
      }

      pendingViewportMoveRef.current = {
        type: "viewport",
        x: nextViewport.x,
        y: nextViewport.y,
        scale: nextViewport.scale,
      };

      if (viewportMoveFrameRef.current !== null) {
        return;
      }

      viewportMoveFrameRef.current = window.requestAnimationFrame(() => {
        viewportMoveFrameRef.current = null;
        const message = pendingViewportMoveRef.current;
        pendingViewportMoveRef.current = null;
        if (message && liveChannelRef.current) {
          liveChannelRef.current.postMessage(message);
        }
      });
    },
    [syncViewport],
  );

  const selectedToken =
    tabletop.tokens.find((token) => token.id === selectedTokenId) ?? null;
  const selectedObject =
    tabletop.objects.find((object) => object.id === selectedObjectId) ?? null;
  const selectedObjectDefinition = selectedObject
    ? (tabletop.objectLibrary.find(
        (item) => item.id === selectedObject.libraryId,
      ) ?? null)
    : null;
  const railIsSplit = Boolean((selectedObject || selectedToken) && panel);
  const railSplitsIntoColumns = railIsSplit && sideBySidePanels;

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
      name: `${selected.name} cópia`,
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
    notify("Token removido.", {
      action: { label: "Desfazer", onClick: undo },
      duration: 5_000,
    });
  }, [applyChange, selectedTokenId, undo]);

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
      name: `${selected.name} cópia`,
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
    notify("Objeto removido.", {
      action: { label: "Desfazer", onClick: undo },
      duration: 5_000,
    });
  }, [applyChange, selectedObjectId, undo]);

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

  const addScene = useCallback(() => {
    const scene = createBlankScene(
      `Cena ${tabletopRef.current.scenes.length + 1}`,
    );

    applyChange((document) => {
      const synced = syncActiveScene(document);
      return projectScene(
        { ...synced, scenes: [...synced.scenes, scene] },
        scene.id,
      );
    });
    setSelectedTokenId(null);
    setSelectedObjectId(null);
    setPanel(null);
    setTool("select");
    setFitRequest((value) => value + 1);
    showToast(`${scene.name} criada.`, "success");
  }, [applyChange, showToast]);

  const duplicateActiveScene = useCallback(() => {
    const current = syncActiveScene(tabletopRef.current);
    const source = current.scenes.find(
      (scene) => scene.id === current.activeSceneId,
    );
    if (!source) {
      return;
    }

    const duplicate = duplicateSceneSnapshot(source, `${source.name} cópia`);
    applyChange((document) => {
      const synced = syncActiveScene(document);
      return projectScene(
        { ...synced, scenes: [...synced.scenes, duplicate] },
        duplicate.id,
      );
    });
    setSelectedTokenId(null);
    setSelectedObjectId(null);
    setPanel(null);
    setTool("select");
    setFitRequest((value) => value + 1);
    showToast("Cena duplicada.", "success");
  }, [applyChange, showToast]);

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

  const placeLibraryToken = useCallback(
    (itemId: string) => {
      const current = tabletopRef.current;
      const item = current.tokenLibrary.find((entry) => entry.id === itemId);
      if (!item) {
        return;
      }

      const id = createId("token");
      const token: TokenEntity = {
        id,
        libraryId: item.id,
        name: item.name || "Token",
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

  const saveSelectedTokenToLibrary = useCallback(() => {
    const token = tabletopRef.current.tokens.find(
      (item) => item.id === selectedTokenId,
    );
    if (!token) {
      return;
    }

    const existing = token.libraryId
      ? tabletopRef.current.tokenLibrary.find(
          (item) => item.id === token.libraryId,
        )
      : null;
    const item = libraryItemFromToken(token, existing?.id);

    applyChange((document) => ({
      ...document,
      tokenLibrary: existing
        ? document.tokenLibrary.map((entry) =>
            entry.id === existing.id ? item : entry,
          )
        : [...document.tokenLibrary, item],
      tokens: document.tokens.map((entry) =>
        entry.id === token.id ? { ...entry, libraryId: item.id } : entry,
      ),
    }));
    setSelectedLibraryId(item.id);
    showToast(
      existing
        ? "Token salvo na biblioteca."
        : "Token adicionado à biblioteca.",
      "success",
    );
  }, [applyChange, selectedTokenId, showToast]);

  const stashSelectedToken = useCallback(() => {
    const token = tabletopRef.current.tokens.find(
      (item) => item.id === selectedTokenId,
    );
    if (!token) {
      return;
    }

    const existing = token.libraryId
      ? tabletopRef.current.tokenLibrary.find(
          (item) => item.id === token.libraryId,
        )
      : null;
    const item = libraryItemFromToken(token, existing?.id);

    applyChange((document) => ({
      ...document,
      tokenLibrary: existing
        ? document.tokenLibrary.map((entry) =>
            entry.id === existing.id ? item : entry,
          )
        : [...document.tokenLibrary, item],
      tokens: document.tokens.filter((entry) => entry.id !== token.id),
    }));
    setSelectedTokenId(null);
    setSelectedLibraryId(item.id);
    setPanel("library");
    showToast("Token guardado e retirado da cena.", "success");
  }, [applyChange, selectedTokenId, showToast]);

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

  const placeObjectLibraryItem = useCallback(
    (itemId: string) => {
      const current = tabletopRef.current;
      const item = current.objectLibrary.find((entry) => entry.id === itemId);
      if (!item) {
        return;
      }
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
      const command = createAppendFogStrokeCommand(
        current,
        current.activeSceneId,
        stroke,
      );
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

  const addEffect = useCallback(
    (type: SceneEffectType) => {
      const defaults = EFFECT_DEFAULTS[type];
      const effect: SceneEffect = {
        ...defaults,
        id: createId("effect"),
        position: defaults.position ? { ...defaults.position } : null,
      };

      applyChange((document) => {
        if (document.effects.length >= MAX_EFFECTS_PER_SCENE) {
          return document;
        }
        return { ...document, effects: [...document.effects, effect] };
      });
    },
    [applyChange],
  );

  const patchEffect = useCallback(
    (effectId: string, patch: Partial<SceneEffect>, recordHistory = true) => {
      applyChange(
        (document) => ({
          ...document,
          effects: document.effects.map((effect) =>
            effect.id === effectId ? { ...effect, ...patch } : effect,
          ),
        }),
        recordHistory,
      );
    },
    [applyChange],
  );

  const removeEffect = useCallback(
    (effectId: string) => {
      applyChange((document) => ({
        ...document,
        effects: document.effects.filter((effect) => effect.id !== effectId),
      }));
      setPositioningEffectId((current) =>
        current === effectId ? null : current,
      );
    },
    [applyChange],
  );

  const toggleEffectPositioning = useCallback((effectId: string) => {
    setPositioningEffectId((current) =>
      current === effectId ? null : effectId,
    );
    setSelectedTokenId(null);
    setSelectedObjectId(null);
    setTool("select");
  }, []);

  const placeEffect = useCallback(
    (point: Point) => {
      const effectId = positioningEffectId;
      if (!effectId) {
        return;
      }
      patchEffect(effectId, { position: point }, true);
      setPositioningEffectId(null);
    },
    [patchEffect, positioningEffectId],
  );

  useEffect(() => {
    if (panel !== "effects") {
      setPositioningEffectId(null);
    }
  }, [panel]);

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
        const dataUrl = await readImageFile(file);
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
    [patchToken, selectedTokenId, showToast],
  );

  const handleVariantImageFile = useCallback(
    async (file: File) => {
      if (!selectedTokenId) {
        return;
      }

      try {
        const dataUrl = await readImageFile(file);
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
    [patchToken, selectedTokenId, showToast],
  );

  const handleLibraryImageFile = useCallback(
    async (file: File) => {
      const itemId = libraryImageTargetRef.current;
      if (!itemId) {
        return;
      }

      try {
        const dataUrl = await readImageFile(file);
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
        const dataUrl = await readImageFile(file);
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
        const dataUrl = await readImageFile(file);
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
        const dataUrl = await readImageFile(file);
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
    window.setTimeout(() => {
      const channel = liveChannelRef.current;
      if (!channel) {
        return;
      }
      const message: LiveStateMessage = {
        type: "state",
        document: projectSceneForPlayers(tabletopRef.current),
      };
      channel.postMessage(message);
      channel.postMessage({
        type: "overlay",
        ...liveOverlayRef.current,
      } satisfies LiveOverlayMessage);
    }, 250);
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
        setTool("select");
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
      };
      if (shortcut === "g") {
        event.preventDefault();
        patchGrid({ visible: !tabletopRef.current.grid.visible }, true);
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
    deleteSelectedObject,
    deleteSelectedToken,
    deleteSelection,
    duplicateSelectedObject,
    duplicateSelectedToken,
    exportTabletop,
    multiObjectIds,
    multiTokenIds,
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

  const effectiveTool: Tool = spacePanning ? "pan" : tool;
  const canUndo = pastRef.current.length > 0;
  const canRedo = futureRef.current.length > 0;
  void historyRevision;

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
                  <CheckIcon size={16} />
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
            className="h-8 gap-2 bg-surface-sunken/60 hover:bg-surface-elevated text-xs border-border/40 text-muted-foreground hover:text-foreground hidden sm:flex"
            onClick={() => setCommandPaletteOpen(true)}
          >
            <CommandIcon size={14} />
            <span>Buscar comandos...</span>
            <kbd className="text-[10px] bg-surface-elevated border border-border/40 px-1 py-0.5 rounded text-muted-foreground font-mono">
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
              <UndoIcon size={18} />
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
              <RedoIcon size={18} />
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
            <SparklesIcon size={16} />
          </Button>
          <Button
            type="button"
            variant="ghost"
            className={`top-action${syncViewport ? " is-active" : ""}`}
            aria-pressed={syncViewport}
            onClick={() => setSyncViewport(!syncViewport)}
          >
            <FocusIcon size={17} />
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
              <MoreIcon size={20} />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="more-menu" align="end">
              <DropdownMenuItem
                onClick={() => {
                  setMoreOpen(false);
                  setShortcutsOpen(true);
                }}
              >
                <GridIcon size={16} />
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
                  <DownloadIcon size={17} />
                  <span>
                    <b>Exportar mesa</b>
                    <small>Baixar arquivo JSON</small>
                  </span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => importInputRef.current?.click()}
                >
                  <FolderOpenIcon size={17} />
                  <span>
                    <b>Importar mesa</b>
                    <small>Abrir arquivo JSON</small>
                  </span>
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={resetTabletop}>
                <TrashIcon size={17} />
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
          gridVisible={tabletop.grid.visible}
          onSelectTool={selectTool}
          onTogglePanel={(p) => {
            setPanel((current) => (current === p ? null : p));
            if (p !== null) {
              setTool("select");
              if (p === "library") {
                setSelectedLibraryId(
                  (current) =>
                    current ?? tabletop.tokenLibrary[0]?.id ?? null,
                );
              } else if (p === "object-library") {
                setSelectedObjectLibraryId(
                  (current) =>
                    current ?? tabletop.objectLibrary[0]?.id ?? null,
                );
              }
            }
          }}
          onTogglePlayerMonitor={() => setPlayerMonitorOpen((open) => !open)}
          onOpenPlayerView={openPlayerView}
          onToggleGrid={() =>
            patchGrid({ visible: !tabletop.grid.visible }, true)
          }
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          onOpenOnboarding={() => setOnboardingOpen(true)}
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
          />

          <TabletopStage
            document={tabletop}
            effects={tabletop.effects}
            animationFps={performanceMode ? 24 : 60}
            performanceMode={performanceMode}
            tool={effectiveTool}
            brushSize={brushSize}
            fogShape={fogShape}
            drawColor={drawColor}
            drawSize={drawSize}
            drawPreviewOverlay={liveDrawPreview}
            selectedTokenId={selectedTokenId}
            selectedObjectId={selectedObjectId}
            presentation={false}
            viewport={viewport}
            fitRequest={fitRequest}
            effectPlacementId={positioningEffectId}
            onViewportChange={setViewport}
            onPreviewViewport={previewViewportMove}
            multiTokenIds={multiTokenIds}
            multiObjectIds={multiObjectIds}
            onMarqueeSelect={selectMarquee}
            onMoveSelection={moveSelection}
            onSelectToken={(tokenId) => {
              setSelectedTokenId(tokenId);
              if (tokenId) {
                setSelectedObjectId(null);
                if (!multiTokenIds.includes(tokenId)) {
                  clearMultiSelection();
                }
              }
            }}
            onSelectObject={(objectId) => {
              setSelectedObjectId(objectId);
              if (objectId) {
                setSelectedTokenId(null);
                if (!multiObjectIds.includes(objectId)) {
                  clearMultiSelection();
                }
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
            onPlaceEffect={placeEffect}
            onInteractionStart={handleInteractionStart}
            onInteractionEnd={handleInteractionEnd}
            onAddFogStroke={appendFogStroke}
            onAddDrawStroke={appendDrawStroke}
            onMeasurementChange={updateLiveMeasurement}
            onFogPreviewChange={updateLiveFogPreview}
            onDrawPreviewChange={updateLiveDrawPreview}
          />

          <div className="zoom-controls" aria-label="Controles de zoom">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Diminuir zoom"
              onClick={() => zoomAroundCenter(1 / 1.18)}
            >
              <MinusIcon size={16} />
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
              <PlusIcon size={16} />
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
              <FocusIcon size={16} />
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
                  <EyeOffIcon size={16} />
                ) : (
                  <EraserIcon size={16} />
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
                    ["brush", "Pincel", <BrushIcon key="brush" size={16} />],
                    [
                      "rectangle",
                      "Retângulo",
                      <RectangleIcon key="rectangle" size={16} />,
                    ],
                    [
                      "ellipse",
                      "Círculo",
                      <EllipseIcon key="ellipse" size={16} />,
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
                onClick={() => replaceFog({ baseHidden: true, strokes: [] })}
              >
                <EyeClosedIcon size={16} />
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
                      replaceFog({ baseHidden: false, strokes: [] });
                      showToast("Névoa limpa.", "success");
                    },
                  });
                }}
              >
                <EyeIcon size={16} />
                Limpar
              </Button>
            </div>
          ) : null}

          {tool === "draw" ? (
            <div className="brush-control">
              <span className="brush-mode draw">
                <PenIcon size={16} />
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
                    {drawColor === color ? <CheckIcon size={13} /> : null}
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
                  <PlusIcon size={14} />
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
                <TrashIcon size={16} />
                Limpar
              </Button>
            </div>
          ) : null}

          {tool === "measure" || tool === "measure-area" ? (
            <div className="brush-control measurement-control">
              <span className="brush-mode">
                {tool === "measure" ? (
                  <MeasureIcon size={16} />
                ) : (
                  <MeasureAreaIcon size={16} />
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
          <div
            className={`editor-right-rail${railIsSplit ? " is-split" : ""}${
              railSplitsIntoColumns ? " is-split-columns" : ""
            }`}
            style={{ "--dock-size": `${dockPercent}%` } as CSSProperties}
          >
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
                  setRailWidth((value) =>
                    Math.min(MAX_RAIL_WIDTH, value + 20),
                  );
                }
                if (event.key === "ArrowRight") {
                  event.preventDefault();
                  setRailWidth((value) =>
                    Math.max(MIN_RAIL_WIDTH, value - 20),
                  );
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
                const next = railSplitsIntoColumns
                  ? (shell.right - event.clientX - 10) / 2
                  : shell.right - event.clientX;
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

            {selectedObject ? (
              <div className="editor-inspector-zone">
                <ObjectInspector
                  tabletop={tabletop}
                  object={selectedObject}
                  definition={selectedObjectDefinition}
                  onClose={() => setSelectedObjectId(null)}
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
            ) : selectedToken ? (
              <div className="editor-inspector-zone">
                <TokenInspector
                  tabletop={tabletop}
                  selectedToken={selectedToken}
                  onClose={() => setSelectedTokenId(null)}
                  onPatchToken={patchToken}
                  onDuplicateToken={duplicateSelectedToken}
                  onMoveTokenBackward={() => moveSelectedToken("backward")}
                  onMoveTokenForward={() => moveSelectedToken("forward")}
                  onDeleteToken={deleteSelectedToken}
                  onSaveToken={saveSelectedTokenToLibrary}
                  onStashToken={stashSelectedToken}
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
                />
              </div>
            ) : null}

            {railIsSplit ? (
              <div
                className="editor-dock-resizer"
                role="separator"
                aria-label="Redimensionar dock"
                aria-orientation={
                  railSplitsIntoColumns ? "vertical" : "horizontal"
                }
                aria-valuemin={25}
                aria-valuemax={75}
                aria-valuenow={dockPercent}
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "ArrowUp" || event.key === "ArrowLeft")
                    setDockPercent((value) => Math.min(75, value + 5));
                  if (event.key === "ArrowDown" || event.key === "ArrowRight")
                    setDockPercent((value) => Math.max(25, value - 5));
                }}
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerMove={(event) => {
                  if (!event.currentTarget.hasPointerCapture(event.pointerId))
                    return;
                  const bounds =
                    event.currentTarget.parentElement?.getBoundingClientRect();
                  if (!bounds) return;
                  const next = railSplitsIntoColumns
                    ? ((bounds.right - event.clientX) / bounds.width) * 100
                    : ((bounds.bottom - event.clientY) / bounds.height) * 100;
                  setDockPercent(clamp(Math.round(next), 25, 75));
                }}
                onPointerUp={(event) =>
                  event.currentTarget.releasePointerCapture(event.pointerId)
                }
              >
                <span />
              </div>
            ) : null}

            {panel ? (
              <div className="editor-dock-zone">
                {panel === "effects" ? (
                  <EffectsPanel
                    effects={tabletop.effects}
                    positioningEffectId={positioningEffectId}
                    onAdd={addEffect}
                    onPatch={patchEffect}
                    onRemove={removeEffect}
                    onPosition={toggleEffectPositioning}
                    onClose={() => setPanel(null)}
                  />
                ) : panel === "library" ? (
                  <TokenLibraryPanel
                    items={tabletop.tokenLibrary}
                    selectedId={selectedLibraryId}
                    onSelect={setSelectedLibraryId}
                    onClose={() => setPanel(null)}
                    onCreate={createLibraryToken}
                    onPatch={patchLibraryToken}
                    onPlace={placeLibraryToken}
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
                    items={tabletop.objectLibrary}
                    selectedId={selectedObjectLibraryId}
                    onSelect={setSelectedObjectLibraryId}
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
                  />
                ) : panel === "dice" ? (
                  <QuickDice
                    state={quickDiceState}
                    onStateChange={setQuickDiceState}
                    onRollComplete={(result) => {
                      setEditorStatus({
                        message: `Rolagem ${result.count}${result.die.toUpperCase()}: ${result.total}`,
                        revision: Date.now(),
                      });
                      showToast(
                        `Rolagem: ${result.total}${result.isCrit ? " 🎯 (Crítico!)" : result.isFail ? " 💀 (Falha!)" : ""}`,
                        result.isCrit
                          ? "success"
                          : result.isFail
                            ? "error"
                            : "neutral",
                      );
                    }}
                  />
                ) : panel === "initiative" ? (
                  <InitiativeTracker
                    tokens={tabletop.tokens}
                    state={tabletop.initiative}
                    onStateChange={setInitiativeState}
                    onFocusToken={(tokenId) => {
                      setSelectedTokenId(tokenId);
                      setSelectedObjectId(null);
                    }}
                  />
                ) : panel === "notes" ? (
                  <NotesPanel
                    sceneName={
                      tabletop.scenes.find(
                        (s) => s.id === tabletop.activeSceneId,
                      )?.name || "Cena"
                    }
                    notes={
                      tabletop.scenes.find(
                        (s) => s.id === tabletop.activeSceneId,
                      )?.notes || ""
                    }
                    onChange={(notes) => {
                      applyChange((doc) => {
                        const scenes = doc.scenes.map((s) =>
                          s.id === doc.activeSceneId ? { ...s, notes } : s,
                        );
                        return { ...doc, scenes };
                      }, false);
                    }}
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
          playerStatus={playerStatus}
          measurementOverlay={liveMeasurement}
          fogPreviewOverlay={liveFogPreview}
          drawPreviewOverlay={liveDrawPreview}
          performanceMode={performanceMode}
          subscribePlayerPointer={subscribePlayerPointer}
          onClose={() => setPlayerMonitorOpen(false)}
          onOpenExternal={openPlayerView}
        />
      ) : null}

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
      />

      <OnboardingOverlay
        isOpen={onboardingOpen}
        onClose={() => setOnboardingOpen(false)}
      />
    </div>
  );
}
