import { apiFetch } from "./client";
import type { Campaign } from "./types";

export async function listCampaigns(): Promise<Campaign[]> {
  const response = await apiFetch<{ campaigns: Campaign[] }>("/campaigns");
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

/** Remove tambem as mesas da campanha, por cascata no banco. */
export function deleteCampaign(id: string): Promise<void> {
  return apiFetch<void>(`/campaigns/${id}`, { method: "DELETE" });
}
