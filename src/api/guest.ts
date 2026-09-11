import { apiFetch } from "@/api/client";
import type { Campaign } from "@/types/api";

export interface UploadCampaignInput {
  campaign: { id?: string; name: string; description?: string | null };
  tabletops: { id?: string; name: string; snapshot: unknown }[];
}

export interface UploadCampaignResult {
  campaign: Campaign;
  tabletops: { localId: string | null; id: string; name: string }[];
}

export function uploadCampaign(
  input: UploadCampaignInput,
  idempotencyKey: string,
): Promise<UploadCampaignResult> {
  return apiFetch<UploadCampaignResult>("/guest/upload-campaign", {
    method: "POST",
    body: input,
    idempotencyKey,
  });
}
