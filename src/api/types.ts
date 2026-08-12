/** Formatos devolvidos pela API. Espelham os DTOs de `shared/contracts.ts` no backend. */

export interface ApiSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number | null;
  tokenType: string;
  userId: string;
}

export interface TotpEnrollment {
  factorId: string;
  totpUri: string;
  qrCodeSvg: string;
  secret: string;
}

export interface RegisterResponse extends TotpEnrollment {
  userId: string;
  /** Exibidos uma unica vez; o servidor guarda apenas hashes. */
  recoveryCodes: string[];
}

export interface RecoverResponse extends TotpEnrollment {
  remainingRecoveryCodes: number;
}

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
  createdAt: string;
  updatedAt: string;
}

export interface Tabletop {
  id: string;
  campaignId: string;
  name: string;
  revision: number;
  snapshotUpdatedAt: string | null;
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
