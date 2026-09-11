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
  tabletopId: string | null;
  tabletopUpdatedAt: string | null;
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

export interface Character {
  id: string;
  campaignId: string | null;
  name: string;
  playerName: string | null;
  system: string;
  imageAssetId: string | null;
  revision: number;
  data: Record<string, unknown>;
  notes: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type CampaignRole = "master" | "player";

export interface CampaignMember {
  userId: string;
  role: CampaignRole;
  displayName: string | null;
  joinedAt: string;
  creator: boolean;
}

export interface CampaignInvite {
  id: string;
  email: string | null;
  status: string;
  expiresAt: string;
  createdAt: string;
}

export interface PendingInvitePreview {
  status: "pending";
  campaignName: string;
  invitedBy: string | null;
  expiresAt: string;
  emailHint: string | null;
}

export interface ClosedInvitePreview {
  status: "expired" | "accepted" | "revoked";
}

export type InvitePreview = PendingInvitePreview | ClosedInvitePreview;

export interface InviteAcceptance {
  campaignId: string;
  alreadyMember: boolean;
}
