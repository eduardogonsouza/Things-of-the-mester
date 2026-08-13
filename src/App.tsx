import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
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
import { Sparkles } from "lucide-react";
import {
  CheckIcon,
  BrushIcon,
  ChevronIcon,
  CloseIcon,
  CursorIcon,
  DownloadIcon,
  DuplicateIcon,
  EraserIcon,
  EyeClosedIcon,
  EyeIcon,
  EyeOffIcon,
  EllipseIcon,
  FocusIcon,
  FolderOpenIcon,
  GridIcon,
  HandIcon,
  ImageIcon,
  LibraryIcon,
  LockIcon,
  LogoMark,
  MinusIcon,
  MeasureAreaIcon,
  MeasureIcon,
  MoreIcon,
  PlusIcon,
  PresentIcon,
  RectangleIcon,
  RedoIcon,
  TokenIcon,
  TrashIcon,
  UndoIcon,
  UnlockIcon,
  UploadIcon,
} from "./components/Icons";
import { EffectsPanel } from "./components/EffectsPanel";
import { PlayerMonitor } from "./components/PlayerMonitor";
import { ObjectInspector } from "./components/ObjectInspector";
import { ObjectLibraryPanel } from "./components/ObjectLibraryPanel";
import { TokenLibraryPanel } from "./components/TokenLibraryPanel";
import { TabletopStage, type Viewport } from "./components/TabletopStage";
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
  snapValue,
  syncActiveScene,
  type Point,
  type FogStroke,
  type FogShape,
  type SceneEffect,
  type SceneEffectType,
  type ObjectEntity,
  type ObjectLibraryItem,
  type TabletopDocument,
  type TabletopScene,
  type TokenEntity,
  type TokenLibraryItem,
  type Tool,
} from "./model";
import {
  downloadJson,
  MAX_IMAGE_FILE_SIZE_MB,
  readImageFile,
  readJsonFile,
  safeFileName,
} from "./files";
import { localTabletopStore, type TabletopStore } from "./stores/tabletopStore";
import { PlayerView } from "./PlayerView";
import { usePerformanceMode } from "./usePerformanceMode";
import {
  createLiveSyncChannel,
  type LiveMeasurementOverlay,
  type LiveObjectMoveMessage,
  type LiveOverlayMessage,
  type LivePlayerStatusMessage,
  type LiveStateMessage,
  type LiveSyncMessage,
  type LiveTokenMoveMessage,
} from "./liveSync";

type SidePanel = "background" | "library" | "object-library" | "effects" | null;
type SaveStatus = "loading" | "saved" | "saving" | "error";
type ToastTone = "neutral" | "success" | "warning" | "error";

