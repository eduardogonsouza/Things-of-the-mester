import { apiFetch } from "@/api/client";
import type { Tabletop, TabletopSnapshot } from "@/types/api";

export function getSnapshot(tabletopId: string): Promise<TabletopSnapshot> {
  return apiFetch<TabletopSnapshot>(`/tabletops/${tabletopId}/snapshot`);
}

export function putSnapshot(
  tabletopId: string,
  expectedRevision: number,
  snapshot: unknown,
): Promise<Tabletop> {
  return apiFetch<Tabletop>(`/tabletops/${tabletopId}/snapshot`, {
    method: "PUT",
    body: { expectedRevision, snapshot },
  });
}
