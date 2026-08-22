import type {
  AreaTemplate,
  DoorMarker,
  DrawStroke,
  FogStroke,
  ObjectEntity,
  TabletopDocument,
  TabletopScene,
  TokenEntity,
} from "../model";
import {
  diffTabletopChangeSet,
  sceneTabletopChangeSet,
  type TabletopChangeSet,
} from "../stores/persistenceChange";

type Direction = "forward" | "backward";

interface PatchTokenCommand {
  kind: "patch-token";
  sceneId: string;
  tokenId: string;
  before: Partial<TokenEntity>;
  after: Partial<TokenEntity>;
}

interface PatchObjectCommand {
  kind: "patch-object";
  sceneId: string;
  objectId: string;
  before: Partial<ObjectEntity>;
  after: Partial<ObjectEntity>;
}

interface AppendFogStrokeCommand {
  kind: "append-fog-stroke";
  sceneId: string;
  stroke: FogStroke;
  index: number;
}

interface ReplaceFogCommand {
  kind: "replace-fog";
  sceneId: string;
  before: TabletopScene["fog"];
  after: TabletopScene["fog"];
}

interface AppendDrawStrokeCommand {
  kind: "append-draw-stroke";
  sceneId: string;
  stroke: DrawStroke;
  index: number;
}

interface ReplaceDrawingsCommand {
  kind: "replace-drawings";
  sceneId: string;
  before: DrawStroke[];
  after: DrawStroke[];
}

interface ReplaceTemplatesCommand {
  kind: "replace-templates";
  sceneId: string;
  before: AreaTemplate[];
  after: AreaTemplate[];
}

interface ReplaceDoorsCommand {
  kind: "replace-doors";
  sceneId: string;
  before: DoorMarker[];
  after: DoorMarker[];
}

interface StructuralSceneChange {
  sceneId: string;
  before: TabletopScene | null;
  after: TabletopScene | null;
}

type DocumentMetadata = Pick<
  TabletopDocument,
  | "version"
  | "title"
  | "activeSceneId"
  | "tokenLibrary"
  | "objectLibrary"
  | "audioLibrary"
>;

interface StructuralCommand {
  kind: "structural";
  before: Partial<DocumentMetadata>;
  after: Partial<DocumentMetadata>;
  scenes: StructuralSceneChange[];
  beforeSceneOrder: string[];
  afterSceneOrder: string[];
}

export type ReversibleDocumentCommand =
  | PatchTokenCommand
  | PatchObjectCommand
  | AppendFogStrokeCommand
  | ReplaceFogCommand
  | AppendDrawStrokeCommand
  | ReplaceDrawingsCommand
  | ReplaceTemplatesCommand
  | ReplaceDoorsCommand
  | StructuralCommand;

const POSITION_KEYS = ["x", "y"];

export function isPositionOnlyCommand(
  command: ReversibleDocumentCommand,
): boolean {
  if (command.kind !== "patch-token" && command.kind !== "patch-object") {
    return false;
  }
  const keys = new Set([
    ...Object.keys(command.before),
    ...Object.keys(command.after),
  ]);
  return (
    keys.size > 0 && [...keys].every((key) => POSITION_KEYS.includes(key))
  );
}

const METADATA_KEYS: Array<keyof DocumentMetadata> = [
  "version",
  "title",
  "activeSceneId",
  "tokenLibrary",
  "objectLibrary",
  "audioLibrary",
];

function activeScene(document: TabletopDocument): TabletopScene | null {
  return (
    document.scenes.find((scene) => scene.id === document.activeSceneId) ?? null
  );
}

function projectCanonicalActiveScene(
  document: TabletopDocument,
): TabletopDocument {
  const scene = activeScene(document);
  if (!scene) return document;

  if (
    document.world === scene.world &&
    document.background === scene.background &&
    document.grid === scene.grid &&
    document.objects === scene.objects &&
    document.tokens === scene.tokens &&
    document.fog === scene.fog &&
    document.drawings === scene.drawings &&
    document.templates === scene.templates &&
    document.doors === scene.doors &&
    document.lighting === scene.lighting &&
    document.audio === scene.audio
  ) {
    return document;
  }

  return {
    ...document,
    world: scene.world,
    background: scene.background,
    grid: scene.grid,
    objects: scene.objects,
    tokens: scene.tokens,
    fog: scene.fog,
    drawings: scene.drawings,
    templates: scene.templates,
    doors: scene.doors,
    lighting: scene.lighting,
    audio: scene.audio,
  };
}