interface ToolButtonProps {
  active?: boolean;
  label: string;
  shortcut?: string;
  icon: ReactNode;
  onClick: () => void;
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

const TOKEN_COLORS = [
  "#ee6b5f",
  "#f3a94b",
  "#65c18c",
  "#54a8d8",
  "#8278e5",
  "#d56db1",
];

const BACKGROUND_PRESETS = [
  { name: "Carvão", color: "#171b24" },
  { name: "Pergaminho", color: "#6b5a3e" },
  { name: "Floresta", color: "#1f3a32" },
  { name: "Oceano", color: "#17364a" },
  { name: "Vinho", color: "#44212a" },
];

const MAX_HISTORY = 60;
const MAX_HISTORY_MEDIA_BYTES = 160 * 1024 * 1024;
const LIVE_STATE_SYNC_DELAY = 100;
const STATIC_OBJECT_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

function documentImageSources(document: TabletopDocument): Set<string> {
  const sources = new Set<string>();
  const add = (source: string | null) => {
    if (source) {
      sources.add(source);
    }
  };
  const addTokens = (
    tokens: Array<Pick<TokenEntity, "imageDataUrl" | "variants">>,
  ) => {
    for (const token of tokens) {
      add(token.imageDataUrl);
      token.variants.forEach(add);
    }
  };

  add(document.background.imageDataUrl);
  addTokens(document.tokens);
  for (const scene of document.scenes) {
    add(scene.background.imageDataUrl);
    addTokens(scene.tokens);
  }
  addTokens(document.tokenLibrary);
  document.objectLibrary.forEach((item) => add(item.imageDataUrl));
  return sources;
}

function trimHistoryForMediaBudget(
  history: TabletopDocument[],
  current: TabletopDocument,
): TabletopDocument[] {
  const retainedSources = documentImageSources(current);
  let retainedBytes = 0;
  for (const source of retainedSources) {
    retainedBytes += source.length * 2;
  }
  if (retainedBytes > MAX_HISTORY_MEDIA_BYTES) {
    return [];
  }

  const retained: TabletopDocument[] = [];
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const document = history[index];
    const sources = documentImageSources(document);
    let additionalBytes = 0;
    for (const source of sources) {
      if (!retainedSources.has(source)) {
        additionalBytes += source.length * 2;
      }
    }
    if (retainedBytes + additionalBytes > MAX_HISTORY_MEDIA_BYTES) {
      break;
    }

    for (const source of sources) {
      retainedSources.add(source);
    }
    retainedBytes += additionalBytes;
    retained.unshift(document);
  }
  return retained;
}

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
    x: clamp(
      snapValue(rawPoint.x, document.grid.size, document.grid.snap),
      0,
      document.world.width,
    ),
    y: clamp(
      snapValue(rawPoint.y, document.grid.size, document.grid.snap),
      0,
      document.world.height,
    ),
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
    effects: scene.effects.map((effect) => ({
      ...effect,
      id: createId("effect"),
      position: effect.position ? { ...effect.position } : null,
    })),
  };
}

function ToolButton({
  active = false,
  label,
  shortcut,
  icon,
  onClick,
}: ToolButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            className={`tool-button${active ? " is-active" : ""}`}
            aria-label={`${label}${shortcut ? ` (${shortcut})` : ""}`}
            aria-pressed={active}
            onClick={onClick}
          />
        }
      >
        {icon}
        <span className="mobile-tool-label">{label}</span>
      </TooltipTrigger>
      <TooltipContent side="right">
        {shortcut ? `${label} · ${shortcut}` : label}
      </TooltipContent>
    </Tooltip>
  );
}

