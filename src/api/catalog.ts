import { apiFetch } from "@/api/client";

export interface CatalogEntry {
  id: string;
  kind: string;
  slug: string;
  name: string;
  source: string;
  ownerId: string | null;
  campaignId: string | null;
  data: Record<string, unknown>;
}

export async function listCatalog(campaignId?: string): Promise<CatalogEntry[]> {
  const path = campaignId
    ? `/catalog?campaignId=${encodeURIComponent(campaignId)}`
    : "/catalog";
  const response = await apiFetch<{ entries: CatalogEntry[] }>(path);
  return response.entries;
}
