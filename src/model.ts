export type Tool =
  | "select"
  | "pan"
  | "token"
  | "object"
  | "fog-hide"
  | "fog-reveal"
  | "draw"
  | "measure"
  | "measure-area";

export type BackgroundFit = "cover" | "contain" | "stretch";
export type TokenFrame = "circle" | "square" | "none";
export type ObjectLayer = "below-tokens" | "above-tokens";
export type FogShape = "brush" | "rectangle" | "ellipse";

export interface Point {
  x: number;
  y: number;
}

export type SceneEffectType =
  | "fire"
  | "rain"
  | "snow"
  | "smoke"
  | "sparkle"
  | "light"
  | "embers"
  | "fireflies"
  | "dust"
  | "leaves"
  | "bubbles"
  | "lightning"
  | "aurora"
  | "portal"
  | "ripple"
  | "bats";

export interface SceneEffect {
  id: string;
  type: SceneEffectType;
  enabled: boolean;
  intensity: number;
  opacity: number;
  color: string;
  position: Point | null;
  radius: number;
}

export interface BackgroundSettings {
  color: string;
  imageDataUrl: string | null;
  imageName: string | null;
  fit: BackgroundFit;
}

export interface GridSettings {
  visible: boolean;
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

  stackOrder?: number;
  conditions?: string[];
  hp?: { current: number; max: number };
}

export interface ObjectEntity {
  id: string;
  libraryId: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  visible: boolean;
  locked: boolean;
  opacity: number;
  mirrorX: boolean;
  mirrorY: boolean;
  lockAspectRatio: boolean;
  layer: ObjectLayer;

  stackOrder?: number;
}

export type TabletopStackEntry =
  | {
      kind: "token";
      entity: TokenEntity;
      order: number;
      sourceIndex: number;
    }
  | {
      kind: "object";
      entity: ObjectEntity;
      order: number;
      sourceIndex: number;
    };

export interface FogStroke {
  id: string;
  mode: "hide" | "reveal";
  shape: FogShape;
  points: Point[];
  size: number;
}

export interface InitiativeItem {
  id: string;
  tokenId?: string;
  name: string;
  score: number;
  hp?: { current: number; max: number };
  conditions?: string[];
  color?: string;
}

export interface InitiativeState {
  combatants: InitiativeItem[];
  round: number;
  currentTurnIndex: number;
}