interface ConfirmationState {
  title: string;
  description: string;
  actionLabel: string;
  action: () => void;
}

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
          <Toggle
            checked={tabletop.grid.snap}
            label="Encaixar objetos"
            description="Opcional: alinha objetos à grade. Tokens permanecem livres."
            onChange={(snap) => onPatchGrid({ snap }, true)}
          />
        </section>
      </ScrollArea>
    </aside>
  );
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
  const pastRef = useRef<TabletopDocument[]>([]);
  const futureRef = useRef<TabletopDocument[]>([]);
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
  const [viewport, setViewport] = useState<Viewport>({
    x: 0,
    y: 0,
    scale: 1,
  });
  const [syncViewport, setSyncViewport] = useState(false);
  const [fitRequest, setFitRequest] = useState(0);
  const [presentation, setPresentation] = useState(false);
  const [menusCollapsed, setMenusCollapsed] = useState(false);
  const [playerMonitorOpen, setPlayerMonitorOpen] = useState(false);
  const [playerStatus, setPlayerStatus] =
    useState<LivePlayerStatusMessage | null>(null);
  const [liveMeasurement, setLiveMeasurement] =
    useState<LiveMeasurementOverlay | null>(null);
  const [liveFogPreview, setLiveFogPreview] = useState<FogStroke | null>(null);
  const [performanceMode, setPerformanceMode] = usePerformanceMode();
  const [moreOpen, setMoreOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<ConfirmationState | null>(
    null,
  );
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
  const tokenMoveFrameRef = useRef<number | null>(null);
  const pendingTokenMoveRef = useRef<LiveTokenMoveMessage | null>(null);
  const objectMoveFrameRef = useRef<number | null>(null);
  const pendingObjectMoveRef = useRef<LiveObjectMoveMessage | null>(null);
  const playerPointerRef = useRef<Point | null>(null);
  const pointerSubscribersRef = useRef(
    new Set<(point: Point | null) => void>(),
  );
  const overlayFrameRef = useRef<number | null>(null);
  const liveOverlayRef = useRef<
    Pick<LiveOverlayMessage, "measurement" | "fogStroke">
  >({ measurement: null, fogStroke: null });
  const pendingSaveRef = useRef<TabletopDocument | null>(null);
  const saveRunningRef = useRef(false);
  const editorActiveRef = useRef(true);

  const showToast = useCallback(
    (message: string, tone: ToastTone = "neutral") => {
      if (tone === "error") {
        notify.error(message, { duration: 5000 });
        return;
      }
      if (tone === "warning") {
        notify.warning(message, { duration: 3600 });
      }
    },
    [],
  );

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
          document: tabletopRef.current,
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
      if (overlayFrameRef.current !== null) {
        window.cancelAnimationFrame(overlayFrameRef.current);
        overlayFrameRef.current = null;
      }
      if (liveStateTimerRef.current !== null) {
        window.clearTimeout(liveStateTimerRef.current);
        liveStateTimerRef.current = null;
      }
      pendingTokenMoveRef.current = null;
      pendingObjectMoveRef.current = null;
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

      channel.postMessage({
        type: "state",
        document: tabletopRef.current,
      } satisfies LiveStateMessage);
    }, LIVE_STATE_SYNC_DELAY);
  }, []);

  const queueLiveOverlay = useCallback(
    (patch: Partial<Pick<LiveOverlayMessage, "measurement" | "fogStroke">>) => {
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

  const flushPendingSave = useCallback(async () => {
    if (saveRunningRef.current) {
      return;
    }

    saveRunningRef.current = true;
    try {
      while (pendingSaveRef.current !== null) {
        const documentToSave = pendingSaveRef.current;
        pendingSaveRef.current = null;
        await store.save(documentToSave);
      }

      if (editorActiveRef.current) {
        setSaveStatus("saved");
      }
    } catch {
      pendingSaveRef.current = null;
      if (editorActiveRef.current) {
        setSaveStatus("error");
        showToast("O navegador não conseguiu salvar a mesa.", "error");
      }
    } finally {
      saveRunningRef.current = false;
    }
  }, [showToast, store]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    setSaveStatus("saving");
    const timer = window.setTimeout(() => {
      pendingSaveRef.current = tabletop;
      void flushPendingSave();
    }, 450);

    return () => window.clearTimeout(timer);
  }, [flushPendingSave, hydrated, tabletop]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    const flushImmediately = () => {
      store.flushSync?.(tabletopRef.current);

      pendingSaveRef.current = tabletopRef.current;
      void flushPendingSave();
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
  }, [flushPendingSave, hydrated]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }
    queueLiveState();
  }, [hydrated, queueLiveState, tabletop]);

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
        pastRef.current = trimHistoryForMediaBudget(
          [...pastRef.current, current].slice(-MAX_HISTORY),
          next,
        );
        futureRef.current = [];
      }

      tabletopRef.current = next;
      setTabletop(next);
      setHistoryRevision((value) => value + 1);
    },
    [],
  );

  const undo = useCallback(() => {
    const previous = pastRef.current.at(-1);
    if (!previous) {
      return;
    }

    pastRef.current = pastRef.current.slice(0, -1);
    futureRef.current = [tabletopRef.current, ...futureRef.current].slice(
      0,
      MAX_HISTORY,
    );
    tabletopRef.current = previous;
    setTabletop(previous);
    setSelectedTokenId(null);
    setSelectedObjectId(null);
    setHistoryRevision((value) => value + 1);
  }, []);

  const redo = useCallback(() => {
    const next = futureRef.current[0];
    if (!next) {
      return;
    }

    futureRef.current = futureRef.current.slice(1);
    pastRef.current = [...pastRef.current, tabletopRef.current].slice(
      -MAX_HISTORY,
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
      applyChange(
        (document) => ({
          ...document,
          tokens: document.tokens.map((token) =>
            token.id === tokenId ? { ...token, ...patch } : token,
          ),
        }),
        recordHistory,
      );
    },
    [applyChange],
  );

  const previewTokenMove = useCallback(
    (tokenId: string, position: Pick<TokenEntity, "x" | "y">) => {
      pendingTokenMoveRef.current = {
        type: "token-move",
        tokenId,
        x: position.x,
        y: position.y,
      };

      if (tokenMoveFrameRef.current !== null) {
        return;
      }

      tokenMoveFrameRef.current = window.requestAnimationFrame(() => {
        tokenMoveFrameRef.current = null;
        const message = pendingTokenMoveRef.current;
        pendingTokenMoveRef.current = null;
        if (message && liveChannelRef.current) {
          liveChannelRef.current.postMessage(message);
        }
      });
    },
    [],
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
      applyChange(
        (document) => ({
          ...document,
          objects: document.objects.map((object) =>
            object.id === objectId ? { ...object, ...patch } : object,
          ),
        }),
        recordHistory,
      );
    },
    [applyChange],
  );

  const previewObjectMove = useCallback(
    (objectId: string, position: Pick<ObjectEntity, "x" | "y">) => {
      pendingObjectMoveRef.current = {
        type: "object-move",
        objectId,
        x: position.x,
        y: position.y,
      };

      if (objectMoveFrameRef.current !== null) {
        return;
      }

      objectMoveFrameRef.current = window.requestAnimationFrame(() => {
        objectMoveFrameRef.current = null;
        const message = pendingObjectMoveRef.current;
        pendingObjectMoveRef.current = null;
        if (message && liveChannelRef.current) {
          liveChannelRef.current.postMessage(message);
        }
      });
    },
    [],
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
    showToast("Token removido.");
  }, [applyChange, selectedTokenId, showToast]);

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
    showToast("Objeto removido.");
  }, [applyChange, selectedObjectId, showToast]);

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

  const switchScene = useCallback(
    (sceneId: string) => {
      if (sceneId === tabletopRef.current.activeSceneId) {
        return;
      }

      applyChange((document) => projectScene(document, sceneId), false);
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
    downloadJson(safeFileName(tabletopRef.current.title), tabletopRef.current);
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
        applyChange(() => imported, true);
        setSelectedTokenId(null);
        setSelectedObjectId(null);
        setPanel(null);
        setFitRequest((value) => value + 1);
        setMoreOpen(false);
        showToast("Mesa importada.", "success");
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
        document: tabletopRef.current,
      };
      channel.postMessage(message);
      channel.postMessage({
        type: "overlay",
        ...liveOverlayRef.current,
      } satisfies LiveOverlayMessage);
    }, 250);
    showToast("Tela dos jogadores aberta.", "success");
  }, [showToast]);

  const togglePresentation = useCallback(() => {
    if (presentation) {
      if (document.fullscreenElement) {
        void document.exitFullscreen();
      }
      setPresentation(false);
      setFitRequest((value) => value + 1);
      return;
    }

    setSelectedTokenId(null);
    setSelectedObjectId(null);
    setPanel(null);
    setMoreOpen(false);
    setPresentation(true);
    setFitRequest((value) => value + 1);
    const element = appRef.current;
    if (element?.requestFullscreen) {
      void element.requestFullscreen().catch(() => undefined);
    }
  }, [presentation]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && presentation) {
        setPresentation(false);
        setFitRequest((value) => value + 1);
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, [presentation]);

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
        if (presentation) {
          togglePresentation();
        } else {
          setSelectedTokenId(null);
          setSelectedObjectId(null);
          setPanel(null);
          setMoreOpen(false);
          setTool("select");
        }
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
        m: "measure",
        a: "measure-area",
      };
      if (shortcut === "g" && !presentation) {
        event.preventDefault();
        patchGrid({ visible: !tabletopRef.current.grid.visible }, true);
        return;
      }
      if (shortcut === "d" && selectedTokenId && !presentation) {
        event.preventDefault();
        duplicateSelectedToken();
        return;
      }
      if (shortcut === "d" && selectedObjectId && !presentation) {
        event.preventDefault();
        duplicateSelectedObject();
        return;
      }
      if (shortcut === "l" && selectedToken && !presentation) {
        event.preventDefault();
        patchToken(selectedToken.id, { locked: !selectedToken.locked }, true);
        return;
      }
      if (shortcut === "l" && selectedObject && !presentation) {
        event.preventDefault();
        patchObject(
          selectedObject.id,
          { locked: !selectedObject.locked },
          true,
        );
        return;
      }
      if (tools[shortcut] && !presentation) {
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
    duplicateSelectedObject,
    duplicateSelectedToken,
    exportTabletop,
    patchGrid,
    patchObject,
    patchToken,
    presentation,
    redo,
    selectTool,
    selectedToken,
    selectedTokenId,
    selectedObject,
    selectedObjectId,
    togglePresentation,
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

  const effectiveTool: Tool = presentation || spacePanning ? "pan" : tool;
  const hasContent =
    Boolean(tabletop.background.imageDataUrl) ||
    tabletop.objects.length > 0 ||
    tabletop.tokens.length > 0 ||
    tabletop.fog.baseHidden ||
    tabletop.fog.strokes.length > 0 ||
    tabletop.effects.length > 0;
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
      className={`app-shell${presentation ? " is-presenting" : ""}${
        !presentation && (selectedToken || selectedObject || panel)
          ? " has-side-panel"
          : ""
      }${topbarNavigation ? " has-topbar-navigation" : ""}${
        menusCollapsed ? " menus-collapsed" : ""
      }`}
      onDragOver={(event) => {
        if (!presentation) {
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
        }
      }}
      onDrop={(event) => {
        if (presentation) {
          return;
        }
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

          if (tool === "object" && droppedOnStage && bounds) {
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
            void handleDroppedObjectFile(file, point);
          } else {
            void handleBackgroundFile(file);
          }
        }
      }}
    >
      {!presentation ? (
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
            <Badge variant="outline" className={`save-state ${saveStatus}`}>
              <i />
              {saveStatus === "loading"
                ? "Abrindo"
                : saveStatus === "saving"
                  ? "Salvando"
                  : saveStatus === "error"
                    ? "Não salvo"
                    : "Salvo neste navegador"}
            </Badge>
          </div>

          {topbarStatus ? (
            <div className="topbar-status">{topbarStatus}</div>
          ) : null}

          <div className="topbar-actions">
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
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="more-menu-heading">
                    <span>Edição rápida</span>
                    <small>Histórico e visualização da mesa</small>
                  </DropdownMenuLabel>
                  <DropdownMenuItem disabled={!canUndo} onClick={undo}>
                    <UndoIcon size={17} />
                    <span>
                      <b>Desfazer</b>
                      <small>Ctrl+Z</small>
                    </span>
                  </DropdownMenuItem>
                  <DropdownMenuItem disabled={!canRedo} onClick={redo}>
                    <RedoIcon size={17} />
                    <span>
                      <b>Refazer</b>
                      <small>Ctrl+Y</small>
                    </span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setSyncViewport(!syncViewport)}
                  >
                    <FocusIcon size={17} />
                    <span>
                      <b>
                        {syncViewport
                          ? "Desativar visão sincronizada"
                          : "Sincronizar visão"}
                      </b>
                      <small>Compartilhar o enquadramento com jogadores</small>
                    </span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setPerformanceMode(!performanceMode)}
                  >
                    <Sparkles size={17} />
                    <span>
                      <b>
                        {performanceMode
                          ? "Desativar modo econômico"
                          : "Ativar modo econômico"}
                      </b>
                      <small>Reduzir animações e uso gráfico</small>
                    </span>
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="more-menu-heading">
                    <span>Ações da mesa</span>
                    <small>Apresentação, arquivos e reinicialização</small>
                  </DropdownMenuLabel>
                  <DropdownMenuItem onClick={openPlayerView}>
                    <EyeIcon size={17} />
                    <span>
                      <b>Tela dos jogadores</b>
                      <small>Abrir em outra janela</small>
                    </span>
                  </DropdownMenuItem>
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
      ) : null}

      <main className="workbench">
        {!presentation ? (
          <nav className="toolbar" aria-label="Ferramentas da mesa">
            <div className="tool-group view-tool-group">
              <ToolButton
                active={playerMonitorOpen}
                label="Monitor dos jogadores"
                icon={<EyeIcon />}
                onClick={() => setPlayerMonitorOpen((open) => !open)}
              />
              <ToolButton
                label="Apresentar"
                icon={<PresentIcon />}
                onClick={togglePresentation}
              />
            </div>
            <Separator className="tool-divider" />
            <div className="tool-group">
              <ToolButton
                active={effectiveTool === "select" && !spacePanning}
                label="Selecionar"
                shortcut="V"
                icon={<CursorIcon />}
                onClick={() => selectTool("select")}
              />
              <ToolButton
                active={effectiveTool === "pan"}
                label="Mover"
                shortcut="H"
                icon={<HandIcon />}
                onClick={() => selectTool("pan")}
              />
            </div>
            <Separator className="tool-divider" />
            <div className="tool-group">
              <ToolButton
                active={tool === "token"}
                label="Token"
                shortcut="T"
                icon={<TokenIcon />}
                onClick={() => selectTool("token")}
              />
              <ToolButton
                active={tool === "object"}
                label="Objeto"
                shortcut="O"
                icon={<RectangleIcon />}
                onClick={() => selectTool("object")}
              />
              <ToolButton
                active={tool === "fog-hide"}
                label="Ocultar"
                shortcut="F"
                icon={<EyeOffIcon />}
                onClick={() => selectTool("fog-hide")}
              />
              <ToolButton
                active={tool === "fog-reveal"}
                label="Revelar"
                shortcut="R"
                icon={<EraserIcon />}
                onClick={() => selectTool("fog-reveal")}
              />
            </div>
            <Separator className="tool-divider" />
            <div className="tool-group">
              <ToolButton
                active={tool === "measure"}
                label="Trena"
                shortcut="M"
                icon={<MeasureIcon />}
                onClick={() => selectTool("measure")}
              />
              <ToolButton
                active={tool === "measure-area"}
                label="Medir área"
                shortcut="A"
                icon={<MeasureAreaIcon />}
                onClick={() => selectTool("measure-area")}
              />
            </div>
            <Separator className="tool-divider" />
            <div className="tool-group">
              <ToolButton
                active={panel === "library"}
                label="Biblioteca"
                icon={<LibraryIcon />}
                onClick={() => {
                  setSelectedTokenId(null);
                  setSelectedObjectId(null);
                  setPanel((current) =>
                    current === "library" ? null : "library",
                  );
                  setSelectedLibraryId(
                    (current) =>
                      current ?? tabletop.tokenLibrary[0]?.id ?? null,
                  );
                  setTool("select");
                }}
              />
              <ToolButton
                active={panel === "object-library"}
                label="Objetos"
                icon={<ImageIcon />}
                onClick={() => {
                  setSelectedTokenId(null);
                  setSelectedObjectId(null);
                  setPanel((current) =>
                    current === "object-library" ? null : "object-library",
                  );
                  setSelectedObjectLibraryId(
                    (current) =>
                      current ?? tabletop.objectLibrary[0]?.id ?? null,
                  );
                  setTool("select");
                }}
              />
              <ToolButton
                active={panel === "background"}
                label="Fundo"
                icon={<ImageIcon />}
                onClick={() => {
                  setSelectedTokenId(null);
                  setSelectedObjectId(null);
                  setPanel((current) =>
                    current === "background" ? null : "background",
                  );
                  setTool("select");
                }}
              />
              <ToolButton
                active={panel === "effects"}
                label="Efeitos"
                icon={<Sparkles size={20} strokeWidth={1.8} />}
                onClick={() => {
                  setSelectedTokenId(null);
                  setSelectedObjectId(null);
                  setPanel((current) =>
                    current === "effects" ? null : "effects",
                  );
                  setTool("select");
                }}
              />
              <ToolButton
                active={tabletop.grid.visible}
                label="Grade"
                shortcut="G"
                icon={<GridIcon />}
                onClick={() =>
                  patchGrid({ visible: !tabletop.grid.visible }, true)
                }
              />
            </div>
          </nav>
        ) : null}

        <section className="canvas-area" aria-label="Mesa virtual">
          {!presentation ? (
            <nav className="scene-tabs" aria-label="Cenas da mesa">
              <div className="scene-tabs-scroll" role="tablist">
                {tabletop.scenes.map((scene, index) => {
                  const active = scene.id === tabletop.activeSceneId;
                  return (
                    <div
                      key={scene.id}
                      className={`scene-tab${active ? " is-active" : ""}`}
                      role="tab"
                      aria-selected={active}
                    >
                      {active ? (
                        <Input
                          className="scene-tab-rename"
                          type="text"
                          value={scene.name}
                          maxLength={48}
                          aria-label={`Nome da cena ${index + 1}`}
                          onChange={(event) =>
                            renameScene(scene.id, event.target.value)
                          }
                          onBlur={(event) => {
                            if (!event.target.value.trim()) {
                              renameScene(scene.id, `Cena ${index + 1}`);
                            }
                          }}
                        />
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          className="scene-tab-name"
                          title={scene.name}
                          onClick={() => switchScene(scene.id)}
                        >
                          {scene.name || `Cena ${index + 1}`}
                        </Button>
                      )}
                      <div className="scene-tab-actions">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          className="scene-close-button"
                          aria-label={`Fechar ${scene.name || `Cena ${index + 1}`}`}
                          disabled={tabletop.scenes.length <= 1}
                          onClick={() => deleteScene(scene.id)}
                        >
                          <CloseIcon size={14} />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="scene-tabs-actions">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="scene-duplicate-button"
                  aria-label="Duplicar cena ativa"
                  title="Duplicar cena ativa"
                  onClick={duplicateActiveScene}
                >
                  <DuplicateIcon size={16} />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="scene-add-button"
                  aria-label="Adicionar cena"
                  title="Adicionar cena"
                  onClick={addScene}
                >
                  <PlusIcon size={17} />
                </Button>
              </div>
            </nav>
          ) : null}

          <TabletopStage
            document={tabletop}
            effects={tabletop.effects}
            animationFps={performanceMode ? 24 : 60}
            performanceMode={performanceMode}
            tool={effectiveTool}
            brushSize={brushSize}
            fogShape={fogShape}
            selectedTokenId={selectedTokenId}
            selectedObjectId={selectedObjectId}
            presentation={presentation}
            viewport={viewport}
            fitRequest={fitRequest}
            effectPlacementId={positioningEffectId}
            onViewportChange={setViewport}
            onSelectToken={(tokenId) => {
              setSelectedTokenId(tokenId);
              if (tokenId) {
                setSelectedObjectId(null);
                setPanel(null);
              }
            }}
            onSelectObject={(objectId) => {
              setSelectedObjectId(objectId);
              if (objectId) {
                setSelectedTokenId(null);
                setPanel(null);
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
            onAddFogStroke={(stroke) =>
              applyChange((document) => ({
                ...document,
                fog: {
                  ...document.fog,
                  strokes: [...document.fog.strokes, stroke],
                },
              }))
            }
            onMeasurementChange={updateLiveMeasurement}
            onFogPreviewChange={updateLiveFogPreview}
          />

          {!presentation && !hasContent ? (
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
                  <UploadIcon size={17} />
                  Escolher mapa
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="secondary-button"
                  onClick={() => addToken()}
                >
                  <PlusIcon size={17} />
                  Adicionar token
                </Button>
              </div>
              <small>
                Também funciona soltando PNG, JPG, WebP ou GIF de até{" "}
                {MAX_IMAGE_FILE_SIZE_MB} MB aqui.
              </small>
            </div>
          ) : null}

          {!presentation ? (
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
          ) : null}

          {!presentation && (tool === "fog-hide" || tool === "fog-reveal") ? (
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
                onClick={() =>
                  applyChange((document) => ({
                    ...document,
                    fog: { baseHidden: true, strokes: [] },
                  }))
                }
              >
                <EyeClosedIcon size={16} />
                Ocultar tudo
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() =>
                  applyChange((document) => ({
                    ...document,
                    fog: { baseHidden: false, strokes: [] },
                  }))
                }
              >
                <EyeIcon size={16} />
                Limpar
              </Button>
            </div>
          ) : null}

          {!presentation && (tool === "measure" || tool === "measure-area") ? (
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

          {presentation ? (
            <Button
              type="button"
              variant="secondary"
              className="exit-presentation"
              onClick={togglePresentation}
            >
              <CloseIcon size={17} />
              Sair da apresentação
              <kbd>Esc</kbd>
            </Button>
          ) : null}
        </section>

        {!presentation && panel === "effects" ? (
          <EffectsPanel
            effects={tabletop.effects}
            positioningEffectId={positioningEffectId}
            onAdd={addEffect}
            onPatch={patchEffect}
            onRemove={removeEffect}
            onPosition={toggleEffectPositioning}
            onClose={() => setPanel(null)}
          />
        ) : !presentation && panel === "library" ? (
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
        ) : !presentation && panel === "object-library" ? (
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
        ) : !presentation && selectedObject ? (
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
        ) : !presentation ? (
          <Inspector
            tabletop={tabletop}
            selectedToken={selectedToken}
            panel={panel}
            onClose={() => {
              setPanel(null);
              setSelectedTokenId(null);
              setSelectedObjectId(null);
            }}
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
              const token = tabletop.tokens.find(
                (t) => t.id === selectedTokenId,
              );
              if (token) {
                patchToken(
                  token.id,
                  removeTokenImageVariant(token, index),
                  true,
                );
              }
            }}
            onApplyTokenVariant={(index) => {
              const token = tabletop.tokens.find(
                (t) => t.id === selectedTokenId,
              );
              if (token && token.variants[index]) {
                patchToken(
                  token.id,
                  { imageDataUrl: token.variants[index] },
                  true,
                );
              }
            }}
            onRemoveTokenImage={() => {
              if (selectedTokenId) {
                patchToken(selectedTokenId, { imageDataUrl: null }, true);
              }
            }}
            onChooseBackground={() => backgroundInputRef.current?.click()}
            onPatchBackground={patchBackground}
            onPatchGrid={patchGrid}
          />
        ) : null}
      </main>

      {!presentation && playerMonitorOpen ? (
        <PlayerMonitor
          document={tabletop}
          playerStatus={playerStatus}
          measurementOverlay={liveMeasurement}
          fogPreviewOverlay={liveFogPreview}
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
            void importTabletop(file);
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
    </div>
  );
}
