export type Tool =
  | "select"
  | "pan"
  | "token"
  | "object"
  | "fog-hide"
  | "fog-reveal"
  | "draw"
  | "measure"
  | "measure-area"
  | "template"
  | "door";

export type BackgroundFit = "cover" | "contain" | "stretch";
export type TokenFrame = "circle" | "square" | "none";
export type ObjectLayer = "below-tokens" | "above-tokens";
export type FogShape = "brush" | "rectangle" | "ellipse";
export type AreaTemplateShape = "cone" | "circle" | "line" | "square";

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
  pe?: { current: number; max: number };
  san?: { current: number; max: number };
  pd?: { current: number; max: number };
  hpHiddenFromPlayers?: boolean;
  groupId?: string;
  creatureId?: string;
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

export interface AreaTemplate {
  id: string;
  shape: AreaTemplateShape;
  points: Point[];
  color: string;
  size: number;
}

export interface DoorMarker {
  id: string;
  points: Point[];
  open: boolean;
}

export interface SceneLighting {
  darkness: number;
  color: string;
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

export type AudioTrackKind = "music" | "sfx";

export interface AudioLibraryItem {
  id: string;
  name: string;
  kind: AudioTrackKind;
  url: string | null;
  blobId: string | null;
  volume: number;
  loop: boolean;
}

export interface SceneAudio {
  trackId: string | null;
  volume: number;
  playlist: string[];
  shuffle: boolean;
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
    exploration: boolean;
    explored: FogStroke[];
  };
  drawings: DrawStroke[];
  templates: AreaTemplate[];
  doors: DoorMarker[];
  lighting: SceneLighting;
  audio: SceneAudio;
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
  creatureId?: string;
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
    exploration: boolean;
    explored: FogStroke[];
  };
  drawings: DrawStroke[];
  templates: AreaTemplate[];
  doors: DoorMarker[];
  lighting: SceneLighting;
  audio: SceneAudio;
  scenes: TabletopScene[];
  activeSceneId: string;
  tokenLibrary: TokenLibraryItem[];
  objectLibrary: ObjectLibraryItem[];
  audioLibrary: AudioLibraryItem[];
  updatedAt: string;
  initiative: InitiativeState;
  playerSceneId: string | null;
}

export type SceneProjection = Pick<
  TabletopScene,
  | "world"
  | "background"
  | "grid"
  | "objects"
  | "tokens"
  | "fog"
  | "drawings"
  | "templates"
  | "doors"
  | "lighting"
  | "audio"
>;

export const WORLD_WIDTH = 1600 as const;
export const WORLD_HEIGHT = 1000 as const;
export const MAX_TOKEN_IMAGE_VARIANTS = 9;
export const MAX_INITIATIVE_COMBATANTS = 200;
export const MAX_INITIATIVE_CONDITIONS = 20;
export const MAX_INITIATIVE_ROUND = 9999;
export const MAX_INITIATIVE_SCORE = 999;
export const MAX_TOKEN_CONDITIONS = 20;
export const MAX_TOKEN_HP = 99_999;
export const MAX_AREA_TEMPLATES = 100;
export const MAX_DOORS = 100;
export const DOOR_FOG_PADDING = 24;
export const NIGHT_DARKNESS = 0.72;

const DEFAULT_BACKGROUND: BackgroundSettings = {
  color: "#1a1a21",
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

const DEFAULT_LIGHTING: SceneLighting = {
  darkness: 0,
  color: "#05050a",
};

const DEFAULT_SCENE_AUDIO: SceneAudio = {
  trackId: null,
  volume: 1,
  playlist: [],
  shuffle: false,
};

const MAX_PLAYLIST_TRACKS = 50;

const MAX_TOKENS = 1_000;
const MAX_OBJECTS = 2_000;
const MAX_SCENES = 200;
const MAX_LIBRARY_ITEMS = 1_000;
const MAX_AUDIO_LIBRARY_ITEMS = 200;
const MAX_FOG_STROKES = 5_000;
const MAX_DRAWING_STROKES = 5_000;
const DEFAULT_TEMPLATE_COLOR = "#9fb4cc";
const MAX_POINTS_PER_STROKE = 20_000;
const MAX_TEXT_LENGTH = 160;
const MIN_STACK_ORDER = -1_000_000_000;
const MAX_STACK_ORDER = 1_000_000_000;
const DEFAULT_DRAW_COLOR = "#e2483d";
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
    audioLibrary: [],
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
      exploration: false,
      explored: [],
    },
    drawings: [],
    templates: [],
    doors: [],
    lighting: { ...DEFAULT_LIGHTING },
    audio: { ...DEFAULT_SCENE_AUDIO },
  };
}

