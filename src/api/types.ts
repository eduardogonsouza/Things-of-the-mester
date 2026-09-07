export interface Profile {
  id: string;
  displayName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Campaign {
  id: string;
  name: string;
  description: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Tabletop {
  id: string;
  campaignId: string;
  name: string;
  revision: number;
  snapshotUpdatedAt: string | null;
  deletedAt: string | null;
  previousSnapshotAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface TabletopPrep {
  id: string;
  notes: string | null;
  checklist: ChecklistItem[];
  creatureIds: string[];
}

export interface TabletopSnapshot extends Tabletop {
  snapshot: unknown;
}

export interface TokenLibraryItem {
  id: string;
  name: string;
  color: string;
  frame: "circle" | "square" | "none";
  opacity: number;
  defaultSize: number;
  rotation: number;
  mirrorX: boolean;
  mirrorY: boolean;
  showLabel: boolean;
  imageAssetId: string | null;
  variantAssetIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ObjectLibraryItem {
  id: string;
  name: string;
  defaultWidth: number;
  defaultHeight: number;
  defaultLayer: "below-tokens" | "above-tokens";
  lockAspectRatio: boolean;
  imageAssetId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Asset {
  id: string;
  storagePath: string;
  contentType: string;
  sizeBytes: number;
  sha256: string;
  createdAt: string;
  url?: string;
}

export interface Creature {
  id: string;
  name: string;
  system: string;
  imageAssetId: string | null;
  data: Record<string, unknown>;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}
