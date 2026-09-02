import type { TabletopDocument } from "../model";

let latestDocument: TabletopDocument | null = null;

export function rememberRecoveryDocument(document: TabletopDocument): void {
  latestDocument = document;
}

export function getRecoveryDocument(): TabletopDocument | null {
  return latestDocument;
}