function replaceScene(
  document: TabletopDocument,
  sceneId: string,
  update: (scene: TabletopScene) => TabletopScene,
): TabletopDocument {
  const index = document.scenes.findIndex((scene) => scene.id === sceneId);
  if (index < 0) return document;

  const currentScene = document.scenes[index];
  const nextScene = update(currentScene);
  if (nextScene === currentScene) return document;

  const scenes = document.scenes.slice();
  scenes[index] = nextScene;
  return projectCanonicalActiveScene({ ...document, scenes });
}

function patchValues<T extends object>(
  source: T,
  patch: Partial<T>,
): { before: Partial<T>; after: Partial<T> } | null {
  const before: Partial<T> = {};
  const after: Partial<T> = {};
  let changed = false;

  for (const rawKey of Object.keys(patch) as Array<keyof T>) {
    const nextValue = patch[rawKey];
    if (Object.is(source[rawKey], nextValue)) continue;
    before[rawKey] = source[rawKey];
    after[rawKey] = nextValue;
    changed = true;
  }

  return changed ? { before, after } : null;
}

export function createPatchTokenCommand(
  document: TabletopDocument,
  sceneId: string,
  tokenId: string,
  patch: Partial<TokenEntity>,
): ReversibleDocumentCommand | null {
  const token = document.scenes
    .find((scene) => scene.id === sceneId)
    ?.tokens.find((candidate) => candidate.id === tokenId);
  if (!token) return null;

  const values = patchValues(token, patch);
  return values
    ? { kind: "patch-token", sceneId, tokenId, ...values }
    : null;
}

export function createPatchObjectCommand(
  document: TabletopDocument,
  sceneId: string,
  objectId: string,
  patch: Partial<ObjectEntity>,
): ReversibleDocumentCommand | null {
  const object = document.scenes
    .find((scene) => scene.id === sceneId)
    ?.objects.find((candidate) => candidate.id === objectId);
  if (!object) return null;

  const values = patchValues(object, patch);
  return values
    ? { kind: "patch-object", sceneId, objectId, ...values }
    : null;
}

export function createAppendFogStrokeCommand(
  document: TabletopDocument,
  sceneId: string,
  stroke: FogStroke,
): ReversibleDocumentCommand | null {
  const scene = document.scenes.find((candidate) => candidate.id === sceneId);
  if (!scene || scene.fog.strokes.some((item) => item.id === stroke.id)) {
    return null;
  }
  return {
    kind: "append-fog-stroke",
    sceneId,
    stroke,
    index: scene.fog.strokes.length,
  };
}

export function createReplaceFogCommand(
  document: TabletopDocument,
  sceneId: string,
  fog: TabletopScene["fog"],
): ReversibleDocumentCommand | null {
  const scene = document.scenes.find((candidate) => candidate.id === sceneId);
  if (!scene || scene.fog === fog) return null;
  return { kind: "replace-fog", sceneId, before: scene.fog, after: fog };
}

export function createAppendDrawStrokeCommand(
  document: TabletopDocument,
  sceneId: string,
  stroke: DrawStroke,
): ReversibleDocumentCommand | null {
  const scene = document.scenes.find((candidate) => candidate.id === sceneId);
  if (!scene || scene.drawings.some((item) => item.id === stroke.id)) {
    return null;
  }
  return {
    kind: "append-draw-stroke",
    sceneId,
    stroke,
    index: scene.drawings.length,
  };
}

export function createReplaceDrawingsCommand(
  document: TabletopDocument,
  sceneId: string,
  drawings: DrawStroke[],
): ReversibleDocumentCommand | null {
  const scene = document.scenes.find((candidate) => candidate.id === sceneId);
  if (!scene || scene.drawings === drawings) return null;
  return {
    kind: "replace-drawings",
    sceneId,
    before: scene.drawings,
    after: drawings,
  };
}

export function createReplaceTemplatesCommand(
  document: TabletopDocument,
  sceneId: string,
  templates: AreaTemplate[],
): ReversibleDocumentCommand | null {
  const scene = document.scenes.find((candidate) => candidate.id === sceneId);
  if (!scene || scene.templates === templates) return null;
  return {
    kind: "replace-templates",
    sceneId,
    before: scene.templates,
    after: templates,
  };
}

export function createReplaceDoorsCommand(
  document: TabletopDocument,
  sceneId: string,
  doors: DoorMarker[],
): ReversibleDocumentCommand | null {
  const scene = document.scenes.find((candidate) => candidate.id === sceneId);
  if (!scene || scene.doors === doors) return null;
  return {
    kind: "replace-doors",
    sceneId,
    before: scene.doors,
    after: doors,
  };
}

