import { apiFetch } from "@/api/client";
import type { Tabletop } from "@/types/api";

export function getCampaignTabletop(campaignId: string): Promise<Tabletop> {
  return apiFetch<Tabletop>(`/campaigns/${campaignId}/tabletop`);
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
