export type Tool =
  | "select"
  | "pan"
  | "token"
  | "fog-hide"
  | "fog-reveal"
  | "measure"
  | "measure-area";

export type BackgroundFit = "cover" | "contain" | "stretch";
export type TokenFrame = "circle" | "square" | "none";
export type FogShape = "brush" | "rectangle" | "ellipse";

export interface Point {
  x: number;
  y: number;
}

export interface BackgroundSettings {
  color: string;
  imageDataUrl: string | null;
  imageName: string | null;
  fit: BackgroundFit;
}

export interface GridSettings {
  visible: boolean;
  snap: boolean;
  size: number;
  color: string;
  opacity: number;
  metersPerCell: number;
}

export interface TokenEntity {
  id: string;
  name: string;
  x: number;
  y: number;
  size: number;
  rotation: number;
  color: string;
  imageDataUrl: string | null;
  variants: string[];
  visible: boolean;
  locked: boolean;
  opacity: number;
  mirrorX: boolean;
  mirrorY: boolean;
  frame: TokenFrame;
  showLabel: boolean;
  libraryId: string | null;
}

export interface FogStroke {
  id: string;
  mode: "hide" | "reveal";
  shape: FogShape;
  points: Point[];
  size: number;
}

export interface TabletopScene {
  id: string;
  name: string;
  world: {
    width: 1600;
    height: 1000;
  };
  background: BackgroundSettings;
  grid: GridSettings;
  tokens: TokenEntity[];
  fog: {
    baseHidden: boolean;
    strokes: FogStroke[];
  };
}

export interface TokenLibraryItem {
  id: string;
  name: string;
  imageDataUrl: string | null;
  variants: string[];
  color: string;
  frame: TokenFrame;
  opacity: number;
  defaultSize: number;
  rotation: number;
  mirrorX: boolean;
  mirrorY: boolean;
  showLabel: boolean;
}

export interface TabletopDocument {
  version: 1;
  title: string;
  world: {
    width: 1600;
    height: 1000;
  };
  background: BackgroundSettings;
  grid: GridSettings;
  tokens: TokenEntity[];
  fog: {
    baseHidden: boolean;
    strokes: FogStroke[];
  };
  scenes: TabletopScene[];
  activeSceneId: string;
  tokenLibrary: TokenLibraryItem[];
  updatedAt: string;
}

export const WORLD_WIDTH = 1600 as const;
export const WORLD_HEIGHT = 1000 as const;

const DEFAULT_BACKGROUND: BackgroundSettings = {
  color: "#171b24",
  imageDataUrl: null,
  imageName: null,
  fit: "cover",
};

const DEFAULT_GRID: GridSettings = {
  visible: true,
  snap: true,
  size: 50,
  color: "#ffffff",
  opacity: 0.18,
  metersPerCell: 1.5,
};

const MAX_TOKENS = 1_000;
const MAX_SCENES = 200;
const MAX_LIBRARY_ITEMS = 1_000;
const MAX_FOG_STROKES = 5_000;
const MAX_POINTS_PER_STROKE = 20_000;
const MAX_TEXT_LENGTH = 160;

type UnknownRecord = Record<string, unknown>;

export function createInitialDocument(): TabletopDocument {
  const scene = createBlankScene("Cena 1");

  return {
    version: 1,
    title: "Nova mesa",
    ...cloneSceneProjection(scene),
    scenes: [cloneScene(scene)],
    activeSceneId: scene.id,
    tokenLibrary: [],
    updatedAt: new Date().toISOString(),
  };
}

export function createBlankScene(name = "Nova cena"): TabletopScene {
  return {
    id: createId("scene"),
    name: readText(name, "Nova cena"),
    world: {
      width: WORLD_WIDTH,
      height: WORLD_HEIGHT,
    },
    background: { ...DEFAULT_BACKGROUND },
    grid: { ...DEFAULT_GRID },
    tokens: [],
    fog: {
      baseHidden: false,
      strokes: [],
    },
  };
}

export function syncActiveScene(document: TabletopDocument): TabletopDocument {
  const activeIndex = document.scenes.findIndex(
    (scene) => scene.id === document.activeSceneId,
  );

  if (activeIndex < 0) {
    return document;
  }

  const scenes = document.scenes.map((scene, index) =>
    index === activeIndex
      ? {
          id: scene.id,
          name: scene.name,
          ...cloneDocumentProjection(document),
        }
      : cloneScene(scene),
  );

  return { ...document, scenes };
}

export function projectScene(
  document: TabletopDocument,
  sceneId: string,
): TabletopDocument {
  const synchronized = syncActiveScene(document);
  const scene = synchronized.scenes.find((candidate) => candidate.id === sceneId);

  if (scene === undefined) {
    return synchronized;
  }

  return projectSceneWithoutSync(synchronized, scene);
}