export interface DrawStroke {
  id: string;
  color: string;
  size: number;
  points: Point[];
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
  objects: ObjectEntity[];
  tokens: TokenEntity[];
  fog: {
    baseHidden: boolean;
    strokes: FogStroke[];
  };
  drawings: DrawStroke[];
  effects: SceneEffect[];
  notes?: string;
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

export interface ObjectLibraryItem {
  id: string;
  name: string;
  imageDataUrl: string | null;
  defaultWidth: number;
  defaultHeight: number;
  defaultLayer: ObjectLayer;
  lockAspectRatio: boolean;
}

export interface TabletopDocument {
  version: 2;
  title: string;
  world: {
    width: 1600;
    height: 1000;
  };
  background: BackgroundSettings;
  grid: GridSettings;
  objects: ObjectEntity[];
  tokens: TokenEntity[];
  fog: {
    baseHidden: boolean;
    strokes: FogStroke[];
  };
  drawings: DrawStroke[];
  effects: SceneEffect[];
  scenes: TabletopScene[];
  activeSceneId: string;
  tokenLibrary: TokenLibraryItem[];
  objectLibrary: ObjectLibraryItem[];
  updatedAt: string;
  notes?: string;
  initiative: InitiativeState;
  playerSceneId: string | null;
}

export const WORLD_WIDTH = 1600 as const;
export const WORLD_HEIGHT = 1000 as const;
export const MAX_EFFECTS_PER_SCENE = 20;
export const MAX_TOKEN_IMAGE_VARIANTS = 9;
export const MAX_INITIATIVE_COMBATANTS = 200;
export const MAX_INITIATIVE_CONDITIONS = 20;
export const MAX_INITIATIVE_ROUND = 9999;
export const MAX_INITIATIVE_SCORE = 999;

export const EFFECT_DEFAULTS: Record<
  SceneEffectType,
  Omit<SceneEffect, "id">
> = {
  fire: {
    type: "fire",
    enabled: true,
    intensity: 0.6,
    opacity: 0.8,
    color: "#ff6b35",
    position: null,
    radius: 80,
  },
  rain: {
    type: "rain",
    enabled: true,
    intensity: 0.5,
    opacity: 0.5,
    color: "#a8c8e8",
    position: null,
    radius: 0,
  },
  snow: {
    type: "snow",
    enabled: true,
    intensity: 0.4,
    opacity: 0.6,
    color: "#e8f0ff",
    position: null,
    radius: 0,
  },
  smoke: {
    type: "smoke",
    enabled: true,
    intensity: 0.3,
    opacity: 0.4,
    color: "#8a8a8a",
    position: null,
    radius: 120,
  },
  sparkle: {
    type: "sparkle",
    enabled: true,
    intensity: 0.5,
    opacity: 0.7,
    color: "#ffd700",
    position: null,
    radius: 100,
  },
  light: {
    type: "light",
    enabled: true,
    intensity: 0.6,
    opacity: 0.5,
    color: "#ffcc44",
    position: null,
    radius: 150,
  },
  embers: {
    type: "embers",
    enabled: true,
    intensity: 0.55,
    opacity: 0.8,
    color: "#ff9b42",
    position: null,
    radius: 100,
  },
  fireflies: {
    type: "fireflies",
    enabled: true,
    intensity: 0.45,
    opacity: 0.75,
    color: "#cfff70",
    position: null,
    radius: 180,
  },
  dust: {
    type: "dust",
    enabled: true,
    intensity: 0.35,
    opacity: 0.55,
    color: "#ead9ae",
    position: null,
    radius: 0,
  },
  leaves: {
    type: "leaves",
    enabled: true,
    intensity: 0.45,
    opacity: 0.7,
    color: "#a96f35",
    position: null,
    radius: 0,
  },
  bubbles: {
    type: "bubbles",
    enabled: true,
    intensity: 0.45,
    opacity: 0.55,
    color: "#78d7ff",
    position: null,
    radius: 0,
  },
  lightning: {
    type: "lightning",
    enabled: true,
    intensity: 0.55,
    opacity: 0.85,
    color: "#b8d9ff",
    position: null,
    radius: 0,
  },
  aurora: {
    type: "aurora",
    enabled: true,
    intensity: 0.4,
    opacity: 0.45,
    color: "#63ffd0",
    position: null,
    radius: 0,
  },
  portal: {
    type: "portal",
    enabled: true,
    intensity: 0.6,
    opacity: 0.8,
    color: "#9b6cff",
    position: null,
    radius: 120,
  },
  ripple: {
    type: "ripple",
    enabled: true,
    intensity: 0.45,
    opacity: 0.6,
    color: "#65cfff",
    position: null,
    radius: 140,
  },
  bats: {
    type: "bats",
    enabled: true,
    intensity: 0.5,
    opacity: 0.75,
    color: "#7f6a91",
    position: null,
    radius: 220,
  },
};

const DEFAULT_BACKGROUND: BackgroundSettings = {
  color: "#171b24",
  imageDataUrl: null,
  imageName: null,
  fit: "cover",
};

const DEFAULT_GRID: GridSettings = {
  visible: true,
  size: 50,
  color: "#ffffff",
  opacity: 0.18,
  metersPerCell: 1.5,
};

const MAX_TOKENS = 1_000;
const MAX_OBJECTS = 2_000;
const MAX_SCENES = 200;
const MAX_LIBRARY_ITEMS = 1_000;
const MAX_FOG_STROKES = 5_000;
const MAX_DRAWING_STROKES = 5_000;
const MAX_POINTS_PER_STROKE = 20_000;
const MAX_TEXT_LENGTH = 160;
const MIN_STACK_ORDER = -1_000_000_000;
const MAX_STACK_ORDER = 1_000_000_000;
const DEFAULT_DRAW_COLOR = "#ef4444";
const DEFAULT_DRAW_SIZE = 6;

type UnknownRecord = Record<string, unknown>;

export function createInitialDocument(): TabletopDocument {
  const scene = createBlankScene("Cena 1");

  return {
    version: 2,
    title: "Nova mesa",
    ...cloneSceneProjection(scene),
    scenes: [cloneScene(scene)],
    activeSceneId: scene.id,
    tokenLibrary: [],
    objectLibrary: [],
    updatedAt: new Date().toISOString(),
    initiative: createEmptyInitiative(),
    playerSceneId: null,
  };
}

export function projectSceneForPlayers(
  document: TabletopDocument,
): TabletopDocument {
  if (document.playerSceneId === null) {
    return document;
  }

  const scene = document.scenes.find(
    (candidate) => candidate.id === document.playerSceneId,
  );
  return scene ? projectSceneWithoutSync(document, scene) : document;
}

export function createEmptyInitiative(): InitiativeState {
  return { combatants: [], round: 1, currentTurnIndex: 0 };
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
    objects: [],
    tokens: [],
    fog: {
      baseHidden: false,
      strokes: [],
    },
    drawings: [],
    effects: [],
  };
}

