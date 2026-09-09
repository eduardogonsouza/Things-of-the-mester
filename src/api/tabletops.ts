import { apiFetch } from "@/api/client";
import type { Tabletop, TabletopPrep } from "@/types/api";

export async function listTabletops(campaignId: string): Promise<Tabletop[]> {
  const response = await apiFetch<{ tabletops: Tabletop[] }>(
    `/campaigns/${campaignId}/tabletops`,
  );
  return response.tabletops;
}

export async function listTrashedTabletops(): Promise<Tabletop[]> {
  const response = await apiFetch<{ tabletops: Tabletop[] }>("/tabletops/trash");
  return response.tabletops;
}

export function getTabletop(id: string): Promise<Tabletop> {
  return apiFetch<Tabletop>(`/tabletops/${id}`);
}

export function createTabletop(
  campaignId: string,
  input: { id?: string; name: string },
): Promise<Tabletop> {
  return apiFetch<Tabletop>(`/campaigns/${campaignId}/tabletops`, {
    method: "POST",
    body: input,
  });
}

export function renameTabletop(id: string, name: string): Promise<Tabletop> {
  return apiFetch<Tabletop>(`/tabletops/${id}`, {
    method: "PATCH",
    body: { name },
  });
}

export function moveTabletop(id: string, campaignId: string): Promise<Tabletop> {
  return apiFetch<Tabletop>(`/tabletops/${id}`, {
    method: "PATCH",
    body: { campaignId },
  });
}

export function archiveTabletop(id: string): Promise<void> {
  return apiFetch<void>(`/tabletops/${id}`, { method: "DELETE" });
}

export function restoreTabletop(id: string): Promise<Tabletop> {
  return apiFetch<Tabletop>(`/tabletops/${id}/restore`, { method: "POST" });
}

export function purgeTabletop(id: string): Promise<void> {
  return apiFetch<void>(`/tabletops/${id}?permanent=true`, { method: "DELETE" });
}

export function undoSnapshot(id: string): Promise<Tabletop> {
  return apiFetch<Tabletop>(`/tabletops/${id}/snapshot/undo`, { method: "POST" });
}

export function getTabletopPrep(id: string): Promise<TabletopPrep> {
  return apiFetch<TabletopPrep>(`/tabletops/${id}/prep`);
}

export function saveTabletopPrep(
  id: string,
  input: {
    notes: string | null;
    checklist: TabletopPrep["checklist"];
    creatureIds: string[];
  },
): Promise<TabletopPrep> {
  return apiFetch<TabletopPrep>(`/tabletops/${id}/prep`, {
    method: "PUT",
    body: input,
  });
}