export function createStructuralCommand(
  beforeDocument: TabletopDocument,
  afterDocument: TabletopDocument,
): ReversibleDocumentCommand | null {
  const before: Partial<DocumentMetadata> = {};
  const after: Partial<DocumentMetadata> = {};
  let changed = false;

  for (const key of METADATA_KEYS) {
    if (Object.is(beforeDocument[key], afterDocument[key])) continue;
    (before as Record<string, unknown>)[key] = beforeDocument[key];
    (after as Record<string, unknown>)[key] = afterDocument[key];
    changed = true;
  }

  const beforeScenes = new Map(
    beforeDocument.scenes.map((scene) => [scene.id, scene]),
  );
  const afterScenes = new Map(
    afterDocument.scenes.map((scene) => [scene.id, scene]),
  );
  const sceneIds = new Set([...beforeScenes.keys(), ...afterScenes.keys()]);
  const scenes: StructuralSceneChange[] = [];
  for (const sceneId of sceneIds) {
    const beforeScene = beforeScenes.get(sceneId) ?? null;
    const afterScene = afterScenes.get(sceneId) ?? null;
    if (beforeScene === afterScene) continue;
    scenes.push({ sceneId, before: beforeScene, after: afterScene });
    changed = true;
  }

  const beforeSceneOrder = beforeDocument.scenes.map((scene) => scene.id);
  const afterSceneOrder = afterDocument.scenes.map((scene) => scene.id);
  if (
    beforeSceneOrder.length !== afterSceneOrder.length ||
    beforeSceneOrder.some((sceneId, index) => sceneId !== afterSceneOrder[index])
  ) {
    changed = true;
  }

  return changed
    ? {
        kind: "structural",
        before,
        after,
        scenes,
        beforeSceneOrder,
        afterSceneOrder,
      }
    : null;
}

function applyEntityPatch<T extends { id: string }>(
  entities: T[],
  entityId: string,
  values: Partial<T>,
): T[] {
  const index = entities.findIndex((entity) => entity.id === entityId);
  if (index < 0) return entities;
  const next = entities.slice();
  next[index] = { ...entities[index], ...values };
  return next;
}

function applyStructuralCommand(
  document: TabletopDocument,
  command: StructuralCommand,
  direction: Direction,
): TabletopDocument {
  const metadata = direction === "forward" ? command.after : command.before;
  const order =
    direction === "forward"
      ? command.afterSceneOrder
      : command.beforeSceneOrder;
  const replacements = new Map(
    command.scenes.map((change) => [
      change.sceneId,
      direction === "forward" ? change.after : change.before,
    ]),
  );
  const scenesById = new Map(document.scenes.map((scene) => [scene.id, scene]));

  for (const [sceneId, scene] of replacements) {
    if (scene) scenesById.set(sceneId, scene);
    else scenesById.delete(sceneId);
  }

  const scenes: TabletopScene[] = [];
  for (const sceneId of order) {
    const scene = scenesById.get(sceneId);
    if (scene) scenes.push(scene);
  }

  for (const scene of document.scenes) {
    if (!order.includes(scene.id) && !replacements.has(scene.id)) {
      scenes.push(scene);
    }
  }

  return projectCanonicalActiveScene({ ...document, ...metadata, scenes });
}