export function createId(prefix = "item"): string {
  const safePrefix =
    prefix
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "item";

  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return `${safePrefix}-${globalThis.crypto.randomUUID()}`;
  }

  const random = Math.random().toString(36).slice(2);
  return `${safePrefix}-${Date.now().toString(36)}-${random}`;
}

export function clamp(value: number, minimum: number, maximum: number): number {
  const lower = Math.min(minimum, maximum);
  const upper = Math.max(minimum, maximum);

  if (!Number.isFinite(value)) {
    return lower;
  }

  return Math.min(upper, Math.max(lower, value));
}

export function snapValue(
  value: number,
  gridSize: number,
  shouldSnap = true,
): number {
  if (
    !shouldSnap ||
    !Number.isFinite(value) ||
    !Number.isFinite(gridSize) ||
    gridSize <= 0
  ) {
    return value;
  }

  return Math.round(value / gridSize) * gridSize;
}

/**
 * Converts untrusted JSON into the current document shape.
 *
 * Invalid fields are ignored independently, so a damaged token or fog stroke
 * cannot make an otherwise usable tabletop file impossible to open.
 */
export function normalizeTabletopDocument(input: unknown): TabletopDocument {
  const normalized = createInitialDocument();

  if (!isRecord(input)) {
    return normalized;
  }

  normalized.title = readText(input.title, normalized.title);
  normalized.updatedAt = readDate(input.updatedAt, normalized.updatedAt);
  Object.assign(
    normalized,
    normalizeProjection(input, cloneDocumentProjection(normalized)),
  );

  normalized.tokenLibrary = normalizeTokenLibrary(input.tokenLibrary);

  const usedSceneIds = new Set<string>();
  const importedScenes = Array.isArray(input.scenes)
    ? input.scenes
        .slice(0, MAX_SCENES)
        .map((scene, index) => normalizeScene(scene, index, usedSceneIds))
        .filter((scene): scene is TabletopScene => scene !== null)
    : [];

  normalized.scenes =
    importedScenes.length > 0
      ? importedScenes
      : [
          {
            id: createId("scene"),
            name: "Cena 1",
            ...cloneDocumentProjection(normalized),
          },
        ];

  const libraryIds = new Set(normalized.tokenLibrary.map((item) => item.id));
  normalized.scenes = normalized.scenes.map((scene) => ({
    ...scene,
    tokens: scene.tokens.map((token) =>
      token.libraryId === null || libraryIds.has(token.libraryId)
        ? token
        : { ...token, libraryId: null },
    ),
  }));

  const requestedActiveSceneId = readOptionalText(input.activeSceneId);
  const activeScene =
    normalized.scenes.find((scene) => scene.id === requestedActiveSceneId) ??
    normalized.scenes[0];

  normalized.activeSceneId = activeScene.id;
  return projectSceneWithoutSync(normalized, activeScene);
}

export function normalizeImportedDocument(input: unknown): TabletopDocument {
  return normalizeTabletopDocument(input);
}

function normalizeScene(
  input: unknown,
  index: number,
  usedIds: Set<string>,
): TabletopScene | null {
  if (!isRecord(input)) {
    return null;
  }

  const fallback = createBlankScene(`Cena ${index + 1}`);
  return {
    id: readUniqueId(input.id, `scene-${index + 1}`, usedIds),
    name: readText(input.name, `Cena ${index + 1}`),
    ...normalizeProjection(input, fallback),
  };
}

function normalizeProjection(
  input: UnknownRecord,
  fallback: Pick<
    TabletopScene,
    "world" | "background" | "grid" | "tokens" | "fog"
  >,
): Pick<TabletopScene, "world" | "background" | "grid" | "tokens" | "fog"> {
  return {
    world: {
      width: WORLD_WIDTH,
      height: WORLD_HEIGHT,
    },
    background: normalizeBackground(input.background, fallback.background),
    grid: normalizeGrid(input.grid, fallback.grid),
    tokens: normalizeTokens(input.tokens, fallback.tokens),
    fog: normalizeFog(input.fog, fallback.fog),
  };
}

function normalizeBackground(
  input: unknown,
  fallback: BackgroundSettings,
): BackgroundSettings {
  if (!isRecord(input)) {
    return { ...fallback };
  }

  const imageDataUrl = readImageDataUrl(input.imageDataUrl);
  return {
    color: readColor(input.color, fallback.color),
    imageDataUrl,
    imageName:
      imageDataUrl === null ? null : readOptionalText(input.imageName),
    fit: readBackgroundFit(input.fit, fallback.fit),
  };
}

