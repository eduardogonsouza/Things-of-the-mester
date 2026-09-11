import { apiFetch } from "@/api/client";
import type { Campaign } from "@/types/api";

export async function listCampaigns(trash = false): Promise<Campaign[]> {
  const response = await apiFetch<{ campaigns: Campaign[] }>(
    trash ? "/campaigns?trash=true" : "/campaigns",
  );
  return response.campaigns;
}

export function getCampaign(id: string): Promise<Campaign> {
  return apiFetch<Campaign>(`/campaigns/${id}`);
}

export function createCampaign(input: {
  id?: string;
  name: string;
  description?: string | null;
}): Promise<Campaign> {
  return apiFetch<Campaign>("/campaigns", { method: "POST", body: input });
}

export function updateCampaign(
  id: string,
  input: { name?: string; description?: string | null },
): Promise<Campaign> {
  return apiFetch<Campaign>(`/campaigns/${id}`, {
    method: "PATCH",
    body: input,
  });
}

export function archiveCampaign(id: string): Promise<void> {
  return apiFetch<void>(`/campaigns/${id}`, { method: "DELETE" });
}

export function restoreCampaign(id: string): Promise<Campaign> {
  return apiFetch<Campaign>(`/campaigns/${id}/restore`, { method: "POST" });
}

export function purgeCampaign(id: string): Promise<void> {
  return apiFetch<void>(`/campaigns/${id}?permanent=true`, { method: "DELETE" });
}
