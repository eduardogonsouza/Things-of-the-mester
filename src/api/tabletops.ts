import { apiFetch } from "./client";
import type { Tabletop } from "./types";

export async function listTabletops(campaignId: string): Promise<Tabletop[]> {
  const response = await apiFetch<{ tabletops: Tabletop[] }>(
    `/campaigns/${campaignId}/tabletops`,
  );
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

export function deleteTabletop(id: string): Promise<void> {
  return apiFetch<void>(`/tabletops/${id}`, { method: "DELETE" });
}