function normalizeGrid(input: unknown, fallback: GridSettings): GridSettings {
  if (!isRecord(input)) {
    return { ...fallback };
  }

  return {
    visible: readBoolean(input.visible, fallback.visible),
    snap: readBoolean(input.snap, fallback.snap),
    size: readBoundedNumber(input.size, fallback.size, 8, 400),
    color: readColor(input.color, fallback.color),
    opacity: readBoundedNumber(input.opacity, fallback.opacity, 0, 1),
    metersPerCell: readBoundedNumber(
      input.metersPerCell,
      fallback.metersPerCell,
      0.1,
      1_000,
    ),
  };
}

function normalizeTokens(input: unknown, fallback: TokenEntity[]): TokenEntity[] {
  if (!Array.isArray(input)) {
    return fallback.map(cloneToken);
  }

  const usedIds = new Set<string>();
  return input
    .slice(0, MAX_TOKENS)
    .map((token, index) => normalizeToken(token, index, usedIds))
    .filter((token): token is TokenEntity => token !== null);
}

function normalizeFog(
  input: unknown,
  fallback: TabletopScene["fog"],
): TabletopScene["fog"] {
  if (!isRecord(input)) {
    return cloneFog(fallback);
  }

  const usedIds = new Set<string>();
  const strokes = Array.isArray(input.strokes)
    ? input.strokes
        .slice(0, MAX_FOG_STROKES)
        .map((stroke, index) => normalizeFogStroke(stroke, index, usedIds))
        .filter((stroke): stroke is FogStroke => stroke !== null)
    : fallback.strokes.map(cloneFogStroke);

  return {
    baseHidden: readBoolean(input.baseHidden, fallback.baseHidden),
    strokes,
  };
}

function normalizeTokenLibrary(input: unknown): TokenLibraryItem[] {
  if (!Array.isArray(input)) {
    return [];
  }

  const usedIds = new Set<string>();
  return input
    .slice(0, MAX_LIBRARY_ITEMS)
    .map((item, index) => normalizeTokenLibraryItem(item, index, usedIds))
    .filter((item): item is TokenLibraryItem => item !== null);
}

function normalizeTokenLibraryItem(
  input: unknown,
  index: number,
  usedIds: Set<string>,
): TokenLibraryItem | null {
  if (!isRecord(input)) {
    return null;
  }

  return {
    id: readUniqueId(input.id, `library-${index + 1}`, usedIds),
    name: readText(input.name, `Token ${index + 1}`),
    imageDataUrl: readImageDataUrl(input.imageDataUrl),
    variants: readStringArray(input.variants),
    color: readColor(input.color, "#e7684b"),
    frame: readTokenFrame(input.frame, "circle"),
    opacity: readBoundedNumber(input.opacity, 1, 0.1, 1),
    defaultSize: readBoundedNumber(input.defaultSize, 80, 12, 600),
    rotation: normalizeRotation(readFiniteNumber(input.rotation, 0)),
    mirrorX: readBoolean(input.mirrorX, false),
    mirrorY: readBoolean(input.mirrorY, false),
    showLabel: readBoolean(input.showLabel, false),
  };
}

function normalizeToken(
  input: unknown,
  index: number,
  usedIds: Set<string>,
): TokenEntity | null {
  if (!isRecord(input)) {
    return null;
  }

  const size = readBoundedNumber(input.size, 80, 12, 600);
  const id = readUniqueId(input.id, `token-${index + 1}`, usedIds);

  return {
    id,
    name: readText(input.name, `Token ${index + 1}`),
    x: readBoundedNumber(input.x, WORLD_WIDTH / 2, 0, WORLD_WIDTH),
    y: readBoundedNumber(input.y, WORLD_HEIGHT / 2, 0, WORLD_HEIGHT),
    size,
    rotation: normalizeRotation(readFiniteNumber(input.rotation, 0)),
    color: readColor(input.color, "#e7684b"),
    imageDataUrl: readImageDataUrl(input.imageDataUrl),
    variants: readStringArray(input.variants),
    visible: readBoolean(input.visible, true),
    locked: readBoolean(input.locked, false),
    opacity: readBoundedNumber(input.opacity, 1, 0.1, 1),
    mirrorX: readBoolean(input.mirrorX, false),
    mirrorY: readBoolean(input.mirrorY, false),
    frame: readTokenFrame(input.frame, "circle"),
    showLabel: readBoolean(input.showLabel, false),
    libraryId: readOptionalText(input.libraryId),
  };
}