function shareDocumentProjection(
  document: TabletopDocument,
): Pick<
  TabletopScene,
  | "world"
  | "background"
  | "grid"
  | "objects"
  | "tokens"
  | "fog"
  | "drawings"
  | "effects"
> {
  return {
    world: document.world,
    background: document.background,
    grid: document.grid,
    objects: document.objects,
    tokens: document.tokens,
    fog: document.fog,
    drawings: document.drawings,
    effects: document.effects,
  };
}

function projectionAlreadyShared(
  scene: TabletopScene,
  document: TabletopDocument,
): boolean {
  return (
    scene.world === document.world &&
    scene.background === document.background &&
    scene.grid === document.grid &&
    scene.objects === document.objects &&
    scene.tokens === document.tokens &&
    scene.fog === document.fog &&
    scene.drawings === document.drawings &&
    scene.effects === document.effects
  );
}

function freezeProjectionInDevelopment(document: TabletopDocument): void {
  if (!import.meta.env.DEV) {
    return;
  }

  Object.freeze(document.tokens);
  Object.freeze(document.objects);
  Object.freeze(document.effects);
  Object.freeze(document.fog);
  Object.freeze(document.fog.strokes);
  Object.freeze(document.drawings);
  Object.freeze(document.scenes);
}

export function syncActiveScene(document: TabletopDocument): TabletopDocument {
  const activeIndex = document.scenes.findIndex(
    (scene) => scene.id === document.activeSceneId,
  );

  if (activeIndex < 0) {
    return document;
  }

  const activeScene = document.scenes[activeIndex];
  if (projectionAlreadyShared(activeScene, document)) {

    return document;
  }

  const scenes = document.scenes.slice();
  scenes[activeIndex] = {
    id: activeScene.id,
    name: activeScene.name,
    ...shareDocumentProjection(document),
  };

  const next = { ...document, scenes };
  freezeProjectionInDevelopment(next);
  return next;
}