function shareDocumentProjection(
  document: TabletopDocument,
): SceneProjection {
  return {
    world: document.world,
    background: document.background,
    grid: document.grid,
    objects: document.objects,
    tokens: document.tokens,
    fog: document.fog,
    drawings: document.drawings,
    templates: document.templates,
    doors: document.doors,
    lighting: document.lighting,
    audio: document.audio,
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
    scene.templates === document.templates &&
    scene.doors === document.doors &&
    scene.lighting === document.lighting &&
    scene.audio === document.audio
  );
}

function freezeProjectionInDevelopment(document: TabletopDocument): void {
  if (!import.meta.env.DEV) {
    return;
  }

  Object.freeze(document.tokens);
  Object.freeze(document.objects);
  Object.freeze(document.fog);
  Object.freeze(document.fog.strokes);
  Object.freeze(document.fog.explored);
  Object.freeze(document.drawings);
  Object.freeze(document.templates);
  Object.freeze(document.doors);
  Object.freeze(document.lighting);
  Object.freeze(document.audio);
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
  normalized.audioLibrary = normalizeAudioLibrary(input.audioLibrary);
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
  const musicLibraryIds = new Set(
    normalized.audioLibrary
      .filter((item) => item.kind === "music")
      .map((item) => item.id),
  );
  const audioLibraryIds = new Set(
    normalized.audioLibrary.map((item) => item.id),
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
    audio: sanitizeSceneAudioReferences(scene.audio, audioLibraryIds, musicLibraryIds),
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
  fallback: SceneProjection,
): SceneProjection {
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
    templates: normalizeTemplates(input.templates, fallback.templates),
    doors: normalizeDoors(input.doors, fallback.doors),
    lighting: normalizeLighting(input.lighting, fallback.lighting),
    audio: normalizeSceneAudio(input.audio, fallback.audio),
  };
}

function normalizeSceneAudio(
  input: unknown,
  fallback: SceneAudio,
): SceneAudio {
  if (!isRecord(input)) {
    return cloneSceneAudio(fallback);
  }

  return {
    trackId: readOptionalText(input.trackId),
    volume: readBoundedNumber(input.volume, fallback.volume, 0, 1),
    playlist: readAudioPlaylist(input.playlist),
    shuffle: readBoolean(input.shuffle, fallback.shuffle),
  };
}

