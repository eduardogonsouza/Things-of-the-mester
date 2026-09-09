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