export function projectScene(
  document: TabletopDocument,
  sceneId: string,
): TabletopDocument {
  const synchronized = syncActiveScene(document);
  const scene = synchronized.scenes.find(
    (candidate) => candidate.id === sceneId,
  );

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

export function getTabletopStackEntries(
  tabletop: Pick<TabletopDocument, "tokens" | "objects">,
): TabletopStackEntry[] {
  const entries: TabletopStackEntry[] = [
    ...tabletop.objects.map((entity, sourceIndex) => ({
      kind: "object" as const,
      entity,
      order: Number.isFinite(entity.stackOrder)
        ? (entity.stackOrder as number)
        : entity.layer === "above-tokens"
          ? MAX_TOKENS + sourceIndex
          : -MAX_OBJECTS + sourceIndex,
      sourceIndex,
    })),
    ...tabletop.tokens.map((entity, sourceIndex) => ({
      kind: "token" as const,
      entity,
      order: Number.isFinite(entity.stackOrder)
        ? (entity.stackOrder as number)
        : sourceIndex,
      sourceIndex,
    })),
  ];

  return entries.sort((left, right) => {
    if (left.order !== right.order) {
      return left.order - right.order;
    }

const leftBand =
      left.kind === "token"
        ? 1
        : left.entity.layer === "above-tokens"
          ? 2
          : 0;
    const rightBand =
      right.kind === "token"
        ? 1
        : right.entity.layer === "above-tokens"
          ? 2
          : 0;
    return leftBand - rightBand || left.sourceIndex - right.sourceIndex;
  });
}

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
  normalized.objectLibrary = normalizeObjectLibrary(input.objectLibrary);
  normalized.initiative = normalizeInitiative(input.initiative);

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
  const objectLibraryIds = new Set(
    normalized.objectLibrary.map((item) => item.id),
  );
  normalized.scenes = normalized.scenes.map((scene) => ({
    ...scene,
    objects: scene.objects.filter((object) =>
      objectLibraryIds.has(object.libraryId),
    ),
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

  const requestedPlayerSceneId = readOptionalText(input.playerSceneId);
  normalized.playerSceneId = normalized.scenes.some(
    (scene) => scene.id === requestedPlayerSceneId,
  )
    ? requestedPlayerSceneId
    : null;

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
    | "world"
    | "background"
    | "grid"
    | "objects"
    | "tokens"
    | "fog"
    | "drawings"
    | "effects"
  >,
): Pick<
  TabletopScene,
  | "world"
  | "background"
  | "grid"
  | "objects"
  | "tokens"
  | "fog"
  | "drawings"
  | "effects"
> {
  return {
    world: {
      width: WORLD_WIDTH,
      height: WORLD_HEIGHT,
    },
    background: normalizeBackground(input.background, fallback.background),
    grid: normalizeGrid(input.grid, fallback.grid),
    objects: normalizeObjects(input.objects, fallback.objects),
    tokens: normalizeTokens(input.tokens, fallback.tokens),
    fog: normalizeFog(input.fog, fallback.fog),
    drawings: normalizeDrawings(input.drawings, fallback.drawings),
    effects: normalizeEffects(input.effects, fallback.effects),
  };
}

export function normalizeEffect(
  input: unknown,
  index = 0,
  usedIds = new Set<string>(),
): SceneEffect | null {
  if (!isRecord(input) || !isSceneEffectType(input.type)) {
    return null;
  }

  const defaults = EFFECT_DEFAULTS[input.type];
  const normalizedPosition =
    input.position === null
      ? null
      : (normalizePoint(input.position) ??
        (defaults.position ? { ...defaults.position } : null));

  return {
    id: readUniqueId(input.id, `effect-${index + 1}`, usedIds),
    type: input.type,
    enabled: readBoolean(input.enabled, defaults.enabled),
    intensity: readBoundedNumber(input.intensity, defaults.intensity, 0, 1),
    opacity: readBoundedNumber(input.opacity, defaults.opacity, 0, 1),
    color: readColor(input.color, defaults.color),
    position: normalizedPosition,
    radius: readBoundedNumber(
      input.radius,
      defaults.radius,
      0,
      Math.max(WORLD_WIDTH, WORLD_HEIGHT),
    ),
  };
}

export function normalizeEffects(
  input: unknown,
  fallback: SceneEffect[] = [],
): SceneEffect[] {
  if (!Array.isArray(input)) {
    return fallback.map(cloneEffect);
  }

  const usedIds = new Set<string>();
  return input
    .slice(0, MAX_EFFECTS_PER_SCENE)
    .map((effect, index) => normalizeEffect(effect, index, usedIds))
    .filter((effect): effect is SceneEffect => effect !== null);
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
    imageName: imageDataUrl === null ? null : readOptionalText(input.imageName),
    fit: readBackgroundFit(input.fit, fallback.fit),
  };
}

function normalizeGrid(input: unknown, fallback: GridSettings): GridSettings {
  if (!isRecord(input)) {
    return { ...fallback };
  }

  return {
    visible: readBoolean(input.visible, fallback.visible),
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

function normalizeTokens(
  input: unknown,
  fallback: TokenEntity[],
): TokenEntity[] {
  if (!Array.isArray(input)) {
    return fallback.map(cloneToken);
  }

  const usedIds = new Set<string>();
  return input
    .slice(0, MAX_TOKENS)
    .map((token, index) => normalizeToken(token, index, usedIds))
    .filter((token): token is TokenEntity => token !== null);
}

function normalizeObjects(
  input: unknown,
  fallback: ObjectEntity[],
): ObjectEntity[] {
  if (!Array.isArray(input)) {
    return fallback.map(cloneObject);
  }

  const usedIds = new Set<string>();
  return input
    .slice(0, MAX_OBJECTS)
    .map((object, index) => normalizeObject(object, index, usedIds))
    .filter((object): object is ObjectEntity => object !== null);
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

function normalizeInitiative(input: unknown): InitiativeState {
  if (!isRecord(input)) {
    return createEmptyInitiative();
  }

  const usedIds = new Set<string>();
  const combatants = Array.isArray(input.combatants)
    ? input.combatants
        .slice(0, MAX_INITIATIVE_COMBATANTS)
        .map((item, index) => normalizeInitiativeItem(item, index, usedIds))
        .filter((item): item is InitiativeItem => item !== null)
    : [];

  return {
    combatants,
    round: Math.round(
      readBoundedNumber(input.round, 1, 1, MAX_INITIATIVE_ROUND),
    ),
    currentTurnIndex:
      combatants.length === 0
        ? 0
        : Math.round(
            readBoundedNumber(
              input.currentTurnIndex,
              0,
              0,
              combatants.length - 1,
            ),
          ),
  };
}

function normalizeInitiativeItem(
  input: unknown,
  index: number,
  usedIds: Set<string>,
): InitiativeItem | null {
  if (!isRecord(input)) {
    return null;
  }

  const item: InitiativeItem = {
    id: readUniqueId(input.id, `initiative-${index + 1}`, usedIds),
    name: readText(input.name, `Combatente ${index + 1}`),
    score: Math.round(
      readBoundedNumber(
        input.score,
        0,
        -MAX_INITIATIVE_SCORE,
        MAX_INITIATIVE_SCORE,
      ),
    ),
  };

  const tokenId = readOptionalText(input.tokenId);
  if (tokenId) {
    item.tokenId = tokenId;
  }

  const color = readOptionalText(input.color);
  if (color) {
    item.color = readColor(color, "#e7684b");
  }

  if (isRecord(input.hp)) {
    item.hp = {
      current: Math.round(readBoundedNumber(input.hp.current, 0, -9999, 9999)),
      max: Math.round(readBoundedNumber(input.hp.max, 0, 0, 9999)),
    };
  }

  if (Array.isArray(input.conditions)) {
    const conditions = input.conditions
      .slice(0, MAX_INITIATIVE_CONDITIONS)
      .map((condition) => readOptionalText(condition))
      .filter((condition): condition is string => condition !== null);
    if (conditions.length > 0) {
      item.conditions = conditions;
    }
  }

  return item;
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

function normalizeObjectLibrary(input: unknown): ObjectLibraryItem[] {
  if (!Array.isArray(input)) {
    return [];
  }

  const usedIds = new Set<string>();
  return input
    .slice(0, MAX_LIBRARY_ITEMS)
    .map((item, index) => normalizeObjectLibraryItem(item, index, usedIds))
    .filter((item): item is ObjectLibraryItem => item !== null);
}

function normalizeObjectLibraryItem(
  input: unknown,
  index: number,
  usedIds: Set<string>,
): ObjectLibraryItem | null {
  if (!isRecord(input)) {
    return null;
  }

  return {
    id: readUniqueId(input.id, `object-library-${index + 1}`, usedIds),
    name: readText(input.name, `Objeto ${index + 1}`),
    imageDataUrl: readImageDataUrl(input.imageDataUrl),
    defaultWidth: readBoundedNumber(input.defaultWidth, 100, 12, 1_600),
    defaultHeight: readBoundedNumber(input.defaultHeight, 100, 12, 1_000),
    defaultLayer: readObjectLayer(input.defaultLayer, "below-tokens"),
    lockAspectRatio: readBoolean(input.lockAspectRatio, true),
  };
}

function normalizeTokenLibraryItem(
  input: unknown,
  index: number,
  usedIds: Set<string>,
): TokenLibraryItem | null {
  if (!isRecord(input)) {
    return null;
  }

  const imageDataUrl = readImageDataUrl(input.imageDataUrl);

  return {
    id: readUniqueId(input.id, `library-${index + 1}`, usedIds),
    name: readText(input.name, `Token ${index + 1}`),
    imageDataUrl,
    variants: normalizeTokenImageVariants(imageDataUrl, input.variants),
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
  const imageDataUrl = readImageDataUrl(input.imageDataUrl);

  return {
    id,
    name: readText(input.name, `Token ${index + 1}`),
    x: readBoundedNumber(input.x, WORLD_WIDTH / 2, 0, WORLD_WIDTH),
    y: readBoundedNumber(input.y, WORLD_HEIGHT / 2, 0, WORLD_HEIGHT),
    size,
    rotation: normalizeRotation(readFiniteNumber(input.rotation, 0)),
    color: readColor(input.color, "#e7684b"),
    imageDataUrl,
    variants: normalizeTokenImageVariants(imageDataUrl, input.variants),
    visible: readBoolean(input.visible, true),
    locked: readBoolean(input.locked, false),
    opacity: readBoundedNumber(input.opacity, 1, 0.1, 1),
    mirrorX: readBoolean(input.mirrorX, false),
    mirrorY: readBoolean(input.mirrorY, false),
    frame: readTokenFrame(input.frame, "circle"),
    showLabel: readBoolean(input.showLabel, false),
    libraryId: readOptionalText(input.libraryId),
    stackOrder: readBoundedNumber(
      input.stackOrder,
      index,
      MIN_STACK_ORDER,
      MAX_STACK_ORDER,
    ),
  };
}

function normalizeObject(
  input: unknown,
  index: number,
  usedIds: Set<string>,
): ObjectEntity | null {
  if (!isRecord(input)) {
    return null;
  }

  const libraryId = readOptionalText(input.libraryId);
  if (libraryId === null) {
    return null;
  }

  const layer = readObjectLayer(input.layer, "below-tokens");

  return {
    id: readUniqueId(input.id, `object-${index + 1}`, usedIds),
    libraryId,
    name: readText(input.name, `Objeto ${index + 1}`),
    x: readBoundedNumber(input.x, WORLD_WIDTH / 2, 0, WORLD_WIDTH),
    y: readBoundedNumber(input.y, WORLD_HEIGHT / 2, 0, WORLD_HEIGHT),
    width: readBoundedNumber(input.width, 100, 12, WORLD_WIDTH),
    height: readBoundedNumber(input.height, 100, 12, WORLD_HEIGHT),
    rotation: normalizeRotation(readFiniteNumber(input.rotation, 0)),
    visible: readBoolean(input.visible, true),
    locked: readBoolean(input.locked, false),
    opacity: readBoundedNumber(input.opacity, 1, 0.1, 1),
    mirrorX: readBoolean(input.mirrorX, false),
    mirrorY: readBoolean(input.mirrorY, false),
    lockAspectRatio: readBoolean(input.lockAspectRatio, true),
    layer,
    stackOrder: readBoundedNumber(
      input.stackOrder,
      layer === "above-tokens" ? MAX_TOKENS + index : -MAX_OBJECTS + index,
      MIN_STACK_ORDER,
      MAX_STACK_ORDER,
    ),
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

function normalizeDrawings(
  input: unknown,
  fallback: DrawStroke[],
): DrawStroke[] {
  const usedIds = new Set<string>();
  return Array.isArray(input)
    ? input
        .slice(0, MAX_DRAWING_STROKES)
        .map((stroke, index) => normalizeDrawStroke(stroke, index, usedIds))
        .filter((stroke): stroke is DrawStroke => stroke !== null)
    : fallback.map(cloneDrawStroke);
}

function normalizeDrawStroke(
  input: unknown,
  index: number,
  usedIds: Set<string>,
): DrawStroke | null {
  if (!isRecord(input) || !Array.isArray(input.points)) {
    return null;
  }

  const points = input.points
    .slice(0, MAX_POINTS_PER_STROKE)
    .map(normalizePoint)
    .filter((point): point is Point => point !== null);

  if (points.length < 1) {
    return null;
  }

  return {
    id: readUniqueId(input.id, `draw-${index + 1}`, usedIds),
    color: readColor(input.color, DEFAULT_DRAW_COLOR),
    size: readBoundedNumber(input.size, DEFAULT_DRAW_SIZE, 1, 60),
    points,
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
): Pick<
  TabletopScene,
  | "world"
  | "background"
  | "grid"
  | "objects"
  | "tokens"
  | "fog"
  | "drawings"
  | "effects"
> {
  return {
    world: { ...document.world },
    background: { ...document.background },
    grid: { ...document.grid },
    objects: document.objects.map(cloneObject),
    tokens: document.tokens.map(cloneToken),
    fog: cloneFog(document.fog),
    drawings: document.drawings.map(cloneDrawStroke),
    effects: document.effects.map(cloneEffect),
  };
}

function cloneSceneProjection(
  scene: TabletopScene,
): Pick<
  TabletopScene,
  | "world"
  | "background"
  | "grid"
  | "objects"
  | "tokens"
  | "fog"
  | "drawings"
  | "effects"
> {
  return {
    world: { ...scene.world },
    background: { ...scene.background },
    grid: { ...scene.grid },
    objects: scene.objects.map(cloneObject),
    tokens: scene.tokens.map(cloneToken),
    fog: cloneFog(scene.fog),
    drawings: scene.drawings.map(cloneDrawStroke),
    effects: scene.effects.map(cloneEffect),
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

function cloneObject(object: ObjectEntity): ObjectEntity {
  return { ...object };
}

function cloneEffect(effect: SceneEffect): SceneEffect {
  return {
    ...effect,
    position: effect.position ? { ...effect.position } : null,
  };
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

function cloneDrawStroke(stroke: DrawStroke): DrawStroke {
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
  if (typeof value === "string" && /^#[\da-f]{6}$/i.test(value.trim())) {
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

function readObjectLayer(value: unknown, fallback: ObjectLayer): ObjectLayer {
  return value === "below-tokens" || value === "above-tokens"
    ? value
    : fallback;
}

function readFogShape(value: unknown, fallback: FogShape): FogShape {
  return value === "brush" || value === "rectangle" || value === "ellipse"
    ? value
    : fallback;
}

function isSceneEffectType(value: unknown): value is SceneEffectType {
  return (
    value === "fire" ||
    value === "rain" ||
    value === "snow" ||
    value === "smoke" ||
    value === "sparkle" ||
    value === "light" ||
    value === "embers" ||
    value === "fireflies" ||
    value === "dust" ||
    value === "leaves" ||
    value === "bubbles" ||
    value === "lightning" ||
    value === "aurora" ||
    value === "portal" ||
    value === "ripple" ||
    value === "bats"
  );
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

function normalizeTokenImageVariants(
  imageDataUrl: string | null,
  value: unknown,
): string[] {
  const variants: string[] = [];
  const seen = new Set<string>();

  if (Array.isArray(value)) {
    for (const item of value) {
      const variant = readImageDataUrl(
        typeof item === "string" ? item.trim() : item,
      );
      if (variant !== null && !seen.has(variant)) {
        variants.push(variant);
        seen.add(variant);
      }
    }
  }

  if (imageDataUrl !== null && !seen.has(imageDataUrl)) {
    variants.unshift(imageDataUrl);
  }

  if (variants.length <= MAX_TOKEN_IMAGE_VARIANTS) {
    return variants;
  }

  const activeVariantIndex =
    imageDataUrl === null ? -1 : variants.indexOf(imageDataUrl);
  if (
    imageDataUrl !== null &&
    activeVariantIndex >= MAX_TOKEN_IMAGE_VARIANTS
  ) {
    return [
      ...variants.slice(0, MAX_TOKEN_IMAGE_VARIANTS - 1),
      imageDataUrl,
    ];
  }

  return variants.slice(0, MAX_TOKEN_IMAGE_VARIANTS);
}