function readAudioPlaylist(input: unknown): string[] {
  if (!Array.isArray(input)) {
    return [];
  }

  const seen = new Set<string>();
  const result: string[] = [];
  for (const entry of input) {
    if (typeof entry !== "string") continue;
    const trimmed = entry.trim();
    if (trimmed.length === 0 || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
    if (result.length >= MAX_PLAYLIST_TRACKS) break;
  }
  return result;
}

function cloneSceneAudio(audio: SceneAudio): SceneAudio {
  return { ...audio, playlist: [...audio.playlist] };
}

function sanitizeSceneAudioReferences(
  audio: SceneAudio,
  audioLibraryIds: Set<string>,
  musicLibraryIds: Set<string>,
): SceneAudio {
  const trackId =
    audio.trackId === null || audioLibraryIds.has(audio.trackId)
      ? audio.trackId
      : null;
  const playlist = audio.playlist.filter((id) => musicLibraryIds.has(id));

  if (trackId === audio.trackId && playlist.length === audio.playlist.length) {
    return audio;
  }
  return { ...audio, trackId, playlist };
}

function normalizeAudioLibrary(input: unknown): AudioLibraryItem[] {
  if (!Array.isArray(input)) {
    return [];
  }

  const usedIds = new Set<string>();
  return input
    .slice(0, MAX_AUDIO_LIBRARY_ITEMS)
    .map((item, index) => normalizeAudioLibraryItem(item, index, usedIds))
    .filter((item): item is AudioLibraryItem => item !== null);
}

function normalizeAudioLibraryItem(
  input: unknown,
  index: number,
  usedIds: Set<string>,
): AudioLibraryItem | null {
  if (!isRecord(input)) {
    return null;
  }

  const url = readAudioUrl(input.url);
  const blobId = readOptionalText(input.blobId);
  if (url === null && blobId === null) {
    return null;
  }

  const kind = input.kind === "sfx" ? "sfx" : "music";

  return {
    id: readUniqueId(input.id, `audio-${index + 1}`, usedIds),
    name: readText(input.name, `Áudio ${index + 1}`),
    kind,
    url,
    blobId: url === null ? blobId : null,
    volume: readBoundedNumber(input.volume, 1, 0, 1),
    loop: readBoolean(input.loop, kind === "music"),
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

  const exploredIds = new Set<string>();
  const explored = Array.isArray(input.explored)
    ? input.explored
        .slice(0, MAX_FOG_STROKES)
        .map((stroke, index) =>
          normalizeFogStroke(stroke, index, exploredIds),
        )
        .filter(
          (stroke): stroke is FogStroke =>
            stroke !== null && stroke.mode === "reveal",
        )
    : fallback.explored.map(cloneFogStroke);

  return {
    baseHidden: readBoolean(input.baseHidden, fallback.baseHidden),
    strokes,
    exploration: readBoolean(input.exploration, fallback.exploration),
    explored,
  };
}

function normalizeLighting(
  input: unknown,
  fallback: SceneLighting,
): SceneLighting {
  if (!isRecord(input)) {
    return { ...fallback };
  }

  return {
    darkness: readBoundedNumber(input.darkness, fallback.darkness, 0, 1),
    color: readColor(input.color, fallback.color),
  };
}

function normalizeTemplates(
  input: unknown,
  fallback: AreaTemplate[],
): AreaTemplate[] {
  if (!Array.isArray(input)) {
    return fallback.map(cloneAreaTemplate);
  }

  const usedIds = new Set<string>();
  return input
    .slice(0, MAX_AREA_TEMPLATES)
    .map((template, index) => normalizeTemplate(template, index, usedIds))
    .filter((template): template is AreaTemplate => template !== null);
}

function normalizeTemplate(
  input: unknown,
  index: number,
  usedIds: Set<string>,
): AreaTemplate | null {
  if (!isRecord(input) || !Array.isArray(input.points)) {
    return null;
  }

  const points = input.points
    .slice(0, 2)
    .map(normalizePoint)
    .filter((point): point is Point => point !== null);

  if (points.length < 2) {
    return null;
  }

  return {
    id: readUniqueId(input.id, `template-${index + 1}`, usedIds),
    shape: readTemplateShape(input.shape, "circle"),
    points,
    color: readColor(input.color, DEFAULT_TEMPLATE_COLOR),
    size: readBoundedNumber(input.size, 50, 1, 800),
  };
}

function normalizeDoors(
  input: unknown,
  fallback: DoorMarker[],
): DoorMarker[] {
  if (!Array.isArray(input)) {
    return fallback.map(cloneDoor);
  }

  const usedIds = new Set<string>();
  return input
    .slice(0, MAX_DOORS)
    .map((door, index) => normalizeDoor(door, index, usedIds))
    .filter((door): door is DoorMarker => door !== null);
}

function normalizeDoor(
  input: unknown,
  index: number,
  usedIds: Set<string>,
): DoorMarker | null {
  if (!isRecord(input) || !Array.isArray(input.points)) {
    return null;
  }

  const points = input.points
    .slice(0, 2)
    .map(normalizePoint)
    .filter((point): point is Point => point !== null);

  if (points.length < 2) {
    return null;
  }

  return {
    id: readUniqueId(input.id, `door-${index + 1}`, usedIds),
    points,
    open: readBoolean(input.open, false),
  };
}

export function computeDoorFogBounds(
  points: Point[],
  padding = DOOR_FOG_PADDING,
): [Point, Point] {
  const [start, end] = points;
  const minX = Math.min(start.x, end.x) - padding;
  const minY = Math.min(start.y, end.y) - padding;
  const maxX = Math.max(start.x, end.x) + padding;
  const maxY = Math.max(start.y, end.y) + padding;
  return [
    { x: clamp(minX, 0, WORLD_WIDTH), y: clamp(minY, 0, WORLD_HEIGHT) },
    { x: clamp(maxX, 0, WORLD_WIDTH), y: clamp(maxY, 0, WORLD_HEIGHT) },
  ];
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
    item.color = readColor(color, "#ffb02e");
  }

  if (isRecord(input.hp)) {
    item.hp = {
      current: Math.round(readBoundedNumber(input.hp.current, 0, -9999, 9999)),
      max: Math.round(readBoundedNumber(input.hp.max, 0, 0, 9999)),
    };
  }

  const conditions = normalizeConditionIds(input.conditions).slice(
    0,
    MAX_INITIATIVE_CONDITIONS,
  );
  if (conditions.length > 0) {
    item.conditions = conditions;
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
  const creatureId = readOptionalText(input.creatureId);

  return {
    id: readUniqueId(input.id, `library-${index + 1}`, usedIds),
    name: readText(input.name, `Token ${index + 1}`),
    ...(creatureId !== null ? { creatureId } : {}),
    imageDataUrl,
    variants: normalizeTokenImageVariants(imageDataUrl, input.variants),
    color: readColor(input.color, "#ffb02e"),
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

  const token: TokenEntity = {
    id,
    name: readText(input.name, `Token ${index + 1}`),
    x: readBoundedNumber(input.x, WORLD_WIDTH / 2, 0, WORLD_WIDTH),
    y: readBoundedNumber(input.y, WORLD_HEIGHT / 2, 0, WORLD_HEIGHT),
    size,
    rotation: normalizeRotation(readFiniteNumber(input.rotation, 0)),
    color: readColor(input.color, "#ffb02e"),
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

  if (isRecord(input.hp)) {
    token.hp = {
      current: Math.round(
        readBoundedNumber(input.hp.current, 0, -MAX_TOKEN_HP, MAX_TOKEN_HP),
      ),
      max: Math.round(readBoundedNumber(input.hp.max, 0, 0, MAX_TOKEN_HP)),
    };
  }

  if (isRecord(input.pe)) {
    token.pe = {
      current: Math.round(
        readBoundedNumber(input.pe.current, 0, -MAX_TOKEN_HP, MAX_TOKEN_HP),
      ),
      max: Math.round(readBoundedNumber(input.pe.max, 0, 0, MAX_TOKEN_HP)),
    };
  }

  if (isRecord(input.san)) {
    token.san = {
      current: Math.round(
        readBoundedNumber(input.san.current, 0, -MAX_TOKEN_HP, MAX_TOKEN_HP),
      ),
      max: Math.round(readBoundedNumber(input.san.max, 0, 0, MAX_TOKEN_HP)),
    };
  }

  if (isRecord(input.pd)) {
    token.pd = {
      current: Math.round(
        readBoundedNumber(input.pd.current, 0, -MAX_TOKEN_HP, MAX_TOKEN_HP),
      ),
      max: Math.round(readBoundedNumber(input.pd.max, 0, 0, MAX_TOKEN_HP)),
    };
  }

  if (readBoolean(input.hpHiddenFromPlayers, false)) {
    token.hpHiddenFromPlayers = true;
  }

  const groupId = readOptionalText(input.groupId);
  if (groupId !== null) {
    token.groupId = groupId;
  }

  const creatureId = readOptionalText(input.creatureId);
  if (creatureId !== null) {
    token.creatureId = creatureId;
  }

  const conditions = normalizeConditionIds(input.conditions);
  if (conditions.length > 0) {
    token.conditions = conditions;
  }

  return token;
}

function normalizeConditionIds(input: unknown): string[] {
  if (!Array.isArray(input)) {
    return [];
  }

  const seen = new Set<string>();
  const conditions: string[] = [];
  for (const entry of input) {
    const condition = readOptionalText(entry);
    if (condition === null || seen.has(condition)) continue;
    seen.add(condition);
    conditions.push(condition);
    if (conditions.length >= MAX_TOKEN_CONDITIONS) break;
  }
  return conditions;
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
): SceneProjection {
  return {
    world: { ...document.world },
    background: { ...document.background },
    grid: { ...document.grid },
    objects: document.objects.map(cloneObject),
    tokens: document.tokens.map(cloneToken),
    fog: cloneFog(document.fog),
    drawings: document.drawings.map(cloneDrawStroke),
    templates: document.templates.map(cloneAreaTemplate),
    doors: document.doors.map(cloneDoor),
    lighting: { ...document.lighting },
    audio: cloneSceneAudio(document.audio),
  };
}

function cloneSceneProjection(scene: TabletopScene): SceneProjection {
  return {
    world: { ...scene.world },
    background: { ...scene.background },
    grid: { ...scene.grid },
    objects: scene.objects.map(cloneObject),
    tokens: scene.tokens.map(cloneToken),
    fog: cloneFog(scene.fog),
    drawings: scene.drawings.map(cloneDrawStroke),
    templates: scene.templates.map(cloneAreaTemplate),
    doors: scene.doors.map(cloneDoor),
    lighting: { ...scene.lighting },
    audio: cloneSceneAudio(scene.audio),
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
  const clone: TokenEntity = { ...token, variants: [...token.variants] };
  if (token.hp) {
    clone.hp = { ...token.hp };
  }
  if (token.pe) {
    clone.pe = { ...token.pe };
  }
  if (token.conditions) {
    clone.conditions = [...token.conditions];
  }
  return clone;
}

function cloneObject(object: ObjectEntity): ObjectEntity {
  return { ...object };
}

function cloneFog(fog: TabletopScene["fog"]): TabletopScene["fog"] {
  return {
    baseHidden: fog.baseHidden,
    strokes: fog.strokes.map(cloneFogStroke),
    exploration: fog.exploration,
    explored: fog.explored.map(cloneFogStroke),
  };
}

function cloneAreaTemplate(template: AreaTemplate): AreaTemplate {
  return {
    ...template,
    points: template.points.map((point) => ({ ...point })),
  };
}

function cloneDoor(door: DoorMarker): DoorMarker {
  return {
    ...door,
    points: door.points.map((point) => ({ ...point })),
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

function readAudioUrl(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 2_048) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? parsed.href
      : null;
  } catch {
    return null;
  }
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

function readTemplateShape(
  value: unknown,
  fallback: AreaTemplateShape,
): AreaTemplateShape {
  return value === "cone" ||
    value === "circle" ||
    value === "line" ||
    value === "square"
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