export function applyDocumentCommand(
  document: TabletopDocument,
  command: ReversibleDocumentCommand,
  direction: Direction = "forward",
): TabletopDocument {
  if (command.kind === "structural") {
    return applyStructuralCommand(document, command, direction);
  }

  if (command.kind === "patch-token") {
    const values = direction === "forward" ? command.after : command.before;
    return replaceScene(document, command.sceneId, (scene) => {
      const tokens = applyEntityPatch(scene.tokens, command.tokenId, values);
      return tokens === scene.tokens ? scene : { ...scene, tokens };
    });
  }

  if (command.kind === "patch-object") {
    const values = direction === "forward" ? command.after : command.before;
    return replaceScene(document, command.sceneId, (scene) => {
      const objects = applyEntityPatch(scene.objects, command.objectId, values);
      return objects === scene.objects ? scene : { ...scene, objects };
    });
  }

  if (command.kind === "replace-fog") {
    const fog = direction === "forward" ? command.after : command.before;
    return replaceScene(document, command.sceneId, (scene) =>
      scene.fog === fog ? scene : { ...scene, fog },
    );
  }

  if (command.kind === "replace-drawings") {
    const drawings = direction === "forward" ? command.after : command.before;
    return replaceScene(document, command.sceneId, (scene) =>
      scene.drawings === drawings ? scene : { ...scene, drawings },
    );
  }

  if (command.kind === "replace-templates") {
    const templates = direction === "forward" ? command.after : command.before;
    return replaceScene(document, command.sceneId, (scene) =>
      scene.templates === templates ? scene : { ...scene, templates },
    );
  }

  if (command.kind === "replace-doors") {
    const doors = direction === "forward" ? command.after : command.before;
    return replaceScene(document, command.sceneId, (scene) =>
      scene.doors === doors ? scene : { ...scene, doors },
    );
  }

  if (command.kind === "append-draw-stroke") {
    return replaceScene(document, command.sceneId, (scene) => {
      const currentIndex = scene.drawings.findIndex(
        (stroke) => stroke.id === command.stroke.id,
      );
      if (direction === "backward") {
        if (currentIndex < 0) return scene;
        return {
          ...scene,
          drawings: scene.drawings.filter(
            (stroke) => stroke.id !== command.stroke.id,
          ),
        };
      }
      if (currentIndex >= 0) return scene;

      const drawings = scene.drawings.slice();
      drawings.splice(
        Math.min(command.index, drawings.length),
        0,
        command.stroke,
      );
      return { ...scene, drawings };
    });
  }

  return replaceScene(document, command.sceneId, (scene) => {
    const currentIndex = scene.fog.strokes.findIndex(
      (stroke) => stroke.id === command.stroke.id,
    );
    if (direction === "backward") {
      if (currentIndex < 0) return scene;
      return {
        ...scene,
        fog: {
          ...scene.fog,
          strokes: scene.fog.strokes.filter(
            (stroke) => stroke.id !== command.stroke.id,
          ),
        },
      };
    }
    if (currentIndex >= 0) return scene;

    const strokes = scene.fog.strokes.slice();
    strokes.splice(Math.min(command.index, strokes.length), 0, command.stroke);
    return { ...scene, fog: { ...scene.fog, strokes } };
  });
}

export function changeSetForCommand(
  before: TabletopDocument,
  after: TabletopDocument,
  command: ReversibleDocumentCommand,
): TabletopChangeSet {
  return command.kind === "structural"
    ? diffTabletopChangeSet(before, after)
    : sceneTabletopChangeSet(command.sceneId);
}

function sceneStructuralCost(scene: TabletopScene | null): number {
  if (!scene) return 1;
  let fogPoints = 0;
  for (const stroke of scene.fog.strokes) fogPoints += stroke.points.length;
  return (
    1 +
    scene.tokens.length +
    scene.objects.length +
    scene.fog.strokes.length +
    scene.fog.explored.length +
    scene.templates.length +
    scene.doors.length +
    fogPoints
  );
}

function metadataStructuralCost(metadata: Partial<DocumentMetadata>): number {
  let cost = Object.keys(metadata).length;
  if (metadata.tokenLibrary) {
    cost += metadata.tokenLibrary.reduce(
      (total, item) => total + 1 + item.variants.length,
      0,
    );
  }
  if (metadata.objectLibrary) cost += metadata.objectLibrary.length;
  if (metadata.audioLibrary) cost += metadata.audioLibrary.length;
  return cost;
}

export function documentCommandCost(command: ReversibleDocumentCommand): number {
  if (
    command.kind === "append-fog-stroke" ||
    command.kind === "append-draw-stroke"
  ) {
    return 1 + command.stroke.points.length;
  }
  if (command.kind === "structural") {
    let cost = Math.max(
      metadataStructuralCost(command.before),
      metadataStructuralCost(command.after),
    );
    for (const change of command.scenes) {
      cost += Math.max(
        sceneStructuralCost(change.before),
        sceneStructuralCost(change.after),
      );
    }
    return Math.max(1, cost);
  }
  return 1;
}

export function trimDocumentCommandHistory(
  history: ReversibleDocumentCommand[],
  maxEntries: number,
  maxStructuralCost: number,
): ReversibleDocumentCommand[] {
  const retained: ReversibleDocumentCommand[] = [];
  let cost = 0;

  for (
    let index = history.length - 1;
    index >= 0 && retained.length < maxEntries;
    index -= 1
  ) {
    const command = history[index];
    const commandCost = documentCommandCost(command);
    if (retained.length > 0 && cost + commandCost > maxStructuralCost) break;
    cost += commandCost;
    retained.unshift(command);
  }

  return retained;
}