function normalizeFogStroke(
  input: unknown,
  index: number,
  usedIds: Set<string>,
): FogStroke | null {
  if (
    !isRecord(input) ||
    (input.mode !== "hide" && input.mode !== "reveal") ||
    !Array.isArray(input.points)
  ) {
    return null;
  }

  const points = input.points
    .slice(0, MAX_POINTS_PER_STROKE)
    .map(normalizePoint)
    .filter((point): point is Point => point !== null);
  const shape = readFogShape(input.shape, "brush");
  const minimumPoints = shape === "brush" ? 1 : 2;

  if (points.length < minimumPoints) {
    return null;
  }

  return {
    id: readUniqueId(input.id, `fog-${index + 1}`, usedIds),
    mode: input.mode,
    shape,
    points,
    size: readBoundedNumber(input.size, 100, 1, 800),
  };
}

function normalizePoint(input: unknown): Point | null {
  if (!isRecord(input)) {
    return null;
  }

  const x = readFiniteNumber(input.x, Number.NaN);
  const y = readFiniteNumber(input.y, Number.NaN);

  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return null;
  }

  return {
    x: clamp(x, 0, WORLD_WIDTH),
    y: clamp(y, 0, WORLD_HEIGHT),
  };
}

function projectSceneWithoutSync(
  document: TabletopDocument,
  scene: TabletopScene,
): TabletopDocument {
  return {
    ...document,
    activeSceneId: scene.id,
    ...cloneSceneProjection(scene),
  };
}

function cloneDocumentProjection(
  document: TabletopDocument,
): Pick<TabletopScene, "world" | "background" | "grid" | "tokens" | "fog"> {
  return {
    world: { ...document.world },
    background: { ...document.background },
    grid: { ...document.grid },
    tokens: document.tokens.map(cloneToken),
    fog: cloneFog(document.fog),
  };
}

function cloneSceneProjection(
  scene: TabletopScene,
): Pick<TabletopScene, "world" | "background" | "grid" | "tokens" | "fog"> {
  return {
    world: { ...scene.world },
    background: { ...scene.background },
    grid: { ...scene.grid },
    tokens: scene.tokens.map(cloneToken),
    fog: cloneFog(scene.fog),
  };
}

function cloneScene(scene: TabletopScene): TabletopScene {
  return {
    id: scene.id,
    name: scene.name,
    ...cloneSceneProjection(scene),
  };
}

function cloneToken(token: TokenEntity): TokenEntity {
  return { ...token, variants: [...token.variants] };
}

function cloneFog(fog: TabletopScene["fog"]): TabletopScene["fog"] {
  return {
    baseHidden: fog.baseHidden,
    strokes: fog.strokes.map(cloneFogStroke),
  };
}

function cloneFogStroke(stroke: FogStroke): FogStroke {
  return {
    ...stroke,
    points: stroke.points.map((point) => ({ ...point })),
  };
}

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function readFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function readBoundedNumber(
  value: unknown,
  fallback: number,
  minimum: number,
  maximum: number,
): number {
  return clamp(readFiniteNumber(value, fallback), minimum, maximum);
}

function readText(value: unknown, fallback: string): string {
  if (typeof value !== "string") {
    return fallback;
  }

  const trimmed = value.trim().slice(0, MAX_TEXT_LENGTH);
  return trimmed || fallback;
}

function readOptionalText(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim().slice(0, MAX_TEXT_LENGTH);
  return trimmed || null;
}

function readColor(value: unknown, fallback: string): string {
  if (
    typeof value === "string" &&
    /^#[\da-f]{6}$/i.test(value.trim())
  ) {
    return value.trim().toLowerCase();
  }

  return fallback;
}

function readImageDataUrl(value: unknown): string | null {
  if (
    typeof value === "string" &&
    /^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(value)
  ) {
    return value;
  }

  return null;
}

function readBackgroundFit(
  value: unknown,
  fallback: BackgroundFit,
): BackgroundFit {
  return value === "cover" || value === "contain" || value === "stretch"
    ? value
    : fallback;
}

function readTokenFrame(value: unknown, fallback: TokenFrame): TokenFrame {
  return value === "circle" || value === "square" || value === "none"
    ? value
    : fallback;
}

function readFogShape(value: unknown, fallback: FogShape): FogShape {
  return value === "brush" || value === "rectangle" || value === "ellipse"
    ? value
    : fallback;
}

function readDate(value: unknown, fallback: string): string {
  return typeof value === "string" && Number.isFinite(Date.parse(value))
    ? new Date(value).toISOString()
    : fallback;
}

function readUniqueId(
  value: unknown,
  fallback: string,
  usedIds: Set<string>,
): string {
  const candidate = readText(value, fallback);
  let id = candidate;
  let suffix = 2;

  while (usedIds.has(id)) {
    id = `${candidate}-${suffix}`;
    suffix += 1;
  }

  usedIds.add(id);
  return id;
}

function normalizeRotation(value: number): number {
  const normalized = value % 360;
  return normalized < 0 ? normalized + 360 : normalized;
}

function readStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter((item) => item.length > 0)
    .slice(0, 10); // Limit number of variants for safety
}
